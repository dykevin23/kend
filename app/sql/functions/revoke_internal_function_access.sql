-- ============================================================
-- 내부 전용 함수 실행 권한 회수 (2026-12-09, 데이터 보호 묶음 A-3)
--
-- 배경: Supabase는 public 스키마 함수에 기본으로 anon·authenticated 실행 권한을 준다.
--   SECURITY DEFINER 함수는 소유자(postgres) 권한으로 돌기 때문에, 공개 키(publishable key)만
--   있으면 누구나 /rest/v1/rpc/<함수>로 재고를 바꾸거나 크론 작업을 임의 실행할 수 있었다.
--
-- 회수 후에도 그대로 동작하는 것:
--   - pg_cron 크론 (postgres 권한으로 실행)
--   - kend 서버의 secret 키 호출 (service_role — 아래에서 명시적으로 유지)
--
-- ⚠️ 함수를 DROP 후 다시 CREATE하면 권한이 기본값으로 돌아간다 → 그때 이 파일을 다시 실행.
--    (CREATE OR REPLACE는 권한을 유지한다)
-- ============================================================

-- 1) 크론·서버 전용: 로그인 사용자도 호출 불가
REVOKE EXECUTE ON FUNCTION public.increment_stock(uuid, integer)        FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.expire_pending_orders()               FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.expire_unconfirmed_orders()           FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.expire_unshipped_orders()             FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.auto_confirm_purchase()                FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.calculate_monthly_settlements()       FROM PUBLIC, anon, authenticated;

-- 2) 로그인 사용자 권한으로 아직 호출 중인 함수: 비로그인(anon)만 회수
--    decrement_stock  — 주문 생성이 서버(secret 키)로 옮겨지면 authenticated도 회수 (RLS 묶음 A-2)
--    get_growth_percentile_history — 본인 아이 확인은 함수 안에서 (RLS 묶음 원칙 3)
REVOKE EXECUTE ON FUNCTION public.decrement_stock(uuid, integer)                FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_growth_percentile_history(uuid, text)     FROM PUBLIC, anon;

-- 서버(secret 키)는 계속 호출 가능
GRANT EXECUTE ON FUNCTION public.increment_stock(uuid, integer)  TO service_role;
GRANT EXECUTE ON FUNCTION public.decrement_stock(uuid, integer)  TO service_role;
