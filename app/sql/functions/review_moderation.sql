-- ============================================================
-- 리뷰 신고·숨김 처리 (2026-12 — Apple 1.2 사용자 콘텐츠 신고·조치, 체크리스트 P0-2)
--
-- 1) auto_hide_reported_review: 서로 다른 회원 3명이 대기 중(PENDING) 신고를 남기면 자동 숨김
--    — 관리자가 화면을 보기 전에도 "제때 조치"가 되도록. 관리자가 확인 후 유지·해제한다.
-- 2) admin_set_review_hidden(): 관리자 전용 숨김·해제 RPC (kend-seller 관리자 화면이 호출)
--    reviews.hidden_at 칼럼 권한을 로그인 회원에게 열면 판매자도 자기 상품 리뷰를 숨길 수 있게 되므로
--    (reviews_seller_reply 정책과 겹침) 칼럼 권한은 그대로 두고 함수 안에서 is_admin()을 확인한다.
-- 3) notify_review_hidden: 리뷰가 숨겨지는 순간 작성자에게 알림 (notifications.sql의 enqueue_notification)
--
-- 선행: 마이그레이션 0040 (review_reports·user_blocks·reviews.hidden_at, notification_type 'review_hidden'),
--       rls_policies.sql (is_admin), notifications.sql (enqueue_notification)
-- ============================================================

-- 자동 숨김 기준 (서로 다른 신고자 수)
CREATE OR REPLACE FUNCTION public.review_auto_hide_threshold()
RETURNS integer LANGUAGE sql IMMUTABLE AS $$ SELECT 3 $$;

-- 1) 신고 누적 자동 숨김 ----------------------------------------
CREATE OR REPLACE FUNCTION public.auto_hide_reported_review()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_reporters integer;
BEGIN
  SELECT count(DISTINCT reporter_id) INTO v_reporters
    FROM review_reports
   WHERE review_id = NEW.review_id
     AND status = 'PENDING'
     AND reporter_id IS NOT NULL;

  IF v_reporters >= review_auto_hide_threshold() THEN
    UPDATE reviews
       SET hidden_at = now(),
           hidden_reason = '신고 누적으로 자동 숨김 (운영자 확인 중)'
     WHERE id = NEW.review_id
       AND hidden_at IS NULL;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS auto_hide_reported_review ON review_reports;
CREATE TRIGGER auto_hide_reported_review
AFTER INSERT ON review_reports
FOR EACH ROW
EXECUTE FUNCTION public.auto_hide_reported_review();

-- 2) 관리자 숨김·해제 -------------------------------------------
-- p_hidden = true : 숨김 + 대기 신고를 HIDDEN으로
-- p_hidden = false: 숨김 해제(또는 문제없음) + 대기·숨김 신고를 DISMISSED로
CREATE OR REPLACE FUNCTION public.admin_set_review_hidden(
  p_review_id uuid,
  p_hidden boolean,
  p_reason text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT is_admin() THEN
    RAISE EXCEPTION '관리자만 리뷰를 숨기거나 해제할 수 있습니다' USING ERRCODE = '42501';
  END IF;

  IF p_hidden THEN
    UPDATE reviews
       SET hidden_at = coalesce(hidden_at, now()),
           hidden_reason = coalesce(nullif(trim(p_reason), ''), hidden_reason, '운영 정책 위반')
     WHERE id = p_review_id;
    UPDATE review_reports
       SET status = 'HIDDEN', handled_by = auth.uid(), handled_at = now()
     WHERE review_id = p_review_id AND status = 'PENDING';
  ELSE
    UPDATE reviews
       SET hidden_at = NULL, hidden_reason = NULL
     WHERE id = p_review_id;
    UPDATE review_reports
       SET status = 'DISMISSED', handled_by = auth.uid(), handled_at = now()
     WHERE review_id = p_review_id AND status IN ('PENDING', 'HIDDEN');
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_review_hidden(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_review_hidden(uuid, boolean, text) TO authenticated;
REVOKE ALL ON FUNCTION public.auto_hide_reported_review() FROM PUBLIC, anon, authenticated;

-- 3) 숨김 알림 --------------------------------------------------
CREATE OR REPLACE FUNCTION public.notify_review_hidden()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.hidden_at IS NOT NULL AND OLD.hidden_at IS NULL THEN
    BEGIN
      PERFORM enqueue_notification(
        NEW.user_id, 'review_hidden',
        '리뷰가 숨김 처리되었어요',
        '운영 정책에 따라 작성하신 리뷰가 다른 회원에게 보이지 않아요.',
        '/myPage/reviews?reviewId=' || NEW.id
      );
    EXCEPTION WHEN OTHERS THEN
      -- 알림 오류가 숨김 조치를 막지 않게
      RAISE WARNING 'notify_review_hidden failed: %', SQLERRM;
    END;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS notify_review_hidden ON reviews;
CREATE TRIGGER notify_review_hidden
AFTER UPDATE OF hidden_at ON reviews
FOR EACH ROW
EXECUTE FUNCTION public.notify_review_hidden();

REVOKE ALL ON FUNCTION public.notify_review_hidden() FROM PUBLIC, anon, authenticated;
