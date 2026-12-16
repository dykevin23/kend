-- ============================================================
-- 운영 알림 함수 (2026-12 #9) — 테이블 설명은 app/features/ops/schema.ts
--
-- 1) raise_ops_alert(): 실패를 알림으로 남긴다. 같은 (kind, target_id)의 미해결 알림이 있으면
--    새로 만들지 않고 occurrences·last_at·detail만 갱신 (매일 재시도해도 한 건)
--    호출: kend 서버(secret 키), seller Edge Function(service role) — 로그인 회원은 호출 불가
-- 2) resolve_ops_alert(): 재시도 성공 시 서버가 자동 해결 처리
-- 3) admin_resolve_ops_alert(): 관리자가 처리 메모와 함께 해결 처리 (seller 관리자 화면)
--    칼럼 권한을 여는 대신 함수 안에서 is_admin() 확인 (admin_set_review_hidden과 같은 방식)
--
-- 선행: 마이그레이션 0045 (ops_alerts), rls_policies.sql (is_admin)
-- 재실행 가능 (CREATE OR REPLACE)
-- ============================================================

CREATE OR REPLACE FUNCTION public.raise_ops_alert(
  p_kind ops_alert_kind,
  p_target_id text,
  p_title text,
  p_detail text DEFAULT NULL,
  p_order_number text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
BEGIN
  INSERT INTO ops_alerts (kind, target_id, order_number, title, detail)
  VALUES (p_kind, p_target_id, p_order_number, p_title, p_detail)
  ON CONFLICT (kind, target_id) WHERE resolved_at IS NULL
  DO UPDATE SET occurrences = ops_alerts.occurrences + 1,
                last_at = now(),
                detail = EXCLUDED.detail,
                order_number = coalesce(EXCLUDED.order_number, ops_alerts.order_number)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.resolve_ops_alert(
  p_kind ops_alert_kind,
  p_target_id text,
  p_note text DEFAULT '재시도 성공 — 자동 해결'
)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE ops_alerts
     SET resolved_at = now(), resolution_note = p_note
   WHERE kind = p_kind AND target_id = p_target_id AND resolved_at IS NULL;
$$;

CREATE OR REPLACE FUNCTION public.admin_resolve_ops_alert(
  p_alert_id uuid,
  p_note text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT is_admin() THEN
    RAISE EXCEPTION '관리자만 운영 알림을 처리할 수 있습니다' USING ERRCODE = '42501';
  END IF;
  IF coalesce(trim(p_note), '') = '' THEN
    RAISE EXCEPTION '처리 내용을 입력해 주세요' USING ERRCODE = '22023';
  END IF;

  UPDATE ops_alerts
     SET resolved_at = now(), resolved_by = auth.uid(), resolution_note = trim(p_note)
   WHERE id = p_alert_id AND resolved_at IS NULL;
END;
$$;

-- 권한: 남기기·자동 해결은 서버(service_role)만, 관리자 해결은 로그인 회원(함수 안에서 관리자 확인)
REVOKE EXECUTE ON FUNCTION public.raise_ops_alert(ops_alert_kind, text, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.resolve_ops_alert(ops_alert_kind, text, text)          FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION public.raise_ops_alert(ops_alert_kind, text, text, text, text) TO service_role;
GRANT  EXECUTE ON FUNCTION public.resolve_ops_alert(ops_alert_kind, text, text)          TO service_role;
REVOKE EXECUTE ON FUNCTION public.admin_resolve_ops_alert(uuid, text) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.admin_resolve_ops_alert(uuid, text) TO authenticated, service_role;
