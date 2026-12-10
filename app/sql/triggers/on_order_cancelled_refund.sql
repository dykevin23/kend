-- ============================================================
-- 판매자 취소·SLA 자동취소 즉시 환불 호출 (2026-12 — P0-1 환불 누락 수정)
--
-- 배경: 구매자 취소(kend)만 Toss 환불을 했고, 판매자 취소(kend-seller updateOrderStatus)와
--   자동취소(expire_unconfirmed_orders / expire_unshipped_orders)는 orders.status만 'cancelled'로
--   바꿔 재고만 돌아오고 고객 돈은 돌아가지 않았다. Toss 시크릿 키는 kend에만 있다.
--
-- 흐름 (반품 환불과 같은 구조 — on_delivery_item_returned.sql):
--   orders.status → 'cancelled' (어느 경로든)
--   → [BEFORE, 행 단위] stamp_order_cancelled_by: 로그인 사용자(판매자)가 취소했는데 주체가 비어 있으면 SELLER
--   → [AFTER, 문장 단위] kick_order_refunds: 환불할 건(미환불 + 결제된 묶음)이 있을 때만 call_process_refunds()
--   → kend /api/cron/process-refunds → processCancelledOrderRefunds()
--   호출 실패 건은 하루 1회 보조 크론(schedule_process_refunds.sql)이 다시 처리한다.
--
-- 호출하지 않는 경우:
--   - 구매자 취소: kend가 환불 후 refunded_at을 같이 기록 → 미환불 건 없음
--   - 결제 전 정리(failOrderGroup, expire_pending_orders): 묶음이 먼저 failed가 됨 → 결제된 묶음 아님
--
-- ⚠️ 원칙: 호출 실패가 판매자의 취소 자체를 실패시키면 안 된다 → EXCEPTION으로 경고만 남긴다.
-- 선행: on_delivery_item_returned.sql (call_process_refunds 정의), 마이그레이션 0038 (칼럼)
-- ============================================================

-- 1) 취소 주체 기록 — 판매자는 cancelled_by 칼럼 수정 권한이 없어 트리거가 채운다
CREATE OR REPLACE FUNCTION public.stamp_order_cancelled_by()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'cancelled'
     AND OLD.status IS DISTINCT FROM 'cancelled'
     AND NEW.cancelled_by IS NULL
     AND auth.uid() IS NOT NULL THEN
    -- 서버(secret 키)·크론은 auth.uid()가 없다 — 구매자 취소(BUYER)·자동취소(SYSTEM)는 직접 기록함
    NEW.cancelled_by := 'SELLER';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS stamp_order_cancelled_by ON orders;
CREATE TRIGGER stamp_order_cancelled_by
BEFORE UPDATE OF status ON orders
FOR EACH ROW
EXECUTE FUNCTION public.stamp_order_cancelled_by();

-- 2) 환불 호출
CREATE OR REPLACE FUNCTION public.kick_order_refunds()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- 이번 UPDATE로 'cancelled'가 "된" 행 중 환불 안 됐고 결제된 묶음에 속한 행이 있을 때만
  IF EXISTS (
    SELECT 1
      FROM new_rows n
      JOIN old_rows o ON o.id = n.id
      JOIN order_groups g ON g.id = n.order_group_id
     WHERE n.status = 'cancelled'
       AND o.status IS DISTINCT FROM 'cancelled'
       AND n.refunded_at IS NULL
       AND g.status NOT IN ('payment_in_progress', 'payment_pending', 'failed')
  ) THEN
    PERFORM call_process_refunds();
  END IF;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'kick_order_refunds failed: %', SQLERRM;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS kick_order_refunds ON orders;
CREATE TRIGGER kick_order_refunds
AFTER UPDATE ON orders
REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows
FOR EACH STATEMENT
EXECUTE FUNCTION public.kick_order_refunds();

REVOKE ALL ON FUNCTION public.stamp_order_cancelled_by() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.kick_order_refunds() FROM PUBLIC, anon, authenticated;
