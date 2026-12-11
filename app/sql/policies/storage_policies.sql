-- ============================================================
-- Storage 정책 (2026-12 — 출시 전 데이터 보호 묶음 D, 체크리스트 P0-4)
--
-- 이전 문제: products·sellers 버킷을 로그인한 누구나 올리기·덮어쓰기·지우기 가능
--   (구매자 계정으로 상품 이미지 삭제, 다른 판매사 로고 바꿔치기). 4개 버킷 모두 비로그인 목록 조회 가능
--   (파일 이름에 회원 ID·자녀 ID).
--
-- 원칙 (rls_policies.sql과 같은 기준 — my_seller_ids()·is_admin() 재사용):
--   - 모든 정책 TO authenticated, 비로그인은 API로 아무것도 못 함
--   - 화면 이미지 표시는 공개 버킷의 공개 주소라 정책을 거치지 않음 → SELECT 정책은 목록·다운로드·덮어쓰기용으로
--     쓰기 권한과 같은 범위로 제한
--   - 경로 규칙
--       products: products/{storage_folder}/{images|descriptions}/{파일}  — storage_folder = products.storage_folder
--       sellers : {seller_code}/logo, {seller_code}/banners/{파일}
--       reviews : {회원 ID}/{delivery_item_id}/{파일}
--       profiles: {회원 ID} (본인), {회원 ID}/{자녀 ID}
--
-- 남는 빈틈(의도): 등록 중이라 아직 상품 행이 없는 폴더는 판매사 소속 회원이면 쓸 수 있다 — 폴더 이름이
--   무작위 UUID이고 상품 저장 순간 주인이 정해진다. 구매자는 판매사 소속이 아니라 이 경우도 막힌다.
--
-- 선행: rls_policies.sql (is_admin, my_seller_ids). 코드 변경 없음.
-- 롤백: 이 파일의 정책을 DROP하고 이전 정책 재생성 (적용 전 덤프 보관)
-- ============================================================

-- 판별 함수 --------------------------------------------------

-- 상품 이미지 폴더를 쓸 수 있는가: 관리자 / 그 폴더 상품이 내 판매사 것 / 아직 상품이 없는 새 폴더(판매사 소속만)
CREATE OR REPLACE FUNCTION public.can_write_product_folder(p_folder text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT is_admin()
      OR (
        EXISTS (SELECT 1 FROM my_seller_ids())
        AND (
          NOT EXISTS (SELECT 1 FROM products WHERE storage_folder = p_folder)
          OR EXISTS (
            SELECT 1 FROM products
             WHERE storage_folder = p_folder
               AND seller_id IN (SELECT my_seller_ids())
          )
        )
      );
$$;

-- 이 판매자 코드가 내 판매사인가 (관리자는 전부)
CREATE OR REPLACE FUNCTION public.is_my_seller_code(p_code text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT is_admin()
      OR EXISTS (
        SELECT 1 FROM admin_sellers
         WHERE seller_code = p_code
           AND id IN (SELECT my_seller_ids())
      );
$$;

REVOKE ALL ON FUNCTION public.can_write_product_folder(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_my_seller_code(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_write_product_folder(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_my_seller_code(text) TO authenticated, service_role;

-- 이전 정책 정리 -------------------------------------------------
DROP POLICY IF EXISTS "Authenticated users can delete seller logos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update seller logos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload seller logos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload to products folder" ON storage.objects;
DROP POLICY IF EXISTS "Public can view product images" ON storage.objects;
DROP POLICY IF EXISTS "Public read access for seller logos" ON storage.objects;
DROP POLICY IF EXISTS "Public read profiles" ON storage.objects;
DROP POLICY IF EXISTS "Public read review images" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete own profile" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete own review images" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete own uploaded files" ON storage.objects;
DROP POLICY IF EXISTS "Users can update own profile" ON storage.objects;
DROP POLICY IF EXISTS "Users can upload own profile" ON storage.objects;
DROP POLICY IF EXISTS "Users can upload own review images" ON storage.objects;

-- products: 상품 이미지 ------------------------------------------
DROP POLICY IF EXISTS products_select ON storage.objects;
DROP POLICY IF EXISTS products_insert ON storage.objects;
DROP POLICY IF EXISTS products_update ON storage.objects;
DROP POLICY IF EXISTS products_delete ON storage.objects;

CREATE POLICY products_select ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'products' AND (storage.foldername(name))[1] = 'products'
         AND can_write_product_folder((storage.foldername(name))[2]));
CREATE POLICY products_insert ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'products' AND (storage.foldername(name))[1] = 'products'
              AND can_write_product_folder((storage.foldername(name))[2]));
CREATE POLICY products_update ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'products' AND (storage.foldername(name))[1] = 'products'
         AND can_write_product_folder((storage.foldername(name))[2]))
  WITH CHECK (bucket_id = 'products' AND (storage.foldername(name))[1] = 'products'
              AND can_write_product_folder((storage.foldername(name))[2]));
CREATE POLICY products_delete ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'products' AND (storage.foldername(name))[1] = 'products'
         AND can_write_product_folder((storage.foldername(name))[2]));

-- sellers: 판매사 로고·배너 ---------------------------------------
DROP POLICY IF EXISTS sellers_select ON storage.objects;
DROP POLICY IF EXISTS sellers_insert ON storage.objects;
DROP POLICY IF EXISTS sellers_update ON storage.objects;
DROP POLICY IF EXISTS sellers_delete ON storage.objects;

CREATE POLICY sellers_select ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'sellers' AND is_my_seller_code((storage.foldername(name))[1]));
CREATE POLICY sellers_insert ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'sellers' AND is_my_seller_code((storage.foldername(name))[1]));
CREATE POLICY sellers_update ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'sellers' AND is_my_seller_code((storage.foldername(name))[1]))
  WITH CHECK (bucket_id = 'sellers' AND is_my_seller_code((storage.foldername(name))[1]));
CREATE POLICY sellers_delete ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'sellers' AND is_my_seller_code((storage.foldername(name))[1]));

-- reviews: 리뷰 사진 (본인 폴더, 관리자는 조회·삭제 — 신고 조치용) -------
DROP POLICY IF EXISTS reviews_select ON storage.objects;
DROP POLICY IF EXISTS reviews_insert ON storage.objects;
DROP POLICY IF EXISTS reviews_delete ON storage.objects;

CREATE POLICY reviews_select ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'reviews' AND ((storage.foldername(name))[1] = auth.uid()::text OR is_admin()));
CREATE POLICY reviews_insert ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'reviews' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY reviews_delete ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'reviews' AND ((storage.foldername(name))[1] = auth.uid()::text OR is_admin()));

-- profiles: 회원·자녀 사진 (본인 파일 {uid} 또는 본인 폴더 {uid}/...) -----
DROP POLICY IF EXISTS profiles_select ON storage.objects;
DROP POLICY IF EXISTS profiles_insert ON storage.objects;
DROP POLICY IF EXISTS profiles_update ON storage.objects;
DROP POLICY IF EXISTS profiles_delete ON storage.objects;

CREATE POLICY profiles_select ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'profiles' AND (name = auth.uid()::text OR (storage.foldername(name))[1] = auth.uid()::text OR is_admin()));
CREATE POLICY profiles_insert ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'profiles' AND (name = auth.uid()::text OR (storage.foldername(name))[1] = auth.uid()::text));
CREATE POLICY profiles_update ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'profiles' AND (name = auth.uid()::text OR (storage.foldername(name))[1] = auth.uid()::text))
  WITH CHECK (bucket_id = 'profiles' AND (name = auth.uid()::text OR (storage.foldername(name))[1] = auth.uid()::text));
CREATE POLICY profiles_delete ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'profiles' AND (name = auth.uid()::text OR (storage.foldername(name))[1] = auth.uid()::text OR is_admin()));
