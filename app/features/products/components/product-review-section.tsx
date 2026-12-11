import { forwardRef, useState } from "react";
import { Link } from "react-router";
import { DateTime } from "luxon";
import ProductReviewCard from "./product-review-card";
import type { ProductReview } from "~/features/reviews/queries";

interface ProductReviewSectionProps {
  reviews: ProductReview[];
  /** 내가 차단한 회원이라 서버에서 뺀 리뷰 수 — 목록 아래 안내용 */
  blockedCount?: number;
  /** 로그인 상태면 남의 리뷰에 신고·차단 메뉴 */
  canModerate?: boolean;
}

const ProductReviewSection = forwardRef<HTMLDivElement, ProductReviewSectionProps>(
  ({ reviews: allReviews, blockedCount = 0, canModerate = false }, ref) => {
    // 방금 차단한 회원 — 서버 재검증 전에도 바로 숨긴다 (실패하면 되돌림)
    const [blockedNow, setBlockedNow] = useState<string[]>([]);
    const reviews = allReviews.filter(
      (review) => !review.authorId || !blockedNow.includes(review.authorId)
    );
    const handleBlock = (authorId: string) => setBlockedNow((prev) => [...prev, authorId]);
    const handleBlockFailed = (authorId: string) =>
      setBlockedNow((prev) => prev.filter((id) => id !== authorId));
    // 안 보이는 차단 리뷰 = 서버에서 뺀 것 + 방금 화면에서 숨긴 것 (다시 불러오면 앞쪽으로 옮겨가 중복 없음)
    const hiddenByBlock = blockedCount + (allReviews.length - reviews.length);
    const totalCount = reviews.length + hiddenByBlock;

    return (
      <div ref={ref} className="flex w-full px-5 py-5 flex-col items-start gap-2.5">
        <div className="flex py-1 items-center gap-2 self-stretch">
          <div className="flex items-center gap-1 flex-gsb">
            <span className="text-[15px] font-extrabold text-gray-900">
              리뷰
            </span>
            <span className="text-[15px] text-gray-400">
              ({totalCount.toLocaleString()})
            </span>
          </div>
        </div>

        {reviews.length === 0 && hiddenByBlock === 0 ? (
          <div className="flex w-full py-10 justify-center items-center">
            <span className="text-sm text-muted">아직 등록된 리뷰가 없어요</span>
          </div>
        ) : (
          reviews.map((review) => (
            <ProductReviewCard
              key={review.id}
              authorName={review.nickname}
              rating={review.rating}
              date={DateTime.fromISO(review.createdAt).toFormat("yy.MM.dd")}
              content={review.content}
              imageUrls={review.imageUrls}
              sellerReply={review.sellerReply}
              edited={!!review.editedAt}
              reviewId={review.id}
              authorId={review.authorId}
              isMine={review.isMine}
              isHidden={review.isHidden}
              canModerate={canModerate}
              isReportedByMe={review.isReportedByMe}
              onBlock={handleBlock}
              onBlockFailed={handleBlockFailed}
            />
          ))
        )}

        {/* 평점·리뷰 수는 모두에게 같게(차단 미반영) — 목록에서 빠진 이유를 알려준다 */}
        {hiddenByBlock > 0 && (
          <Link
            to="/myPage/blocks"
            className="self-stretch rounded-md bg-muted/10 px-3 py-2.5 text-xs text-muted"
          >
            차단한 사용자의 리뷰 {hiddenByBlock.toLocaleString()}개는 표시되지 않아요
            <span className="ml-1 underline">차단 관리</span>
          </Link>
        )}
      </div>
    );
  }
);

ProductReviewSection.displayName = "ProductReviewSection";

export default ProductReviewSection;
