import { DateTime } from "luxon";
import { useEffect, useState } from "react";
import { Link, redirect, useFetcher, useLoaderData } from "react-router";
import Content from "~/common/components/content";
import ImageViewer from "~/common/components/image-viewer";
import StarRating from "~/common/components/star-rating";
import { Button } from "~/common/components/ui/button";
import { useAlert } from "~/hooks/useAlert";
import ReviewWriteButton from "../components/review-write-button";
import { makeSSRClient } from "~/supa-client";
import { getUserReviews } from "../queries";
import type { Route } from "./+types/my-reviews-page";

export const loader = async ({ request }: Route.LoaderArgs) => {
  const { client, headers } = makeSSRClient(request);
  const {
    data: { user },
  } = await client.auth.getUser();

  if (!user) {
    return redirect("/auth/login", { headers });
  }

  const url = new URL(request.url);
  const reviewId = url.searchParams.get("reviewId");

  const allReviews = await getUserReviews(client, user.id);
  const reviews = reviewId
    ? allReviews.filter((review) => review.id === reviewId)
    : allReviews;

  return { reviews, isFiltered: !!reviewId };
};

export default function MyReviewsPage() {
  const { reviews, isFiltered } = useLoaderData<typeof loader>();
  // 확대 보기 중인 리뷰 사진 (어느 리뷰의 몇 번째 사진인지)
  const [viewer, setViewer] = useState<{ images: string[]; index: number } | null>(null);

  return (
    <Content
      headerPorps={{ title: isFiltered ? "리뷰 보기" : "내가 쓴 리뷰", useRight: false }}
    >
      {reviews.length === 0 ? (
        <div className="flex w-full py-20 justify-center items-center">
          <span className="text-muted">아직 작성한 리뷰가 없어요</span>
        </div>
      ) : (
        <div className="flex flex-col w-full">
          {reviews.map((review) => (
            <div
              key={review.id}
              className="flex flex-col gap-2 px-4 py-4 border-b border-muted/20"
            >
              {/* 상품 정보 줄만 상품 상세로 이동 (별점·내용·사진은 이동하지 않음) */}
              <Link
                to={`/products/${review.product.productCode}`}
                prefetch="intent"
                className="flex items-center gap-3"
              >
                {review.product.mainImage ? (
                  <img
                    src={review.product.mainImage}
                    alt={review.product.name}
                    className="size-12 shrink-0 rounded-md object-cover"
                  />
                ) : (
                  <div className="size-12 shrink-0 rounded-md bg-gray-200" />
                )}
                <div className="flex-1 min-w-0 flex flex-col">
                  <span className="truncate text-sm font-medium">
                    {review.product.name}
                  </span>
                  {review.product.options && (
                    <span className="text-xs text-muted/50 truncate">
                      {Object.values(review.product.options).join(" / ")}
                    </span>
                  )}
                  <span className="text-sm font-semibold text-gray-900">
                    {review.product.salePrice.toLocaleString()}원
                  </span>
                </div>
              </Link>
              <div className="flex items-center justify-between">
                <StarRating score={review.rating} />
                <span className="text-xs text-muted/50 whitespace-nowrap">
                  {DateTime.fromISO(review.createdAt).toFormat("yy.MM.dd")}
                  {review.editedAt && " · 수정됨"}
                </span>
              </div>
              {review.isHidden && (
                <span className="self-start rounded-md bg-red-50 px-2 py-1 text-[11px] text-red-600">
                  운영 정책에 따라 다른 회원에게 보이지 않는 리뷰예요
                </span>
              )}
              <p className="text-sm leading-[150%] line-clamp-3 whitespace-pre-line">
                {review.content}
              </p>
              {review.imageUrls.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto">
                  {review.imageUrls.map((url, index) => (
                    <button
                      key={url}
                      type="button"
                      onClick={() => setViewer({ images: review.imageUrls, index })}
                      className="shrink-0 rounded-md focus-visible:outline-2 focus-visible:outline-primary"
                      aria-label={`리뷰 사진 ${index + 1} 크게 보기`}
                    >
                      <img
                        src={url}
                        alt="리뷰 사진"
                        className="size-16 rounded-md object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
              {review.sellerReply && (
                <div className="flex flex-col gap-1 px-2.5 py-2 ml-4 rounded-md bg-muted/10">
                  <span className="text-xs font-bold text-primary">판매자 답변</span>
                  <span className="text-xs leading-[150%] whitespace-pre-line">
                    {review.sellerReply}
                  </span>
                </div>
              )}
              <div className="flex justify-end gap-1.5">
                <ReviewWriteButton
                  productId={review.product.id}
                  deliveryItemId={review.deliveryItemId}
                  productName={review.product.name}
                  mainImage={review.product.mainImage}
                  options={review.product.options}
                  salePrice={review.product.salePrice}
                  review={{
                    id: review.id,
                    rating: review.rating,
                    content: review.content,
                    imageUrls: review.imageUrls,
                  }}
                />
                <ReviewDeleteButton reviewId={review.id} />
              </div>
            </div>
          ))}
        </div>
      )}
      <ImageViewer
        images={viewer?.images ?? []}
        openIndex={viewer?.index ?? null}
        onClose={() => setViewer(null)}
        alt="리뷰 사진"
      />
    </Content>
  );
}

/** 리뷰 삭제 — 확인 후 삭제, 성공하면 목록이 자동으로 다시 불러와진다(fetcher 제출 후 재검증) */
function ReviewDeleteButton({ reviewId }: { reviewId: string }) {
  const fetcher = useFetcher<{ success: boolean; error?: string }>();
  const { alert } = useAlert();
  const isDeleting = fetcher.state !== "idle";

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.success === false) {
      alert({
        title: "리뷰 삭제 실패",
        message: fetcher.data.error ?? "리뷰 삭제에 실패했어요.",
        primaryButton: { label: "확인" },
      });
    }
  }, [fetcher.state, fetcher.data]);

  const handleDelete = () => {
    alert({
      title: "리뷰를 삭제할까요?",
      message: "첨부한 사진도 함께 삭제되고, 되돌릴 수 없어요.",
      primaryButton: {
        label: "삭제",
        onClick: () =>
          fetcher.submit(
            { intent: "delete", reviewId },
            { method: "post", action: "/myPage/reviews/action" }
          ),
      },
      secondaryButton: { label: "취소" },
    });
  };

  return (
    <Button
      variant="outline"
      size="sm"
      className="text-xs"
      disabled={isDeleting}
      onClick={handleDelete}
    >
      {isDeleting ? "삭제 중..." : "삭제"}
    </Button>
  );
}
