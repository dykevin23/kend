import { useEffect } from "react";
import { Link, useFetcher } from "react-router";
import { DateTime } from "luxon";
import type { UserOrderGroup, UserOrder } from "../queries";
import type { ReviewedDeliveryItem } from "~/features/reviews/queries";
import OrderItemCard from "./order-item-card";
import {
  ConfirmPurchaseButton,
  BulkConfirmPurchaseButton,
} from "./confirm-purchase-button";
import ReviewWriteButton from "~/features/reviews/components/review-write-button";
import { Button } from "~/common/components/ui/button";
import { useAlert } from "~/hooks/useAlert";
import {
  BUYER_CANCELLABLE_GROUP_STATUSES,
  BUYER_CANCELLABLE_ORDER_STATUSES,
  getItemStatusLabel,
  getConfirmPurchaseGroup,
} from "../utils";

/** 이미 결론이 난 상태 — 구매자가 (재)취소할 수 없다 (배송 시작됐거나, 이미 취소됨) */

interface OrderGroupCardProps {
  orderGroup: UserOrderGroup;
  reviewedDeliveryItems: ReviewedDeliveryItem[];
}

/**
 * 개별 주문 블록 (판매자별)
 * - 상태 + 아이템들 + 액션 버튼
 */
function OrderBlock({
  order,
  orderGroupId,
  reviewedDeliveryItems,
}: {
  order: UserOrder;
  orderGroupId: string;
  reviewedDeliveryItems: ReviewedDeliveryItem[];
}) {
  // 구매확정된(normal + purchaseConfirmedAt) 건만 리뷰 버튼 대상 — 정책: 구매확정
  // 건(delivery_item)당 1개라 같은 상품도 구매확정 건이 다르면 각각 작성 가능.
  // 대상이 1개면 그 화면으로 바로 연결(단축), 여러 개면 상품별로 정확한 주문상세로 보낸다.
  const confirmedItems = order.items.filter(
    (item) => item.deliveryItemStatus === "normal" && !!item.purchaseConfirmedAt
  );
  const reviewableItems = confirmedItems.filter(
    (item) =>
      !reviewedDeliveryItems.some((r) => r.deliveryItemId === item.deliveryItemId)
  );
  const reviewedItems = confirmedItems
    .map((item) => ({
      item,
      review: reviewedDeliveryItems.find(
        (r) => r.deliveryItemId === item.deliveryItemId
      ),
    }))
    .filter((x) => x.review);

  const singleReviewableItem =
    order.status === "delivered" && reviewableItems.length === 1
      ? reviewableItems[0]
      : null;

  const reviewButton =
    order.status !== "delivered"
      ? null
      : (() => {
          if (reviewableItems.length > 1) {
            return {
              label: `리뷰 작성 (${reviewableItems.length})`,
              to: `/orders/${orderGroupId}`,
              replace: false,
            };
          }
          if (reviewedItems.length === 1) {
            return {
              label: "리뷰 보기",
              to: `/myPage/reviews?reviewId=${reviewedItems[0].review!.reviewId}`,
              replace: false,
            };
          }
          if (reviewedItems.length > 1) {
            return {
              label: `리뷰 보기 (${reviewedItems.length})`,
              to: `/orders/${orderGroupId}`,
              replace: false,
            };
          }
          return null;
        })();

  const { useBulkConfirm, unconfirmedNormalItemIds } = getConfirmPurchaseGroup(
    order.items,
    order.status
  );

  return (
    <div>
      {/* 상품 목록 — 상품마다 상태가 다를 수 있어(P2.5-3) 상품별로 배지를 보여준다 */}
      <div className="px-4">
        {order.items.map((item) => {
          const status = getItemStatusLabel(order.status, item);
          return (
            <div key={item.id}>
              <div className="pt-4 pb-2">
                <span className={`text-sm font-bold ${status.color}`}>
                  {status.label}
                </span>
              </div>
              <OrderItemCard item={item} sellerName={order.sellerName} />
            </div>
          );
        })}
      </div>

      {/* 액션 버튼 — 주문상세(타임라인+구매확정) 화면으로 이동 */}
      <div className="flex items-center gap-2 px-4 py-3">
        <Button variant="outline" size="sm" className="flex-1 text-xs" asChild>
          <Link to={`/orders/${orderGroupId}`}>배송·주문 관리</Link>
        </Button>
        {singleReviewableItem ? (
          <ReviewWriteButton
            productId={singleReviewableItem.productId!}
            deliveryItemId={singleReviewableItem.deliveryItemId!}
            productName={singleReviewableItem.productName}
            mainImage={singleReviewableItem.mainImage}
            options={singleReviewableItem.options}
            salePrice={singleReviewableItem.salePrice}
            className="flex-1"
          />
        ) : reviewButton ? (
          <Button variant="outline" size="sm" className="flex-1 text-xs" asChild>
            <Link to={reviewButton.to} replace={reviewButton.replace}>
              {reviewButton.label}
            </Link>
          </Button>
        ) : (
          <Button variant="outline" size="sm" className="flex-1 text-xs" asChild>
            <Link to={`/orders/${orderGroupId}`}>배송 조회</Link>
          </Button>
        )}
      </div>

      {useBulkConfirm ? (
        <div className="px-4 pb-3">
          <BulkConfirmPurchaseButton deliveryItemIds={unconfirmedNormalItemIds} />
        </div>
      ) : (
        unconfirmedNormalItemIds.length > 0 && (
          <div className="flex flex-col gap-2 px-4 pb-3">
            {unconfirmedNormalItemIds.map((id) => (
              <ConfirmPurchaseButton key={id} deliveryItemId={id} className="w-full" />
            ))}
          </div>
        )
      )}
    </div>
  );
}

/**
 * 주문 그룹 카드
 * - order_group 단위로 하나의 카드
 * - 하위 orders(판매자별)는 붙여서 표시
 */
export default function OrderGroupCard({
  orderGroup,
  reviewedDeliveryItems,
}: OrderGroupCardProps) {
  const fetcher = useFetcher();
  const { alert, confirm } = useAlert();
  const orderDate = DateTime.fromISO(orderGroup.createdAt).toFormat(
    "yyyy. M. d"
  );

  const isCancelling = fetcher.state !== "idle";

  // 남은(취소 안 된) 판매자 주문이 모두 발송 전이면 목록에서 한 번에 취소 (서버에서도 동일하게 재검증한다, #33)
  // 판매자가 먼저 일부를 취소해 부분 환불된 묶음도 남은 주문은 취소 가능. 일부가 발송됐으면 주문 상세에서 판매자별로
  const activeOrders = orderGroup.orders.filter((order) => order.status !== "cancelled");
  const hasCancelledOrder = activeOrders.length < orderGroup.orders.length;
  const canCancel =
    BUYER_CANCELLABLE_GROUP_STATUSES.includes(orderGroup.status) &&
    activeOrders.length > 0 &&
    activeOrders.every((order) => BUYER_CANCELLABLE_ORDER_STATUSES.includes(order.status));

  // 취소 실패 시 사유 안내
  useEffect(() => {
    if (fetcher.data && fetcher.data.success === false) {
      alert({
        title: "주문 취소 실패",
        message: fetcher.data.error ?? "주문을 취소하지 못했어요.",
        primaryButton: { label: "확인" },
      });
    }
  }, [fetcher.data]);

  const handleCancelOrder = () => {
    confirm({
      title: "주문 취소",
      message: hasCancelledOrder
        ? "남은 주문을 모두 취소하고 남은 결제 금액을 환불합니다. 계속하시겠어요?"
        : "이 주문 전체를 취소하고 결제 금액을 환불합니다. 계속하시겠어요?",
      primaryButton: {
        label: "주문 취소",
        onClick: () => {
          const formData = new FormData();
          formData.append("intent", "cancel");
          formData.append("orderGroupId", orderGroup.id);
          fetcher.submit(formData, {
            method: "POST",
            action: "/orders/action",
          });
        },
      },
      secondaryButton: {
        label: "취소",
        onClick: () => {},
      },
    });
  };

  return (
    <div className="bg-white">
      {/* 헤더: 날짜 */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
        <span className="text-base font-bold text-gray-900">{orderDate}</span>
      </div>

      {/* 주문별 블록 (판매자별) - 붙여서 표시 */}
      {orderGroup.orders.map((order) => (
        <OrderBlock
          key={order.id}
          order={order}
          orderGroupId={orderGroup.id}
          reviewedDeliveryItems={reviewedDeliveryItems}
        />
      ))}

      {/* 주문 취소 — 남은 판매자 주문 전부 (#33) */}
      {canCancel && (
        <div className="px-4 pb-4">
          <Button
            variant="outline"
            size="sm"
            className="w-full text-xs"
            onClick={handleCancelOrder}
            disabled={isCancelling}
          >
            {isCancelling ? "취소 처리 중..." : "주문 취소"}
          </Button>
        </div>
      )}
    </div>
  );
}
