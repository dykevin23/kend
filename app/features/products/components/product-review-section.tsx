import { forwardRef } from "react";
import { DateTime } from "luxon";
import ProductReviewCard from "./product-review-card";
import type { ProductReview } from "~/features/reviews/queries";

interface ProductReviewSectionProps {
  reviews: ProductReview[];
  /** 로그인 상태면 남의 리뷰에 신고·차단 메뉴 */
  canModerate?: boolean;
}

const ProductReviewSection = forwardRef<HTMLDivElement, ProductReviewSectionProps>(
  ({ reviews, canModerate = false }, ref) => {
    return (
      <div ref={ref} className="flex w-full px-5 py-5 flex-col items-start gap-2.5">
        <div className="flex py-1 items-center gap-2 self-stretch">
          <div className="flex items-center gap-1 flex-gsb">
            <span className="text-[15px] font-extrabold text-gray-900">
              리뷰
            </span>
            <span className="text-[15px] text-gray-400">
              ({reviews.length.toLocaleString()})
            </span>
          </div>
        </div>

        {reviews.length === 0 ? (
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
            />
          ))
        )}
      </div>
    );
  }
);

ProductReviewSection.displayName = "ProductReviewSection";

export default ProductReviewSection;
