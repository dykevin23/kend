-- ============================================================
-- schedule_process_returns (P2.5-3) — 반품 환불 "보조" 크론 (하루 1회)
--
-- kend-seller가 반품을 승인(delivery_items.status = 'returned')하면, 실제 Toss
-- 부분환불/재고복원/order_group 집계는 kend의 /api/cron/process-returns 라우트가
-- 처리한다 (TOSS_SECRET_KEY가 kend에만 있어 kend-seller가 직접 못 함).
--
-- 2026-12 변경: 주 경로는 승인 즉시 호출하는 DB 트리거(app/sql/triggers/on_delivery_item_returned.sql).
--   이 크론은 트리거 호출이 실패한 건(Vercel 장애·타임아웃·Toss 실패)을 다시 처리하는 보조 역할.
--   예전엔 10분마다(하루 144회) 호출 → 매번 Vercel 콜드 스타트 CPU로 2026-12-08 Hobby 한도 초과·정지.
--
-- 호출은 call_process_returns() (트리거 SQL에 정의 — 이 파일보다 먼저 적용).
-- 주소·비밀값은 Vault (kend_app_url · cron_secret) — 준비 방법은 트리거 SQL 상단 참고.
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;

SELECT cron.unschedule('process-approved-returns')
 WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'process-approved-returns');

SELECT cron.schedule(
  'process-approved-returns',
  '0 1 * * *', -- 매일 01:00 UTC = 한국 10:00 (실패 건이 업무 시간에 처리되도록)
  $$ SELECT public.call_process_returns(); $$
);
