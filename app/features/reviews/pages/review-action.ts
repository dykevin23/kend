import { trackServer } from "~/lib/analytics.server";
import { makeSSRClient } from "~/supa-client";
import { createReview } from "~/features/reviews/mutations";
import { deleteReview, updateReview } from "~/features/reviews/mutations.server";
import { makeAdminClient } from "~/lib/supa-admin.server";
import { actionErrorResponse } from "~/lib/error-handler";
import type { Route } from "./+types/review-action";

export const action = async ({ request }: Route.ActionArgs) => {
  const { client } = makeSSRClient(request);
  const {
    data: { user },
  } = await client.auth.getUser();

  if (!user) {
    return { success: false, error: "로그인이 필요합니다." };
  }

  const formData = await request.formData();
  const intent = formData.get("intent") as string;

  if (intent === "create") {
    try {
      const productId = formData.get("productId") as string;
      const deliveryItemId = formData.get("deliveryItemId") as string;
      const rating = Number(formData.get("rating"));
      const content = (formData.get("content") as string)?.trim();
      const imageUrls = formData.getAll("imageUrls") as string[];

      if (!rating || !content) {
        return { success: false, error: "별점과 리뷰 내용을 모두 입력해 주세요." };
      }

      const review = await createReview(client, {
        userId: user.id,
        productId,
        deliveryItemId,
        rating,
        content,
        imageUrls,
      });

      trackServer(request, user.id, "review_written", { rating });
      return { success: true, reviewId: review.id };
    } catch (error) {
      return actionErrorResponse(error);
    }
  }

  // 수정·삭제는 본인 확인 후 서버 권한으로 (mutations.server.ts 설명 참고)
  if (intent === "update") {
    try {
      const reviewId = formData.get("reviewId") as string;
      const rating = Number(formData.get("rating"));
      const content = (formData.get("content") as string)?.trim();
      const imageUrls = formData.getAll("imageUrls") as string[];

      if (!rating || !content) {
        return { success: false, error: "별점과 리뷰 내용을 모두 입력해 주세요." };
      }

      await updateReview(makeAdminClient(), {
        userId: user.id,
        reviewId,
        rating,
        content,
        imageUrls,
      });

      trackServer(request, user.id, "review_edited", { rating });
      return { success: true, reviewId };
    } catch (error) {
      return actionErrorResponse(error);
    }
  }

  if (intent === "delete") {
    try {
      const reviewId = formData.get("reviewId") as string;
      await deleteReview(makeAdminClient(), { userId: user.id, reviewId });
      trackServer(request, user.id, "review_deleted", {});
      return { success: true, reviewId };
    } catch (error) {
      return actionErrorResponse(error);
    }
  }

  // 신고·차단 (2026-12, Apple 1.2) — RLS가 본인 이름·본인 행만 허용하므로 로그인 회원 권한으로 처리
  if (intent === "report") {
    const reviewId = formData.get("reviewId") as string;
    const reason = formData.get("reason") as string;
    const detail = (formData.get("detail") as string | null)?.trim() || null;
    const REASONS = ["SPAM", "ABUSIVE", "SEXUAL", "PERSONAL_INFO", "IRRELEVANT", "OTHER"] as const;
    if (!REASONS.includes(reason as (typeof REASONS)[number])) {
      return { success: false, error: "신고 사유를 선택해 주세요." };
    }
    const { error } = await client.from("review_reports").insert({
      review_id: reviewId,
      reporter_id: user.id,
      reason: reason as (typeof REASONS)[number],
      detail: detail?.slice(0, 500) ?? null,
    });
    if (error) {
      if (error.code === "23505") return { success: true, alreadyReported: true };
      return { success: false, error: "신고를 접수하지 못했어요. 다시 시도해 주세요." };
    }
    trackServer(request, user.id, "review_reported", { reason });
    return { success: true };
  }

  // 신고 취소 — RLS가 본인 + 대기(PENDING) 신고만 삭제 허용 (처리된 신고는 남김)
  if (intent === "cancel_report") {
    const reviewId = formData.get("reviewId") as string;
    const { data, error } = await client
      .from("review_reports")
      .delete()
      .eq("review_id", reviewId)
      .eq("reporter_id", user.id)
      .eq("status", "PENDING")
      .select("id");
    if (error) return { success: false, error: "신고를 취소하지 못했어요. 다시 시도해 주세요." };
    if (!data || data.length === 0) {
      return { success: false, error: "이미 운영자가 처리한 신고라 취소할 수 없어요." };
    }
    trackServer(request, user.id, "review_report_cancelled", {});
    return { success: true };
  }

  if (intent === "block" || intent === "unblock") {
    const blockedId = formData.get("userId") as string;
    if (!blockedId || blockedId === user.id) {
      return { success: false, error: "차단할 수 없는 사용자예요." };
    }
    const { error } =
      intent === "block"
        ? await client
            .from("user_blocks")
            .upsert({ blocker_id: user.id, blocked_id: blockedId }, { ignoreDuplicates: true })
        : await client.from("user_blocks").delete().eq("blocker_id", user.id).eq("blocked_id", blockedId);
    if (error) return { success: false, error: "처리하지 못했어요. 다시 시도해 주세요." };
    trackServer(request, user.id, intent === "block" ? "user_blocked" : "user_unblocked", {});
    return { success: true };
  }

  return { success: false, error: "잘못된 요청입니다." };
};
