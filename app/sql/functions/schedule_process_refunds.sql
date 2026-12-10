-- ============================================================
-- schedule_process_refunds — 환불 "보조" 크론 (하루 1회)
-- (2026-12: 구 schedule_process_returns — 반품 + 판매자 취소·자동취소 환불을 함께)
--
-- 실제 Toss 환불은 kend의 /api/cron/process-refunds가 처리한다 (TOSS_SECRET_KEY가 kend에만 있음).
-- 주 경로는 상태가 바뀌는 즉시 호출하는 DB 트리거:
--   - 반품 승인: app/sql/triggers/on_delivery_item_returned.sql
--   - 판매자 취소·자동취소: app/sql/triggers/on_order_cancelled_refund.sql
-- 이 크론은 트리거 호출이 실패한 건(Vercel 장애·타임아웃·Toss 실패)을 다시 처리하는 보조 역할.
-- 예전 10분 폴링(하루 144회)은 Vercel 콜드 스타트 CPU로 2026-12-08 한도 초과·정지를 일으켰다.
--
-- 호출은 call_process_refunds() (on_delivery_item_returned.sql에 정의 — 이 파일보다 먼저 적용).
-- 주소·비밀값은 Vault (kend_app_url · cron_secret) — 준비 방법은 그 트리거 SQL 상단 참고.
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;

-- 옛 반품 전용 크론 정리
SELECT cron.unschedule('process-approved-returns')
 WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'process-approved-returns');

SELECT cron.unschedule('process-refunds')
 WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'process-refunds');

SELECT cron.schedule(
  'process-refunds',
  '0 1 * * *', -- 매일 01:00 UTC = 한국 10:00 (실패 건이 업무 시간에 처리되도록)
  $$ SELECT public.call_process_refunds(); $$
);
