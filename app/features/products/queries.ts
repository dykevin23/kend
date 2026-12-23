import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "~/supa-client";
import { isProductDiscoverable, isSkuPurchasable } from "./status";

type Client = SupabaseClient<Database>;

/**
 * 상품 기본 정보만 조회 (id, 이름, 대표이미지) — 리뷰 작성 폼처럼 가벼운 조회가 필요한 곳에서 사용
 */
export const getProductSummaryByCode = async (client: Client, productCode: string) => {
  const { data, error } = await client
    .from("products")
    .select(
      `
      id,
      product_code,
      name,
      product_images!product_images_product_id_products_id_fk ( url, type )
    `
    )
    .eq("product_code", productCode)
    .single();

  if (error) throw error;

  const mainImage = data.product_images.find((img) => img.type === "MAIN");

  return {
    id: data.id,
    productCode: data.product_code,
    name: data.name,
    mainImage: mainImage?.url ?? null,
  };
};

/**
 * 상품 상세 조회 (by product_code)
 * - 상품 기본 정보
 * - 이미지 (메인 + 추가)
 * - SKU 정보 (가격, 옵션)
 * - 상세 설명 (description)
 * - 상품 상세 (브랜드, 제조사)
 */
export const getProductByCode = async (client: Client, productCode: string) => {
  const { data, error } = await client
    .from("products")
    .select(
      `
      id,
      product_code,
      name,
      status,
      domain_id,
      main_category,
      sub_category,
      target_age,
      target_gender,
      seller_id,
      admin_sellers!products_seller_id_admin_sellers_id_fk (
        id,
        name,
        seller_code,
        bizr_no,
        representative_name,
        address,
        address_detail,
        cs_phone,
        cs_email,
        mail_order_sales_number,
        mail_order_sales_exempt
      ),
      product_images!product_images_product_id_products_id_fk (
        id,
        url,
        type,
        sort_order,
        created_at
      ),
      product_stock_keepings!product_stock_keepings_product_id_products_id_fk (
        id,
        sku_code,
        options,
        regular_price,
        sale_price,
        stock,
        status
      ),
      product_descriptions!product_descriptions_product_id_products_id_fk (
        id,
        type,
        content
      ),
      product_details!product_details_product_id_products_id_fk (
        id,
        brand,
        maker,
        size_notice_visible
      ),
      product_deliveries!product_deliveries_product_id_products_id_fk (
        shipping_fee_type,
        shipping_fee,
        free_shipping_condition
      )
    `
    )
    .eq("product_code", productCode)
    .single();

  if (error) throw error;

  // 도메인의 system_options 조회 (옵션 코드 -> 이름 매핑용)
  const optionCodeToName: Record<string, string> = {};
  if (data.domain_id) {
    const { data: systemOptions } = await client
      .from("system_options")
      .select("id, code, name")
      .eq("domain_id", data.domain_id);

    systemOptions?.forEach((opt) => {
      optionCodeToName[opt.code] = opt.name;
    });
  }

  // 이미지 분류 — 같은 type 안에서는 seller가 저장한 화면 순서(sort_order)대로.
  // sort_order가 같으면(0018 이전 저장분은 전부 0) created_at으로 보조 정렬.
  const byDisplayOrder = (
    a: { sort_order: number; created_at: string },
    b: { sort_order: number; created_at: string }
  ) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at);
  const mainImage = data.product_images.find((img) => img.type === "MAIN");
  const additionalImages = data.product_images
    .filter((img) => img.type === "ADDITIONAL")
    .sort(byDisplayOrder);
  // 사이즈표 이미지 (패션 도메인만, 선택 입력 — 없으면 상세에서 사이즈 탭/섹션 숨김)
  const sizeChartImages = data.product_images
    .filter((img) => img.type === "SIZE_CHART")
    .sort(byDisplayOrder)
    .map((img) => img.url);
  const allImages = mainImage
    ? [mainImage, ...additionalImages]
    : additionalImages;

  // 구매 가능한 SKU(SALE 상태 + 재고 있음) 중 최저가. 전부 품절/중단이라도
  // 상세는 계속 보여줘야 하는 화면이라(참조 그룹) 가격이 0원으로 꺼지면 안 됨 —
  // 그때는 전체 SKU 기준 최저가로 폴백한다 (likes와 동일한 규칙).
  const purchasableSkus = data.product_stock_keepings.filter(isSkuPurchasable);
  const availableSkus = (
    purchasableSkus.length > 0
      ? purchasableSkus
      : data.product_stock_keepings.filter((sku) => sku.status !== "REGISTERED")
  ).sort((a, b) => (a.sale_price ?? 0) - (b.sale_price ?? 0));

  const lowestPriceSku = availableSkus[0];
  const regularPrice = lowestPriceSku?.regular_price ?? 0;
  const salePrice = lowestPriceSku?.sale_price ?? 0;
  const discountRate =
    regularPrice > 0
      ? Math.round(((regularPrice - salePrice) / regularPrice) * 100)
      : 0;

  // Description (이미지 타입) - 각 레코드의 content가 단일 URL
  const descriptionImages = data.product_descriptions
    .filter((desc) => desc.type === "IMAGE" && desc.content)
    .map((desc) => desc.content as string);

  // 상품 상세 정보
  const productDetail = data.product_details[0];

  return {
    id: data.id,
    productCode: data.product_code,
    name: data.name,
    status: data.status,
    domainId: data.domain_id,
    mainCategory: data.main_category,
    subCategory: data.sub_category,
    targetAge: data.target_age,
    targetGender: data.target_gender,
    // 판매자 정보
    seller: data.admin_sellers
      ? {
          id: data.admin_sellers.id,
          name: data.admin_sellers.name,
          sellerCode: data.admin_sellers.seller_code,
          // 통신판매중개자의 판매자 정보 제공(전자상거래법 제20조) — 값은 seller 판매자 등록 정보에서 입력
          businessNumber: data.admin_sellers.bizr_no,
          representativeName: data.admin_sellers.representative_name,
          address: [data.admin_sellers.address, data.admin_sellers.address_detail]
            .filter(Boolean)
            .join(" "),
          csPhone: data.admin_sellers.cs_phone,
          csEmail: data.admin_sellers.cs_email,
          mailOrderSalesNumber: data.admin_sellers.mail_order_sales_number,
          mailOrderSalesExempt: data.admin_sellers.mail_order_sales_exempt,
        }
      : null,
    // 이미지
    images: allImages.map((img) => ({
      id: img.id,
      url: img.url,
      type: img.type,
    })),
    // 가격 정보
    regularPrice,
    salePrice,
    discountRate,
    // SKU 목록 (옵션 선택용)
    skus: data.product_stock_keepings
      .filter((sku) => sku.status !== "REGISTERED")
      .map((sku) => ({
        id: sku.id,
        skuCode: sku.sku_code,
        options: sku.options as Record<string, string> | null,
        regularPrice: sku.regular_price ?? 0,
        salePrice: sku.sale_price ?? 0,
        stock: sku.stock,
        status: sku.status,
      })),
    // 상세 설명 이미지
    descriptionImages,
    // 사이즈표 이미지 (url, 표시 순서)
    sizeChartImages,
    // 사이즈표 아래 기본 안내 문구 표시 여부 (seller 상품별 설정, 행 없으면 DB 기본값과 같은 true)
    sizeNoticeVisible: productDetail?.size_notice_visible ?? true,
    // 브랜드/제조사
    brand: productDetail?.brand ?? null,
    maker: productDetail?.maker ?? null,
    // 옵션 코드 -> 이름 매핑
    optionCodeToName,
    // 배송 정보
    delivery: data.product_deliveries[0]
      ? {
          shippingFeeType: data.product_deliveries[0].shipping_fee_type,
          shippingFee: data.product_deliveries[0].shipping_fee,
          freeShippingCondition: data.product_deliveries[0].free_shipping_condition,
        }
      : null,
  };
};

export type ProductDetail = Awaited<ReturnType<typeof getProductByCode>>;

/**
 * 랜덤 상품 조회 (추천 상품 영역용)
 * - 판매 가능한 상품 중 랜덤으로 N개 반환
 */
export const getRandomProducts = async (client: Client, limit = 10) => {
  const { data, error } = await client
    .from("products")
    .select(
      `
      id,
      product_code,
      name,
      status,
      main_category,
      sub_category,
      product_images!product_images_product_id_products_id_fk (
        url,
        type
      ),
      product_stock_keepings!product_stock_keepings_product_id_products_id_fk (
        regular_price,
        sale_price,
        stock,
        status
      )
    `
    )
    .eq("status", "SALE")
    .order("created_at", { ascending: false });

  if (error) throw error;

  const available = data.filter((product) =>
    isProductDiscoverable(product.status, product.product_stock_keepings)
  );

  const shuffled = available.sort(() => Math.random() - 0.5).slice(0, limit);

  return shuffled.map((product) => {
    const mainImage = product.product_images.find((img) => img.type === "MAIN");
    const availableSkus = product.product_stock_keepings
      .filter(isSkuPurchasable)
      .sort((a, b) => (a.sale_price ?? 0) - (b.sale_price ?? 0));

    const activeSku = availableSkus[0];
    const regularPrice = activeSku?.regular_price ?? 0;
    const salePrice = activeSku?.sale_price ?? 0;
    const discountRate =
      regularPrice > 0
        ? Math.round(((regularPrice - salePrice) / regularPrice) * 100)
        : 0;

    return {
      id: product.id,
      productCode: product.product_code,
      name: product.name,
      mainCategory: product.main_category,
      mainImage: mainImage?.url ?? null,
      regularPrice,
      salePrice,
      discountRate,
    };
  });
};

export type RandomProduct = Awaited<ReturnType<typeof getRandomProducts>>[number];

/**
 * 사용자가 최근 조회한 상품 목록 (최근 순)
 */
export const getRecentlyViewedProducts = async (
  client: Client,
  userId: string,
  limit = 20
) => {
  const { data, error } = await client
    .from("product_views")
    .select(
      `
      product_id,
      viewed_at,
      products!inner (
        id,
        product_code,
        name,
        seller_id,
        admin_sellers!products_seller_id_admin_sellers_id_fk (
          id,
          name,
          seller_code
        ),
        product_images!product_images_product_id_products_id_fk (
          id,
          url,
          type
        ),
        product_stock_keepings!product_stock_keepings_product_id_products_id_fk (
          regular_price,
          sale_price,
          stock,
          status
        )
      )
    `
    )
    .eq("user_id", userId)
    .order("viewed_at", { ascending: false })
    .limit(limit);

  if (error) throw error;

  return data.map((item) => {
    const product = item.products;
    const mainImage = product.product_images.find((img) => img.type === "MAIN");

    // 구매 가능한 SKU 중 최저가. 전부 구매불가(품절/중단 등)라도 참조 화면이라
    // 상품 자체는 계속 보여줘야 하므로, 그때는 전체 SKU 기준 최저가로 폴백한다.
    const purchasableSkus = product.product_stock_keepings.filter(isSkuPurchasable);
    const priceSkus =
      purchasableSkus.length > 0
        ? purchasableSkus
        : product.product_stock_keepings.filter((sku) => sku.status !== "REGISTERED");
    const lowestPriceSku = priceSkus.sort(
      (a, b) => (a.sale_price ?? 0) - (b.sale_price ?? 0)
    )[0];

    const regularPrice = lowestPriceSku?.regular_price ?? 0;
    const salePrice = lowestPriceSku?.sale_price ?? 0;
    const discountRate =
      regularPrice > 0
        ? Math.round(((regularPrice - salePrice) / regularPrice) * 100)
        : 0;

    return {
      productId: item.product_id,
      viewedAt: item.viewed_at,
      product: {
        id: product.id,
        productCode: product.product_code,
        name: product.name,
        mainImage: mainImage?.url ?? null,
        regularPrice,
        salePrice,
        discountRate,
      },
      seller: product.admin_sellers
        ? {
            id: product.admin_sellers.id,
            name: product.admin_sellers.name,
            sellerCode: product.admin_sellers.seller_code,
          }
        : null,
    };
  });
};

export type RecentlyViewedProduct = Awaited<
  ReturnType<typeof getRecentlyViewedProducts>
>[number];
