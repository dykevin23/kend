import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "~/supa-client";

type Client = SupabaseClient<Database>;

/**
 * 사용자가 이미 리뷰를 작성한 구매확정 건(delivery_item) 목록 — 리뷰 ID 포함
 * "이미 작성했는지" 판단 + "그 리뷰 보기" 링크 구성에 함께 사용
 */
export const getReviewedDeliveryItems = async (client: Client, userId: string) => {
  const { data, error } = await client
    .from("reviews")
    .select("id, delivery_item_id")
    .eq("user_id", userId);

  if (error) throw error;
  return data.map((r) => ({ deliveryItemId: r.delivery_item_id, reviewId: r.id }));
};

export type ReviewedDeliveryItem = Awaited<
  ReturnType<typeof getReviewedDeliveryItems>
>[number];

/**
 * 상품 리뷰 목록 조회 (최신순)
 *
 * 2026-12 (Apple 1.2): 내가 차단한 회원의 리뷰는 빼고, 숨긴 리뷰는 내 것만 남긴다
 * (RLS는 판매사·관리자에게 숨긴 리뷰도 보여주지만 상품 화면은 모두에게 같게 — 작성자 본인은 "숨김" 표시용)
 */
export const getProductReviews = async (
  client: Client,
  productId: string,
  viewerId?: string | null
) => {
  const blockedIds = viewerId ? await getBlockedUserIds(client, viewerId) : [];

  let query = client
    .from("reviews")
    .select(
      `
      id,
      user_id,
      hidden_at,
      rating,
      content,
      created_at,
      seller_reply,
      seller_replied_at,
      edited_at,
      profiles!reviews_user_id_profiles_profile_id_fk ( nickname ),
      review_images!review_images_review_id_reviews_id_fk ( url )
    `
    )
    .eq("product_id", productId)
    .order("created_at", { ascending: false });

  query = viewerId
    ? query.or(`hidden_at.is.null,user_id.eq.${viewerId}`)
    : query.is("hidden_at", null);
  if (blockedIds.length > 0) {
    // 탈퇴 회원 리뷰(user_id NULL)는 남긴다 — NULL은 NOT IN 비교가 참이 아니라 그냥 걸면 함께 빠진다
    query = query.or(`user_id.is.null,user_id.not.in.(${blockedIds.join(",")})`);
  }

  const { data, error } = await query;
  if (error) throw error;

  return data.map((review) => ({
    id: review.id,
    authorId: review.user_id,
    isMine: !!viewerId && review.user_id === viewerId,
    isHidden: !!review.hidden_at,
    rating: review.rating,
    content: review.content,
    createdAt: review.created_at,
    nickname: review.profiles?.nickname ?? "탈퇴한 회원",
    imageUrls: review.review_images.map((img) => img.url),
    sellerReply: review.seller_reply,
    sellerRepliedAt: review.seller_replied_at,
    editedAt: review.edited_at,
  }));
};

export type ProductReview = Awaited<ReturnType<typeof getProductReviews>>[number];

/**
 * 사용자가 작성한 리뷰 목록 조회 (마이페이지 "내가 쓴 리뷰", 최신순)
 */
export const getUserReviews = async (client: Client, userId: string) => {
  const { data, error } = await client
    .from("reviews")
    .select(
      `
      id,
      rating,
      content,
      created_at,
      seller_reply,
      seller_replied_at,
      edited_at,
      hidden_at,
      delivery_item_id,
      products!reviews_product_id_products_id_fk (
        id,
        product_code,
        name,
        product_images!product_images_product_id_products_id_fk ( url, type )
      ),
      review_images!review_images_review_id_reviews_id_fk ( url ),
      delivery_items!reviews_delivery_item_id_delivery_items_id_fk (
        order_items!delivery_items_order_item_id_order_items_id_fk (
          options,
          sale_price
        )
      )
    `
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) throw error;

  return data.map((review) => {
    const mainImage = review.products.product_images.find(
      (img) => img.type === "MAIN"
    );
    return {
      id: review.id,
      rating: review.rating,
      content: review.content,
      createdAt: review.created_at,
      imageUrls: review.review_images.map((img) => img.url),
      sellerReply: review.seller_reply,
      sellerRepliedAt: review.seller_replied_at,
      editedAt: review.edited_at,
      isHidden: !!review.hidden_at,
      deliveryItemId: review.delivery_item_id,
      product: {
        id: review.products.id,
        productCode: review.products.product_code,
        name: review.products.name,
        mainImage: mainImage?.url ?? null,
        options: review.delivery_items.order_items.options as Record<
          string,
          string
        > | null,
        salePrice: review.delivery_items.order_items.sale_price,
      },
    };
  });
};

export type UserReview = Awaited<ReturnType<typeof getUserReviews>>[number];

/**
 * 사용자가 작성한 리뷰 개수 (마이페이지 퀵메뉴 카운트용)
 */
export const getUserReviewCount = async (client: Client, userId: string) => {
  const { count, error } = await client
    .from("reviews")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId);

  if (error) throw error;
  return count ?? 0;
};

/**
 * 상품 평점 요약 (평균, 개수) — 리뷰가 없으면 0
 */
/**
 * 화면에 보이는 리뷰 목록으로 평점 요약 — 목록과 평균·개수가 어긋나지 않게 (2026-12)
 * (숨긴 리뷰·차단한 회원 리뷰는 getProductReviews에서 이미 빠짐, 숨긴 내 리뷰는 평균에서 제외)
 */
export const summarizeRatings = (reviews: { rating: number; isHidden: boolean }[]) => {
  const visible = reviews.filter((review) => !review.isHidden);
  if (visible.length === 0) return { average: 0, count: 0 };
  const total = visible.reduce((sum, review) => sum + review.rating, 0);
  return { average: Math.round((total / visible.length) * 10) / 10, count: visible.length };
};

export const getProductRatingSummary = async (client: Client, productId: string) => {
  const { data, error } = await client
    .from("reviews")
    .select("rating")
    .eq("product_id", productId)
    .is("hidden_at", null); // 숨긴 리뷰는 평균에서 제외 — 판매사·관리자·작성자도 다른 회원과 같은 평균

  if (error) throw error;

  if (data.length === 0) {
    return { average: 0, count: 0 };
  }

  const total = data.reduce((sum, r) => sum + r.rating, 0);
  return {
    average: Math.round((total / data.length) * 10) / 10,
    count: data.length,
  };
};

/** 내가 차단한 회원 ID 목록 (리뷰 목록에서 빼는 용도) */
export const getBlockedUserIds = async (client: Client, userId: string) => {
  const { data, error } = await client
    .from("user_blocks")
    .select("blocked_id")
    .eq("blocker_id", userId);
  if (error) throw error;
  return data.map((row) => row.blocked_id);
};

/** 차단한 사용자 관리 화면 — 닉네임은 is_profile_visible(차단한 회원 포함)로 보인다 */
export const getBlockedUsers = async (client: Client, userId: string) => {
  const { data, error } = await client
    .from("user_blocks")
    .select("blocked_id, created_at, profiles!user_blocks_blocked_id_profiles_profile_id_fk ( nickname )")
    .eq("blocker_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data.map((row) => ({
    userId: row.blocked_id,
    nickname: row.profiles?.nickname ?? "회원",
    blockedAt: row.created_at,
  }));
};
