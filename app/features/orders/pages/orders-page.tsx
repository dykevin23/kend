import { useState, useEffect } from "react";
import { useLoaderData, useSearchParams } from "react-router";
import PushPromptCard from "~/features/notifications/components/push-prompt-card";
import { Search, CheckCircle } from "lucide-react";
import Content from "~/common/components/content";
import { Input } from "~/common/components/ui/input";
import { makeSSRClient } from "~/supa-client";
import { getUserOrderGroups, type OrderTabFilter } from "../queries";
import { getReviewedDeliveryItems } from "~/features/reviews/queries";
import OrderGroupCard from "../components/order-group-card";
import OrderStatusCard from "../components/order-status-card";
import type { Route } from "./+types/orders-page";
import { cn } from "~/lib/utils";

const ORDER_TABS: { value: OrderTabFilter; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "order_received", label: "주문접수" },
  { value: "in_delivery", label: "배송중" },
  { value: "delivered", label: "배송완료" },
  { value: "cancelled", label: "취소/환불" },
];

export const loader = async ({ request }: Route.LoaderArgs) => {
  const { client } = makeSSRClient(request);
  const {
    data: { user },
  } = await client.auth.getUser();

  if (!user) {
    return {
      result: { kind: "grouped" as const, orderGroups: [] },
      reviewedDeliveryItems: [],
    };
  }

  const url = new URL(request.url);
  const filter = (url.searchParams.get("filter") as OrderTabFilter) || "all";

  const [result, reviewedDeliveryItems] = await Promise.all([
    getUserOrderGroups(client, user.id, filter),
    getReviewedDeliveryItems(client, user.id),
  ]);

  return { result, reviewedDeliveryItems };
};

export default function OrdersPage() {
  const { result, reviewedDeliveryItems } = useLoaderData<typeof loader>();
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchKeyword, setSearchKeyword] = useState("");
  const [paymentSuccess, setPaymentSuccess] = useState<{
    orderNumber: string;
    amount: number;
  } | null>(null);
  // 결제 직후 진입이면 알림 권한 안내 카드 (배너와 달리 자동으로 숨기지 않음)
  const [justPaid, setJustPaid] = useState(false);

  // 결제 성공 후 redirect로 넘어온 경우 메시지 표시
  useEffect(() => {
    if (searchParams.get("payment_success") === "true") {
      const orderNumber = searchParams.get("orderNumber") ?? "";
      const amount = Number(searchParams.get("amount") ?? 0);
      setPaymentSuccess({ orderNumber, amount });
      setJustPaid(true);

      // URL에서 결제 관련 파라미터 제거
      const newParams = new URLSearchParams(searchParams);
      newParams.delete("payment_success");
      newParams.delete("orderNumber");
      newParams.delete("amount");
      setSearchParams(newParams, { replace: true });

      // 5초 후 메시지 자동 숨김
      const timer = setTimeout(() => setPaymentSuccess(null), 5000);
      return () => clearTimeout(timer);
    }
  }, []);

  const currentFilter = (searchParams.get("filter") as OrderTabFilter) || "all";

  const handleTabChange = (filter: OrderTabFilter) => {
    setSearchParams({ filter }, { replace: true });
  };

  // 검색어로 필터링 (상품명 기준)
  const keyword = searchKeyword.toLowerCase();
  const matchesKeyword = (productName: string) =>
    !keyword || productName.toLowerCase().includes(keyword);

  const filteredGroups =
    result.kind === "grouped"
      ? result.orderGroups.filter((group) =>
          group.orders.some((order) =>
            order.items.some((item) => matchesKeyword(item.productName))
          )
        )
      : [];

  const filteredCards =
    result.kind === "cards"
      ? result.cards.filter((card) =>
          card.items.some((item) => matchesKeyword(item.productName))
        )
      : [];

  return (
    <Content pullToRefresh headerPorps={{ title: "주문/배송", useRight: false }}>
      <div className="flex flex-col w-full bg-gray-50 min-h-full">
        {/* 결제 성공 배너 */}
        {paymentSuccess && (
          <div className="flex items-center gap-3 px-4 py-3 bg-green-50 border-b border-green-200">
            <CheckCircle className="size-5 text-green-600 shrink-0" />
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-bold text-green-800">
                결제가 완료되었습니다
              </span>
              <span className="text-xs text-green-700">
                주문번호: {paymentSuccess.orderNumber} · {paymentSuccess.amount.toLocaleString()}원
              </span>
            </div>
            <button
              className="ml-auto text-green-600 text-xs"
              onClick={() => setPaymentSuccess(null)}
            >
              닫기
            </button>
          </div>
        )}

        {justPaid && (
          <PushPromptCard
            title="배송 소식을 알림으로 받아보세요"
            description="상품 발송, 배송 완료, 문의 답변을 바로 알려드려요."
            source="order"
          />
        )}

        {/* 검색 영역 */}
        <div className="px-4 py-3 bg-white">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              type="text"
              placeholder="주문한 상품을 검색해보세요"
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              className="pl-9 bg-gray-100 border-0"
            />
          </div>
        </div>

        {/* 탭 영역 */}
        <div className="flex items-center bg-white border-b border-gray-200 overflow-x-auto">
          {ORDER_TABS.map((tab) => (
            <button
              key={tab.value}
              onClick={() => handleTabChange(tab.value)}
              className={cn(
                "flex-1 min-w-fit px-4 py-3 text-sm font-medium whitespace-nowrap",
                "border-b-2 transition-colors",
                currentFilter === tab.value
                  ? "border-primary text-primary"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* 주문 목록 - 카드 간 회색 영역으로 구분 */}
        <div className="flex flex-col">
          {result.kind === "grouped" ? (
            filteredGroups.length > 0 ? (
              filteredGroups.map((orderGroup, index) => (
                <div key={orderGroup.id}>
                  {index > 0 && <div className="h-3 bg-gray-100" />}
                  <OrderGroupCard
                    orderGroup={orderGroup}
                    reviewedDeliveryItems={reviewedDeliveryItems}
                  />
                </div>
              ))
            ) : (
              <div className="flex flex-col items-center justify-center py-20 text-gray-500 bg-white">
                <span className="text-sm">주문 내역이 없습니다.</span>
              </div>
            )
          ) : filteredCards.length > 0 ? (
            filteredCards.map((card, index) => (
              <div key={`${card.order.id}-${card.items[0]?.id}`}>
                {index > 0 && <div className="h-3 bg-gray-100" />}
                <OrderStatusCard card={card} reviewedDeliveryItems={reviewedDeliveryItems} />
              </div>
            ))
          ) : (
            <div className="flex flex-col items-center justify-center py-20 text-gray-500 bg-white">
              <span className="text-sm">주문 내역이 없습니다.</span>
            </div>
          )}
        </div>
      </div>
    </Content>
  );
}
