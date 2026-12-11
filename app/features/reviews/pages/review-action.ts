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

  return { success: false, error: "잘못된 요청입니다." };
};
