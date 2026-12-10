-- ============================================================
-- 반품 승인 즉시 환불 호출 (2026-12, 10분 폴링 대체)
--
-- 배경: 반품 환불은 TOSS_SECRET_KEY가 있는 kend 서버(/api/cron/process-returns)만 할 수 있다.
--   예전엔 pg_cron이 10분마다 이 주소를 호출했는데(하루 144회, 반품이 없어도), 매번 Vercel
--   함수가 콜드 스타트하며 CPU를 써서 2026-12-08 Hobby 한도 초과로 계정이 정지됐다.
--
-- 흐름: kend-seller가 반품을 최종 승인 → delivery_items.status = 'returned'
--   → 이 트리거(문장 단위, 승인 1건이든 여러 건이든 1회) → call_process_refunds() → pg_net
--   → kend /api/cron/process-refunds → processApprovedReturns()가 'returned' + 미환불 건 전부 처리
--   (같은 호출에서 판매자 취소·자동취소 환불도 처리 — on_order_cancelled_refund.sql)
--   호출이 실패한 건은 하루 1회 보조 크론(schedule_process_refunds.sql)이 다시 처리한다.
--
-- DB 트리거라 seller 코드든 SQL이든 어떤 경로로 'returned'가 되어도 호출이 빠지지 않는다
-- (예전 폴링을 택한 이유 — "seller가 kend 호출을 빠뜨리는 실수" 방지 — 를 그대로 유지).
--
-- ⚠️ 원칙: 호출 실패가 seller의 승인 자체를 실패시키면 안 된다 → EXCEPTION으로 경고만 남긴다.
--    pg_net 요청은 트랜잭션이 커밋된 뒤에 나가므로, 서버는 'returned' 상태를 볼 수 있다.
--
-- 사전 준비 (그 환경 SQL Editor에서 1회 — 비밀값이라 git에 넣지 않음):
--   select vault.create_secret('<그 환경 kend 서버의 CRON_SECRET>', 'cron_secret');
--   select vault.create_secret('<그 환경 kend 주소>', 'kend_app_url');  -- 운영 https://kend.co.kr
-- 값이 없으면 경고만 남기고 아무것도 하지 않는다.
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- 트리거와 보조 크론이 같이 쓰는 호출 함수 (2026-12: 반품 + 판매자 취소·자동취소 환불을 한 주소에서 처리)
CREATE OR REPLACE FUNCTION public.call_process_refunds()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_url text;
  v_secret text;
BEGIN
  SELECT decrypted_secret INTO v_url FROM vault.decrypted_secrets WHERE name = 'kend_app_url';
  SELECT decrypted_secret INTO v_secret FROM vault.decrypted_secrets WHERE name = 'cron_secret';
  IF v_url IS NULL OR v_secret IS NULL THEN
    RAISE WARNING 'call_process_refunds: vault kend_app_url/cron_secret 없음';
    RETURN;
  END IF;

  PERFORM net.http_post(
    url := v_url || '/api/cron/process-refunds',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', v_secret),
    body := '{}'::jsonb,
    -- 콜드 스타트 + Toss 환불 호출까지 기다린다 (기본 대기 시간은 짧아 중간에 끊길 수 있음)
    timeout_milliseconds := 30000
  );
END;
$$;

REVOKE ALL ON FUNCTION public.call_process_refunds() FROM PUBLIC, anon, authenticated;

-- 옛 이름 — 새 SQL 적용 전 등록된 크론이 부르고 있을 수 있어 같은 호출로 넘긴다
CREATE OR REPLACE FUNCTION public.call_process_returns()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$ SELECT public.call_process_refunds(); $$;

REVOKE ALL ON FUNCTION public.call_process_returns() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.kick_process_returns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- 이번 UPDATE로 'returned'가 "된" 행이 있을 때만 (이미 returned였던 행의 다른 칼럼 수정은 제외)
  IF EXISTS (
    SELECT 1
      FROM new_rows n
      JOIN old_rows o ON o.id = n.id
     WHERE n.status = 'returned'
       AND o.status IS DISTINCT FROM 'returned'
  ) THEN
    PERFORM call_process_refunds();
  END IF;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'kick_process_returns failed: %', SQLERRM;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS kick_process_returns ON delivery_items;
CREATE TRIGGER kick_process_returns
AFTER UPDATE ON delivery_items
REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows
FOR EACH STATEMENT
EXECUTE FUNCTION public.kick_process_returns();
