import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "~/supa-client";

type Client = SupabaseClient<Database>;

/**
 * 리뷰 수정·삭제 (2026-12)
 *
 * 서버 전용 클라이언트(makeAdminClient)로 호출한다 — 본인 리뷰인지 여기서 확인한 뒤 바꾼다.
 * 구매자에게 reviews 칼럼 수정 권한을 열면 판매자 답변 정책(reviews_seller_reply)과 겹쳐 판매자도
 * 별점·내용을 바꿀 수 있게 되므로, 주문 쓰기와 같이 서버 경유로 처리한다 (RLS 부록 A 원칙 1).
 */

const MAX_IMAGES = 5;

/** reviews 버킷 공개 주소 → 저장 경로 ({userId}/{deliveryItemId}/{파일}) */
const toStoragePath = (url: string) => {
  const marker = "/storage/v1/object/public/reviews/";
  const index = url.indexOf(marker);
  return index === -1 ? null : decodeURIComponent(url.slice(index + marker.length));
};

const loadOwnReview = async (client: Client, userId: string, reviewId: string) => {
  const { data, error } = await client
    .from("reviews")
    .select("id, user_id, review_images!review_images_review_id_reviews_id_fk ( id, url )")
    .eq("id", reviewId)
    .maybeSingle();
  if (error) throw error;
  if (!data || data.user_id !== userId) {
    throw new Error("리뷰를 찾을 수 없어요.");
  }
  return data;
};

const removeStorageFiles = async (client: Client, urls: string[]) => {
  const paths = urls.map(toStoragePath).filter((path): path is string => !!path);
  if (paths.length === 0) return;
  // 파일 정리 실패가 수정·삭제 자체를 막지 않게 — 남은 파일은 화면에서 참조하지 않음
  const { error } = await client.storage.from("reviews").remove(paths);
  if (error) console.error("리뷰 사진 파일 삭제 실패:", error.message);
};

export const updateReview = async (
  client: Client,
  {
    userId,
    reviewId,
    rating,
    content,
    imageUrls,
  }: { userId: string; reviewId: string; rating: number; content: string; imageUrls: string[] }
) => {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new Error("별점은 1~5 사이여야 합니다.");
  }
  if (!content.trim()) {
    throw new Error("리뷰 내용을 입력해주세요.");
  }
  if (imageUrls.length > MAX_IMAGES) {
    throw new Error(`사진은 최대 ${MAX_IMAGES}장까지 첨부할 수 있어요.`);
  }
  // 새 사진은 본인 폴더에 올린 것만 — 다른 회원 사진 주소를 끼워 넣지 못하게
  for (const url of imageUrls) {
    const path = toStoragePath(url);
    if (!path || !path.startsWith(`${userId}/`)) {
      throw new Error("첨부한 사진을 확인할 수 없어요. 다시 올려 주세요.");
    }
  }

  const review = await loadOwnReview(client, userId, reviewId);

  const { error: updateError } = await client
    .from("reviews")
    .update({ rating, content: content.trim(), edited_at: new Date().toISOString() })
    .eq("id", reviewId)
    .eq("user_id", userId);
  if (updateError) throw updateError;

  const before = review.review_images;
  const removed = before.filter((image) => !imageUrls.includes(image.url));
  const added = imageUrls.filter((url) => !before.some((image) => image.url === url));

  if (removed.length > 0) {
    const { error } = await client
      .from("review_images")
      .delete()
      .in("id", removed.map((image) => image.id));
    if (error) throw error;
    await removeStorageFiles(client, removed.map((image) => image.url));
  }
  if (added.length > 0) {
    const { error } = await client
      .from("review_images")
      .insert(added.map((url) => ({ review_id: reviewId, url })));
    if (error) throw error;
  }
};

export const deleteReview = async (
  client: Client,
  { userId, reviewId }: { userId: string; reviewId: string }
) => {
  const review = await loadOwnReview(client, userId, reviewId);

  // review_images는 FK cascade로 함께 삭제된다
  const { error } = await client.from("reviews").delete().eq("id", reviewId).eq("user_id", userId);
  if (error) throw error;

  await removeStorageFiles(client, review.review_images.map((image) => image.url));
};
