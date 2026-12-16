-- ============================================================
-- RLS 전체 적용 (2026-12, 출시 전 데이터 보호 묶음 A)
-- 설계: readme/active/launch-data-protection-plan.md 부록 A
--
-- 왜 drizzle pgPolicy가 아니라 SQL 파일인가:
--   45개 테이블 중 23개(카탈로그·판매사·정산·시스템)는 kend-seller의 drizzle이 관리한다.
--   한쪽 스키마에만 정책을 넣을 수 없어서, 두 앱 테이블 정책을 이 파일 하나로 관리한다.
--   (알림 3개 테이블은 기존대로 kend drizzle 스키마의 pgPolicy — 이 파일에서 건드리지 않음)
--   drizzle 스냅샷에 없는 정책이라 이후 drizzle-kit generate가 지우지 않는다.
--
-- 기본 원칙
--   - 정책은 전부 TO authenticated. anon(비로그인)은 어떤 테이블도 못 읽는다 (결정 1: 카탈로그도 로그인 사용자만)
--   - 서버(secret 키 = service_role)·크론·SECURITY DEFINER 함수/트리거는 RLS를 거치지 않는다
--   - 주문·결제 계열은 구매자에게 쓰기 정책 없음 → kend 서버(makeAdminClient)만 씀 (원칙 1)
--   - 다른 테이블을 확인하는 조건은 SECURITY DEFINER 판별 함수로 — 정책끼리 서로 참조하면
--     무한 재귀 오류가 나기 때문 (orders ↔ order_groups 등)
--   - 판매자가 바꿀 수 있는 칼럼은 칼럼 권한(GRANT UPDATE (칼럼))으로 제한 — 금액·환불·구매확정 칼럼 보호
--
-- 재실행 가능 (DROP POLICY IF EXISTS / CREATE OR REPLACE).
-- 적용: 판별 함수 → 정책 → 칼럼 권한 → 트리거 순서 (이 파일 한 번 실행)
-- ============================================================

BEGIN;

-- ------------------------------------------------------------
-- 1. 판별 함수 (SECURITY DEFINER — 정책 안에서 다른 테이블을 RLS 없이 확인)
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM profiles WHERE profile_id = auth.uid() AND role = 'administrator');
$$;

-- 내가 속한 판매사 (승인 여부 무관 — 미승인 판매사도 자기 정보·상품 준비는 가능, 노출은 products 정책이 막음)
CREATE OR REPLACE FUNCTION public.my_seller_ids()
RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT seller_id FROM admin_seller_members WHERE user_id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.owns_order_group(p_order_group_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM order_groups WHERE id = p_order_group_id AND user_id = auth.uid());
$$;

-- 판매자: 이 주문 그룹 안에 내 판매사 주문이 있는지 (배송지 등 그룹 정보를 봐야 함)
CREATE OR REPLACE FUNCTION public.is_seller_of_order_group(p_order_group_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM orders
     WHERE order_group_id = p_order_group_id
       AND seller_id IN (SELECT my_seller_ids())
  );
$$;

CREATE OR REPLACE FUNCTION public.is_seller_of_order(p_order_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM orders WHERE id = p_order_id AND seller_id IN (SELECT my_seller_ids()));
$$;

-- 구매자 본인 · 해당 판매사 · 관리자
CREATE OR REPLACE FUNCTION public.can_read_order(p_order_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
      FROM orders o
      JOIN order_groups g ON g.id = o.order_group_id
     WHERE o.id = p_order_id
       AND (g.user_id = auth.uid() OR o.seller_id IN (SELECT my_seller_ids()))
  ) OR is_admin();
$$;

CREATE OR REPLACE FUNCTION public.can_read_delivery(p_delivery_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT can_read_order(order_id) FROM deliveries WHERE id = p_delivery_id), false);
$$;

CREATE OR REPLACE FUNCTION public.is_seller_of_delivery(p_delivery_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT is_seller_of_order(order_id) FROM deliveries WHERE id = p_delivery_id), false);
$$;

CREATE OR REPLACE FUNCTION public.can_read_order_item(p_order_item_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT can_read_order(order_id) FROM order_items WHERE id = p_order_item_id), false);
$$;

CREATE OR REPLACE FUNCTION public.owns_order_item(p_order_item_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      JOIN order_groups g ON g.id = o.order_group_id
     WHERE oi.id = p_order_item_id AND g.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_seller_of_order_item(p_order_item_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT is_seller_of_order(order_id) FROM order_items WHERE id = p_order_item_id), false);
$$;

CREATE OR REPLACE FUNCTION public.is_seller_of_product(p_product_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM products WHERE id = p_product_id AND seller_id IN (SELECT my_seller_ids()));
$$;

-- 리뷰 작성 자격: 본인 주문 · 정상 상태 · 구매확정 · 그 배송상품의 상품 (kend canReviewDeliveryItem과 동일)
CREATE OR REPLACE FUNCTION public.can_create_review(p_delivery_item_id uuid, p_product_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
      FROM delivery_items di
      JOIN order_items oi ON oi.id = di.order_item_id
      JOIN orders o ON o.id = oi.order_id
      JOIN order_groups g ON g.id = o.order_group_id
     WHERE di.id = p_delivery_item_id
       AND oi.product_id = p_product_id
       AND g.user_id = auth.uid()
       AND di.status = 'normal'
       AND di.purchase_confirmed_at IS NOT NULL
  );
$$;

-- 다른 회원 프로필(닉네임)이 보여야 하는 경우: 리뷰 작성자(공개) · 내 판매사에 문의한 회원
CREATE OR REPLACE FUNCTION public.is_profile_visible(p_profile_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM reviews WHERE user_id = p_profile_id)
      OR EXISTS (
        SELECT 1
          FROM inquiries i
          JOIN order_items oi ON oi.id = i.order_item_id
          JOIN orders o ON o.id = oi.order_id
         WHERE i.user_id = p_profile_id
           AND o.seller_id IN (SELECT my_seller_ids())
      )
      -- 내가 차단한 회원 — 차단 목록에 닉네임 표시 (2026-12, 마이그레이션 0040 선행)
      OR EXISTS (SELECT 1 FROM user_blocks WHERE blocker_id = auth.uid() AND blocked_id = p_profile_id);
$$;

-- 판매사 등록 자격: 판매자 역할 · 아직 어느 판매사에도 속하지 않음
CREATE OR REPLACE FUNCTION public.can_register_seller()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM profiles WHERE profile_id = auth.uid() AND role = 'seller')
     AND NOT EXISTS (SELECT 1 FROM admin_seller_members WHERE user_id = auth.uid());
$$;

-- 판매사 멤버 등록: 방금 만든(멤버가 아무도 없는) 판매사에만 자기 자신을 — 남의 판매사에 끼어들기 방지
CREATE OR REPLACE FUNCTION public.can_join_seller(p_seller_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT can_register_seller()
     AND NOT EXISTS (SELECT 1 FROM admin_seller_members WHERE seller_id = p_seller_id);
$$;

-- 화면용 조회 함수 (칼럼·행이 막힌 값을 필요한 만큼만)
-- 내 전화번호: profiles.phone은 칼럼 권한으로 숨김 (리뷰 작성자 행이 보여도 번호는 안 보이게)
CREATE OR REPLACE FUNCTION public.get_my_phone()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT phone FROM profiles WHERE profile_id = auth.uid();
$$;

-- 상품 찜 수: product_likes는 본인 행만 보이므로 전체 개수는 함수로
CREATE OR REPLACE FUNCTION public.get_product_like_count(p_product_id uuid)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT count(*)::int FROM product_likes WHERE product_id = p_product_id;
$$;

DO $$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'is_admin()', 'my_seller_ids()', 'owns_order_group(uuid)', 'is_seller_of_order_group(uuid)',
    'is_seller_of_order(uuid)', 'can_read_order(uuid)', 'can_read_delivery(uuid)',
    'is_seller_of_delivery(uuid)', 'can_read_order_item(uuid)', 'owns_order_item(uuid)',
    'is_seller_of_order_item(uuid)', 'is_seller_of_product(uuid)', 'can_create_review(uuid, uuid)',
    'is_profile_visible(uuid)', 'can_register_seller()', 'can_join_seller(uuid)',
    'get_my_phone()', 'get_product_like_count(uuid)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated, service_role', f);
  END LOOP;
END $$;

-- ------------------------------------------------------------
-- 2. RLS 켜기 (알림 3개·social_auth_tokens는 이미 켜져 있음 — 정책 없음, 서버만 접근)
-- ------------------------------------------------------------
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'admin_seller_address','admin_seller_members','admin_sellers','carts','children',
    'common_code_group','common_codes','deliveries','delivery_items','domains',
    'entity_status_history','growth_records','hashtags','inquiries','main_categories','notices',
    'order_groups','order_items','orders','payments','platform_settings','product_deliveries',
    'product_descriptions','product_details','product_images','product_likes','product_options',
    'product_returns','product_stock_keepings','product_views','products','profiles',
    'review_images','review_reports','reviews','seller_banners','seller_hashtags','settlement_items','store_likes',
    'sub_categories','system_options','user_addresses','user_blocks','legal_documents','user_consents',
    'payment_attempts','ops_alerts'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;

-- ------------------------------------------------------------
-- 3. 정책
-- ------------------------------------------------------------

-- 3-1. 회원 소유 — 본인 행만 (읽기·쓰기 모두)
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['carts','user_addresses','children','product_views','store_likes','product_likes'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_own', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid())',
      t || '_own', t);
  END LOOP;
END $$;

DROP POLICY IF EXISTS growth_records_own ON public.growth_records;
CREATE POLICY growth_records_own ON public.growth_records FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM children c WHERE c.id = child_id AND c.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM children c WHERE c.id = child_id AND c.user_id = auth.uid()));

-- 3-2. 프로필 — 본인 · 관리자 · 리뷰/문의로 노출되는 회원 (칼럼 권한으로 phone 숨김, role 수정 불가)
DROP POLICY IF EXISTS profiles_select ON public.profiles;
CREATE POLICY profiles_select ON public.profiles FOR SELECT TO authenticated
  USING (profile_id = auth.uid() OR is_admin() OR is_profile_visible(profile_id));
DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
CREATE POLICY profiles_update_own ON public.profiles FOR UPDATE TO authenticated
  USING (profile_id = auth.uid()) WITH CHECK (profile_id = auth.uid());

-- 3-3. 카탈로그 — 상품: 승인 판매사 상품 · 내 판매사 상품 · 관리자 / 쓰기: 내 판매사 · 관리자
DROP POLICY IF EXISTS products_select ON public.products;
CREATE POLICY products_select ON public.products FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM admin_sellers s WHERE s.id = seller_id AND s.status = 'APPROVED')
    OR seller_id IN (SELECT my_seller_ids())
    OR is_admin()
  );
DROP POLICY IF EXISTS products_write ON public.products;
CREATE POLICY products_write ON public.products FOR ALL TO authenticated
  USING (seller_id IN (SELECT my_seller_ids()) OR is_admin())
  WITH CHECK (seller_id IN (SELECT my_seller_ids()) OR is_admin());

-- 상품 하위 테이블: 읽기는 로그인 사용자, 쓰기는 그 상품의 판매사 · 관리자
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'product_images','product_options','product_stock_keepings','product_details',
    'product_descriptions','product_deliveries','product_returns'
  ] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_select', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (true)', t || '_select', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_write', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (is_seller_of_product(product_id) OR is_admin()) WITH CHECK (is_seller_of_product(product_id) OR is_admin())',
      t || '_write', t);
  END LOOP;
END $$;

-- 공통 코드·분류·공지·설정: 읽기는 로그인 사용자, 쓰기는 관리자 (seller 시스템관리 = administrator)
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'main_categories','sub_categories','domains','hashtags','system_options',
    'common_code_group','common_codes','notices','platform_settings'
  ] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_select', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (true)', t || '_select', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_admin_write', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin())',
      t || '_admin_write', t);
  END LOOP;
END $$;

-- 3-4. 판매사
-- admin_sellers: 공개 칼럼은 로그인 사용자 전체 (상품 상세 판매자 정보), 계좌·반려사유는 칼럼 권한으로 숨김
DROP POLICY IF EXISTS admin_sellers_select ON public.admin_sellers;
CREATE POLICY admin_sellers_select ON public.admin_sellers FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS admin_sellers_insert ON public.admin_sellers;
CREATE POLICY admin_sellers_insert ON public.admin_sellers FOR INSERT TO authenticated
  WITH CHECK (can_register_seller() OR is_admin());
DROP POLICY IF EXISTS admin_sellers_update ON public.admin_sellers;
CREATE POLICY admin_sellers_update ON public.admin_sellers FOR UPDATE TO authenticated
  USING (id IN (SELECT my_seller_ids()) OR is_admin())
  WITH CHECK (id IN (SELECT my_seller_ids()) OR is_admin());
DROP POLICY IF EXISTS admin_sellers_delete ON public.admin_sellers;
CREATE POLICY admin_sellers_delete ON public.admin_sellers FOR DELETE TO authenticated USING (is_admin());

DROP POLICY IF EXISTS admin_seller_members_select ON public.admin_seller_members;
CREATE POLICY admin_seller_members_select ON public.admin_seller_members FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR is_admin());
DROP POLICY IF EXISTS admin_seller_members_insert ON public.admin_seller_members;
CREATE POLICY admin_seller_members_insert ON public.admin_seller_members FOR INSERT TO authenticated
  WITH CHECK ((user_id = auth.uid() AND can_join_seller(seller_id)) OR is_admin());
DROP POLICY IF EXISTS admin_seller_members_admin ON public.admin_seller_members;
CREATE POLICY admin_seller_members_admin ON public.admin_seller_members FOR DELETE TO authenticated
  USING (is_admin());

-- 판매사 소유 테이블: 배너·해시태그는 스토어 화면에 공개, 출고지 주소는 판매사·관리자만
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['seller_banners','seller_hashtags','admin_seller_address'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_select', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (%s)',
      t || '_select', t,
      CASE WHEN t = 'admin_seller_address'
           THEN 'seller_id IN (SELECT my_seller_ids()) OR is_admin()'
           ELSE 'true' END);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_write', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (seller_id IN (SELECT my_seller_ids()) OR is_admin()) WITH CHECK (seller_id IN (SELECT my_seller_ids()) OR is_admin())',
      t || '_write', t);
  END LOOP;
END $$;

-- 3-5. 주문 — 구매자 본인 · 해당 판매사 · 관리자 읽기 / 구매자 쓰기 없음(서버) / 판매사는 상태 칼럼만 수정
DROP POLICY IF EXISTS order_groups_select ON public.order_groups;
CREATE POLICY order_groups_select ON public.order_groups FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR is_seller_of_order_group(id) OR is_admin());

DROP POLICY IF EXISTS orders_select ON public.orders;
CREATE POLICY orders_select ON public.orders FOR SELECT TO authenticated
  USING (owns_order_group(order_group_id) OR seller_id IN (SELECT my_seller_ids()) OR is_admin());
DROP POLICY IF EXISTS orders_seller_update ON public.orders;
CREATE POLICY orders_seller_update ON public.orders FOR UPDATE TO authenticated
  USING (seller_id IN (SELECT my_seller_ids()) OR is_admin())
  WITH CHECK (seller_id IN (SELECT my_seller_ids()) OR is_admin());

DROP POLICY IF EXISTS order_items_select ON public.order_items;
CREATE POLICY order_items_select ON public.order_items FOR SELECT TO authenticated
  USING (can_read_order(order_id));

DROP POLICY IF EXISTS deliveries_select ON public.deliveries;
CREATE POLICY deliveries_select ON public.deliveries FOR SELECT TO authenticated
  USING (can_read_order(order_id));
DROP POLICY IF EXISTS deliveries_seller_update ON public.deliveries;
CREATE POLICY deliveries_seller_update ON public.deliveries FOR UPDATE TO authenticated
  USING (is_seller_of_order(order_id) OR is_admin())
  WITH CHECK (is_seller_of_order(order_id) OR is_admin());

DROP POLICY IF EXISTS delivery_items_select ON public.delivery_items;
CREATE POLICY delivery_items_select ON public.delivery_items FOR SELECT TO authenticated
  USING (can_read_delivery(delivery_id));
DROP POLICY IF EXISTS delivery_items_seller_update ON public.delivery_items;
CREATE POLICY delivery_items_seller_update ON public.delivery_items FOR UPDATE TO authenticated
  USING (is_seller_of_delivery(delivery_id) OR is_admin())
  WITH CHECK (is_seller_of_delivery(delivery_id) OR is_admin());

DROP POLICY IF EXISTS payments_select ON public.payments;
CREATE POLICY payments_select ON public.payments FOR SELECT TO authenticated
  USING (owns_order_group(order_group_id) OR is_admin());

DROP POLICY IF EXISTS entity_status_history_admin ON public.entity_status_history;
CREATE POLICY entity_status_history_admin ON public.entity_status_history FOR SELECT TO authenticated
  USING (is_admin());

DROP POLICY IF EXISTS settlement_items_select ON public.settlement_items;
CREATE POLICY settlement_items_select ON public.settlement_items FOR SELECT TO authenticated
  USING (seller_id IN (SELECT my_seller_ids()) OR is_admin());
DROP POLICY IF EXISTS settlement_items_admin_update ON public.settlement_items;
CREATE POLICY settlement_items_admin_update ON public.settlement_items FOR UPDATE TO authenticated
  USING (is_admin()) WITH CHECK (is_admin());

-- 3-6. 리뷰 · 문의
-- 숨긴 리뷰(hidden_at, 신고·관리자 조치)는 작성자·해당 판매사·관리자에게만 (2026-12, Apple 1.2)
DROP POLICY IF EXISTS reviews_select ON public.reviews;
CREATE POLICY reviews_select ON public.reviews FOR SELECT TO authenticated
  USING (hidden_at IS NULL OR user_id = auth.uid() OR is_seller_of_product(product_id) OR is_admin());
DROP POLICY IF EXISTS reviews_insert_own ON public.reviews;
CREATE POLICY reviews_insert_own ON public.reviews FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND can_create_review(delivery_item_id, product_id));
DROP POLICY IF EXISTS reviews_seller_reply ON public.reviews;
CREATE POLICY reviews_seller_reply ON public.reviews FOR UPDATE TO authenticated
  USING (is_seller_of_product(product_id) OR is_admin())
  WITH CHECK (is_seller_of_product(product_id) OR is_admin());
DROP POLICY IF EXISTS reviews_delete_own ON public.reviews;
CREATE POLICY reviews_delete_own ON public.reviews FOR DELETE TO authenticated
  USING (user_id = auth.uid() OR is_admin());

DROP POLICY IF EXISTS review_images_select ON public.review_images;
CREATE POLICY review_images_select ON public.review_images FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS review_images_own ON public.review_images;
CREATE POLICY review_images_own ON public.review_images FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM reviews r WHERE r.id = review_id AND r.user_id = auth.uid()));
DROP POLICY IF EXISTS review_images_delete ON public.review_images;
CREATE POLICY review_images_delete ON public.review_images FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM reviews r WHERE r.id = review_id AND r.user_id = auth.uid()) OR is_admin());

-- 리뷰 신고 (2026-12, Apple 1.2): 본인 이름으로만, 자기 리뷰·보이지 않는 리뷰는 신고 불가, 처리는 관리자
-- (처리는 admin_set_review_hidden() RPC — review_moderation.sql)
DROP POLICY IF EXISTS review_reports_select ON public.review_reports;
CREATE POLICY review_reports_select ON public.review_reports FOR SELECT TO authenticated
  USING (reporter_id = auth.uid() OR is_admin());
DROP POLICY IF EXISTS review_reports_insert ON public.review_reports;
CREATE POLICY review_reports_insert ON public.review_reports FOR INSERT TO authenticated
  WITH CHECK (
    reporter_id = auth.uid()
    AND status = 'PENDING' AND handled_by IS NULL AND handled_at IS NULL
    AND EXISTS (SELECT 1 FROM reviews r
                 WHERE r.id = review_id AND r.hidden_at IS NULL
                   AND r.user_id IS DISTINCT FROM auth.uid())
  );
DROP POLICY IF EXISTS review_reports_admin ON public.review_reports;
CREATE POLICY review_reports_admin ON public.review_reports FOR UPDATE TO authenticated
  USING (is_admin()) WITH CHECK (is_admin());
DROP POLICY IF EXISTS review_reports_admin_delete ON public.review_reports;
CREATE POLICY review_reports_admin_delete ON public.review_reports FOR DELETE TO authenticated
  USING (is_admin());
-- 신고 취소: 본인 신고이고 운영자가 아직 처리하지 않은(PENDING) 것만 (처리된 신고는 기록으로 남김)
DROP POLICY IF EXISTS review_reports_cancel_own ON public.review_reports;
CREATE POLICY review_reports_cancel_own ON public.review_reports FOR DELETE TO authenticated
  USING (reporter_id = auth.uid() AND status = 'PENDING');

-- 회원 차단 (2026-12): 본인 행만, 자기 자신은 차단 불가
DROP POLICY IF EXISTS user_blocks_own ON public.user_blocks;
CREATE POLICY user_blocks_own ON public.user_blocks FOR ALL TO authenticated
  USING (blocker_id = auth.uid())
  WITH CHECK (blocker_id = auth.uid() AND blocked_id <> auth.uid());

-- 약관·처리방침 (2026-12, 데이터 보호 묶음 B)
-- 공개된 버전은 비로그인도 조회 (공개 약관 페이지·가입 전 약관 보기 — "비로그인 접근 없음" 원칙의 유일한 예외)
-- 작성 중 버전은 관리자만, 공개된 버전은 수정·삭제 불가(동의 증명용)
GRANT SELECT ON public.legal_documents TO anon;
-- 비로그인은 is_admin() 실행 권한이 없어 정책을 나눈다
DROP POLICY IF EXISTS legal_documents_public ON public.legal_documents;
CREATE POLICY legal_documents_public ON public.legal_documents FOR SELECT TO anon
  USING (published_at IS NOT NULL);
DROP POLICY IF EXISTS legal_documents_select ON public.legal_documents;
CREATE POLICY legal_documents_select ON public.legal_documents FOR SELECT TO authenticated
  USING (published_at IS NOT NULL OR is_admin());
DROP POLICY IF EXISTS legal_documents_admin_insert ON public.legal_documents;
CREATE POLICY legal_documents_admin_insert ON public.legal_documents FOR INSERT TO authenticated
  WITH CHECK (is_admin());
DROP POLICY IF EXISTS legal_documents_admin_update ON public.legal_documents;
CREATE POLICY legal_documents_admin_update ON public.legal_documents FOR UPDATE TO authenticated
  USING (is_admin() AND published_at IS NULL) WITH CHECK (is_admin());
DROP POLICY IF EXISTS legal_documents_admin_delete ON public.legal_documents;
CREATE POLICY legal_documents_admin_delete ON public.legal_documents FOR DELETE TO authenticated
  USING (is_admin() AND published_at IS NULL);

-- 동의 기록: 본인 이름으로 등록만, 조회는 본인·관리자, 수정·삭제 없음 (쌓기만 — 증명용)
DROP POLICY IF EXISTS user_consents_insert_own ON public.user_consents;
CREATE POLICY user_consents_insert_own ON public.user_consents FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS user_consents_select ON public.user_consents;
CREATE POLICY user_consents_select ON public.user_consents FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR is_admin());

-- 결제 시도 기록 (#11): 쓰기는 서버(secret 키)만, 조회는 관리자만 (회원·판매자 정책 없음)
DROP POLICY IF EXISTS payment_attempts_admin_select ON public.payment_attempts;
CREATE POLICY payment_attempts_admin_select ON public.payment_attempts FOR SELECT TO authenticated
  USING (is_admin());

-- 운영 알림 (#9): 쓰기·해결은 함수로만(raise_ops_alert / admin_resolve_ops_alert), 조회는 관리자만
DROP POLICY IF EXISTS ops_alerts_admin_select ON public.ops_alerts;
CREATE POLICY ops_alerts_admin_select ON public.ops_alerts FOR SELECT TO authenticated
  USING (is_admin());

DROP POLICY IF EXISTS inquiries_select ON public.inquiries;
CREATE POLICY inquiries_select ON public.inquiries FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR is_seller_of_order_item(order_item_id) OR is_admin());
DROP POLICY IF EXISTS inquiries_insert_own ON public.inquiries;
CREATE POLICY inquiries_insert_own ON public.inquiries FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND (order_item_id IS NULL OR owns_order_item(order_item_id)));
DROP POLICY IF EXISTS inquiries_seller_answer ON public.inquiries;
CREATE POLICY inquiries_seller_answer ON public.inquiries FOR UPDATE TO authenticated
  USING (is_seller_of_order_item(order_item_id) OR is_admin())
  WITH CHECK (is_seller_of_order_item(order_item_id) OR is_admin());

-- ------------------------------------------------------------
-- 4. 칼럼 권한 (authenticated) — 행은 정책이, 칼럼은 여기서
-- ------------------------------------------------------------

-- profiles: 전화번호는 본인도 get_my_phone()으로만 읽음 (리뷰 작성자 행이 보여도 번호는 안 보이게).
--           수정은 표시용 칼럼만 — role 등 권한 칼럼은 서버만
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.profiles FROM anon, authenticated;
GRANT SELECT (profile_id, nickname, username, avatar, introduction, comment, role, created_at, updated_at)
  ON public.profiles TO authenticated;
GRANT UPDATE (nickname, username, avatar, introduction, comment, phone, updated_at)
  ON public.profiles TO authenticated;

-- admin_sellers: 계좌·반려사유는 일반 조회에서 제외 (전체 칼럼은 admin_sellers_private 뷰 — 관리자는 전체, 판매사는 자기 행)
REVOKE SELECT ON public.admin_sellers FROM anon, authenticated;
GRANT SELECT (id, seller_code, bizr_no, name, representative_name, zone_code, address, address_detail,
              business, domain_id, created_at, updated_at, status, cs_phone, cs_email,
              mail_order_sales_number, mail_order_sales_exempt)
  ON public.admin_sellers TO authenticated;

-- 판매자가 바꾸는 칼럼만 (금액·환불·구매확정 칼럼 보호). 구매자는 이 테이블들에 UPDATE 정책 자체가 없다.
REVOKE UPDATE ON public.orders, public.deliveries, public.delivery_items, public.reviews, public.inquiries
  FROM anon, authenticated;
GRANT UPDATE (status, confirmed_at, cancel_reason, updated_at) ON public.orders TO authenticated;  -- cancel_reason: 판매자 취소 사유 (2026-12)
GRANT UPDATE (status, courier, tracking_number, shipped_at, delivered_at, updated_at) ON public.deliveries TO authenticated;
GRANT UPDATE (status, reject_reason, return_approved_at, return_received_at, updated_at) ON public.delivery_items TO authenticated;
GRANT UPDATE (seller_reply, seller_replied_at) ON public.reviews TO authenticated;
GRANT UPDATE (status, answer, answered_at, updated_at) ON public.inquiries TO authenticated;

-- 판매사 전체 칼럼(계좌·반려사유 포함) — 소유자 권한 뷰라 칼럼 권한을 거치지 않고, 행은 WHERE로 제한:
-- 관리자는 모든 판매사(승인 목록·정산 상세), 판매자는 자기 판매사(정산 상세의 내 계좌)
DROP VIEW IF EXISTS public.admin_seller_payouts;
CREATE OR REPLACE VIEW public.admin_sellers_private AS
  SELECT *
    FROM public.admin_sellers
   WHERE is_admin() OR id IN (SELECT my_seller_ids());
REVOKE ALL ON public.admin_sellers_private FROM PUBLIC, anon;
GRANT SELECT ON public.admin_sellers_private TO authenticated;

-- ------------------------------------------------------------
-- 5. 판매사 승인 상태 보호 — 판매자와 관리자가 같은 역할(authenticated)이라 칼럼 권한으로 구분 불가
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_admin_sellers_status()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- 서버(service_role)·크론(postgres)·관리자는 통과
  IF auth.uid() IS NULL OR is_admin() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.status := 'PENDING';
    NEW.rejection_reason := NULL;
  ELSIF NEW.status IS DISTINCT FROM OLD.status
     OR NEW.rejection_reason IS DISTINCT FROM OLD.rejection_reason THEN
    -- 판매자는 재신청(정보 수정 후 다시 심사 대기)만 가능 — seller updateSellerInfo가 PENDING + 사유 비움으로 보냄
    -- 승인(APPROVED)·반려(REJECTED)·반려 사유 작성은 관리자만
    IF NOT (NEW.status = 'PENDING' AND NEW.rejection_reason IS NULL) THEN
      RAISE EXCEPTION '판매사 승인 상태는 관리자만 변경할 수 있습니다' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_admin_sellers_status ON public.admin_sellers;
CREATE TRIGGER guard_admin_sellers_status
BEFORE INSERT OR UPDATE ON public.admin_sellers
FOR EACH ROW EXECUTE FUNCTION public.guard_admin_sellers_status();

-- 주문 생성이 서버로 옮겨졌으므로 재고 차감 함수는 로그인 사용자도 호출 불가 (kend 9a5ab70 이후)
REVOKE EXECUTE ON FUNCTION public.decrement_stock(uuid, integer) FROM authenticated;

COMMIT;
