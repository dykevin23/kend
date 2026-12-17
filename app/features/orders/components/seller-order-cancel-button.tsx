import { useEffect } from "react";
import { useFetcher } from "react-router";
import { Button } from "~/common/components/ui/button";
import { useAlert } from "~/hooks/useAlert";

/**
 * 판매자 주문 단위 구매자 취소 (주문 상세, 2026-12 #33)
 * 한 결제에 여러 판매자 상품이 묶여 있어도 발송 전인 판매자 주문은 따로 취소·환불할 수 있다
 * (판매자 한 명이 먼저 취소해 부분 환불된 주문, 한 판매자만 발송된 주문 포함). 서버가 상태를 다시 확인한다.
 */
export default function SellerOrderCancelButton({
  orderGroupId,
  orderId,
  sellerName,
  amount,
  isOnlyRemaining,
}: {
  orderGroupId: string;
  orderId: string;
  sellerName: string;
  amount: number;
  /** 남은 주문이 이것 하나뿐 — "주문 취소"로 표시 */
  isOnlyRemaining: boolean;
}) {
  const fetcher = useFetcher<{ success: boolean; error?: string }>();
  const { alert, confirm } = useAlert();
  const isCancelling = fetcher.state !== "idle";

  useEffect(() => {
    if (fetcher.state !== "idle" || !fetcher.data) return;
    if (fetcher.data.success) {
      alert({
        title: "주문을 취소했어요",
        message: `${amount.toLocaleString()}원이 환불돼요. 카드사에 따라 3~5영업일 걸릴 수 있어요.`,
        primaryButton: { label: "확인" },
      });
    } else {
      alert({
        title: "주문 취소 실패",
        message: fetcher.data.error ?? "주문을 취소하지 못했어요.",
        primaryButton: { label: "확인" },
      });
    }
  }, [fetcher.state, fetcher.data]);

  const handleClick = () => {
    confirm({
      title: isOnlyRemaining ? "주문 취소" : `${sellerName} 주문 취소`,
      message: `${sellerName} 상품을 취소하고 ${amount.toLocaleString()}원을 환불합니다.${
        isOnlyRemaining ? "" : "\n다른 판매자 상품은 그대로 진행돼요."
      } 계속하시겠어요?`,
      primaryButton: {
        label: "주문 취소",
        onClick: () => {
          const formData = new FormData();
          formData.append("intent", "cancel");
          formData.append("orderGroupId", orderGroupId);
          formData.append("orderId", orderId);
          fetcher.submit(formData, { method: "POST", action: "/orders/action" });
        },
      },
      secondaryButton: { label: "닫기", onClick: () => {} },
    });
  };

  return (
    <Button variant="outline" size="sm" className="w-full text-xs" onClick={handleClick} disabled={isCancelling}>
      {isCancelling ? "취소 처리 중..." : isOnlyRemaining ? "주문 취소" : "이 판매자 주문 취소"}
    </Button>
  );
}
