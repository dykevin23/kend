-- ============================================================
-- 약관 동의 확인 (2026-12, 데이터 보호 묶음 B)
--
-- current_legal_documents(): 종류별로 지금 시행 중인 버전 (공개됨 + 시행일 지남 중 가장 높은 버전)
-- get_missing_consents(): 로그인 회원이 아직 동의하지 않은 필수 항목
--   - TERMS·PRIVACY: 지금 시행 중인 버전에 동의한 기록이 없으면 (새 버전이 시행되면 다시 동의 — 사용자 결정 12-14)
--   - AGE_14: 만 14세 이상 확인 기록이 한 번도 없으면
--   kend 루트 loader가 앱을 열 때 호출 → 빠진 항목이 있으면 /auth/consent로 보낸다
--
-- 둘 다 SECURITY INVOKER — 호출한 회원의 RLS로 자기 동의 기록만 본다
-- 선행: 마이그레이션 0041, rls_policies.sql (legal_documents·user_consents 정책)
-- ============================================================

CREATE OR REPLACE FUNCTION public.current_legal_documents()
RETURNS SETOF public.legal_documents
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT DISTINCT ON (type) *
    FROM legal_documents
   WHERE published_at IS NOT NULL
     AND effective_at <= now()
   ORDER BY type, version DESC;
$$;

CREATE OR REPLACE FUNCTION public.get_missing_consents()
RETURNS TABLE (type public.consent_type, document_id uuid, version integer, title text)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  WITH latest AS (
    SELECT DISTINCT ON (c.type) c.type, c.version, c.agreed
      FROM user_consents c
     WHERE c.user_id = auth.uid()
     ORDER BY c.type, c.created_at DESC
  )
  SELECT d.type::text::public.consent_type, d.id, d.version, d.title
    FROM current_legal_documents() d
    LEFT JOIN latest l ON l.type::text = d.type::text
   WHERE d.type IN ('TERMS', 'PRIVACY')
     AND auth.uid() IS NOT NULL
     AND (l.type IS NULL OR NOT l.agreed OR l.version < d.version)
  UNION ALL
  SELECT 'AGE_14'::public.consent_type, NULL::uuid, NULL::integer, '만 14세 이상 확인'
   WHERE auth.uid() IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM user_consents c
        WHERE c.user_id = auth.uid() AND c.type = 'AGE_14' AND c.agreed
     );
$$;

REVOKE ALL ON FUNCTION public.current_legal_documents() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_legal_documents() TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.get_missing_consents() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_missing_consents() TO authenticated, service_role;
