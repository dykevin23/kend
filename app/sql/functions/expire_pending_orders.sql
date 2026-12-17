-- ============================================================
-- expire_pending_orders + pg_cron 등록
-- payment_in_progress 상태로 일정 시간 이상 경과한 주문을 failed로 정리한다
-- (P1-4 "남은 일" 체크리스트 / toss-payments.md §6, 결제 이탈·redirect 콜백 실패 대응).
--
-- ⚠️ 2026-07-27 수정: 재고 복원 트리거(restore_stock_on_order_cancel.sql)가
-- order_groups가 아니라 orders.status 기준으로 바뀌었기 때문에, 여기서도
-- order_group을 failed 처리할 때 하위 orders.status를 cancelled로 함께 맞춰야
-- 트리거가 걸려 재고가 복원된다 (order_groups만 바꾸면 재고가 안 돌아옴).
--
-- ⚠️ 2026-07-28 수정: hold 유지시간을 30분 → 15분으로 단축 (업계 표준 10~15분
-- 참고, order-cancel-refund-exchange-flow.md §9.2 논의 결과). cron 주기도
-- 10분 → 5분으로 맞춤 (임계치 대비 1/3 비율 유지).
--
-- 📌 향후 가상계좌(virtual_account) 결제 도입 시: 가상계좌는 `payment_pending`
-- 상태(이미 enum에 존재, payment_in_progress와 별개)로 입금 대기하므로, 이 함수와
-- 별개로 훨씬 긴 임계치(예: 24시간)로 payment_pending → failed 처리를 추가해야
-- 한다 (지금은 가상계좌 미출시라 미구현, 정책만 기록해둠).
--
-- 외부 API 호출이 없는 순수 DB 작업이라 Edge Function 없이 pg_cron에서
-- 함수를 직접 호출한다 (kend-seller의 sync-tracking처럼 pg_net이 필요 없음).
--
-- Supabase SQL Editor에서 실행
-- ============================================================

CREATE OR REPLACE FUNCTION expire_pending_orders()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INTEGER;
  v_group_ids UUID[];
  v_stuck_ids UUID[];
BEGIN
  SELECT array_agg(id) INTO v_group_ids
    FROM order_groups
   WHERE status = 'payment_in_progress'
     AND created_at < now() - interval '15 minutes';

  IF v_group_ids IS NOT NULL THEN
    UPDATE order_groups
       SET status = 'failed',
           updated_at = now()
     WHERE id = ANY(v_group_ids);

    GET DIAGNOSTICS v_count = ROW_COUNT;

    UPDATE orders
       SET status = 'cancelled',
           updated_at = now()
     WHERE order_group_id = ANY(v_group_ids)
       AND status <> 'cancelled';
  END IF;

  -- 안전망 (2026-12 #12): 묶음은 failed인데 하위 주문이 살아 있는 경우 정리
  -- failOrderGroup(kend 서버)은 묶음 → 주문 순서로 따로 update해서, 그 사이 오류가 나면
  -- 재고가 묶인 채 남는다(2026-09 재고 버그와 같은 상태). 주문을 cancelled로 바꾸면
  -- 재고 복원 트리거가 돌려놓는다. failed는 결제 전 정리라 환불 대상이 아니다(processCancelledOrderRefunds도 건너뜀).
  -- 방금 failed가 된 묶음은 서버가 아직 주문을 바꾸는 중일 수 있어 1분 여유를 둔다.
  -- 정리한 게 있으면 코드 경로 버그 신호라 WARNING 로그 (Supabase 대시보드 Postgres 로그)
  WITH stuck AS (
    UPDATE orders o
       SET status = 'cancelled',
           updated_at = now()
      FROM order_groups g
     WHERE g.id = o.order_group_id
       AND g.status = 'failed'
       AND g.updated_at < now() - interval '1 minute'
       AND o.status <> 'cancelled'
    RETURNING o.order_group_id
  )
  SELECT array_agg(DISTINCT order_group_id) INTO v_stuck_ids FROM stuck;

  IF v_stuck_ids IS NOT NULL THEN
    RAISE WARNING 'expire_pending_orders: failed 묶음의 살아 있는 주문 정리 (재고 복원) order_groups=%', v_stuck_ids;
  END IF;

  RETURN coalesce(v_count, 0);
END;
$$;

CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;

SELECT cron.unschedule('expire-pending-orders')
 WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'expire-pending-orders');

SELECT cron.schedule(
  'expire-pending-orders',
  '*/5 * * * *', -- 5분마다 실행 (15분 임계치보다 충분히 촘촘하게)
  $$ SELECT expire_pending_orders(); $$
);
