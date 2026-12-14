import { CheckCircle2 } from "lucide-react";
import { redirect, useLoaderData, useNavigate } from "react-router";
import Content from "~/common/components/content";
import { Button } from "~/common/components/ui/button";
import PushPromptCard from "~/features/notifications/components/push-prompt-card";
import { makeSSRClient } from "~/supa-client";
import { getOrderGroupDetail } from "../queries";
import type { Route } from "./+types/order-complete-page";

/**
 * 주문 완료 (2026-12)
 *
 * 결제 성공 후 전용 화면 — 예전엔 주문/배송 목록으로 보내고 위에 5초 배너를 띄웠는데, 결제창(외부)에서 돌아온
 * 화면이라 뒤로가기가 끝난 결제창으로 가려다 막혀 갇혔다. 여기서 [홈으로]/[주문 상세 보기]로 나가며 둘 다
 * replace라 이 화면·결제창이 기록에 남지 않는다. 헤더 뒤로가기는 useGoBack → 상위 화면(홈).
 */
export const loader = async ({ request, params }: Route.LoaderArgs) => {
  const { client, headers } = makeSSRClient(request);
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return redirect("/auth/login", { headers });

  const { data: group } = await client
    .from("order_groups")
    .select("id, status")
    .eq("order_number", params.orderNumber)
    .eq("user_id", user.id)
    .maybeSingle();

  // 내 주문이 아니면 주문/배송으로, 결제 완료가 아닌 상태(나중에 취소·환불된 뒤 다시 열기 등)면 주문 상세로
  if (!group) return redirect("/orders", { headers });
  if (group.status !== "paid") return redirect(`/orders/${group.id}`, { headers });

  const [order, { data: payment }] = await Promise.all([
    getOrderGroupDetail(client, group.id, user.id),
    client
      .from("payments")
      .select("method, easy_pay_provider")
      .eq("order_group_id", group.id)
      .maybeSingle(),
  ]);

  return { order, payment };
};

const PAYMENT_METHOD_LABEL: Record<string, string> = {
  credit_card: "카드",
  easy_pay: "간편결제",
  bank_transfer: "계좌이체",
  mobile_payment: "휴대폰 결제",
  virtual_account: "가상계좌",
};

export default function OrderCompletePage() {
  const { order, payment } = useLoaderData<typeof loader>();
  const navigate = useNavigate();

  const items = order.orders.flatMap((o) => o.items);
  const firstItem = items[0];
  const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);
  const paymentLabel =
    payment?.easy_pay_provider ??
    payment?.method ??
    (order.paymentMethod ? PAYMENT_METHOD_LABEL[order.paymentMethod] : null) ??
    "-";

  return (
    <Content
      headerPorps={{ title: "주문 완료", useRight: false }}
      className="bg-gray-50"
      footer={
        <div className="flex w-full gap-2">
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => navigate(`/orders/${order.id}`, { replace: true })}
          >
            주문 상세 보기
          </Button>
          <Button
            variant="secondary"
            className="flex-1"
            onClick={() => navigate("/stores", { replace: true })}
          >
            홈으로
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-3 pb-4">
        <section className="flex flex-col items-center gap-2 bg-white px-5 pt-10 pb-8 text-center">
          <CheckCircle2 className="size-14 text-primary" strokeWidth={1.6} />
          <h1 className="text-xl font-extrabold text-gray-900">주문이 완료되었어요</h1>
          <p className="text-sm text-gray-500">판매자가 주문을 확인하면 상품을 준비해요.</p>
        </section>

        <PushPromptCard
          title="배송 소식을 알림으로 받아보세요"
          description="상품 발송, 배송 완료, 문의 답변을 바로 알려드려요."
          source="order"
        />

        <section className="flex flex-col gap-3 bg-white px-5 py-4">
          <h2 className="text-sm font-bold text-gray-900">주문 정보</h2>
          {firstItem && (
            <div className="flex items-center gap-3">
              {firstItem.mainImage ? (
                <img
                  src={firstItem.mainImage}
                  alt={firstItem.productName}
                  className="size-14 shrink-0 rounded-md object-cover"
                />
              ) : (
                <div className="size-14 shrink-0 rounded-md bg-gray-200" />
              )}
              <div className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-medium">{firstItem.productName}</span>
                <span className="text-xs text-gray-500">
                  {items.length > 1 ? `외 ${items.length - 1}개 상품 · ` : ""}총 {totalQuantity}개
                </span>
              </div>
            </div>
          )}
          <dl className="flex flex-col gap-2 border-t border-gray-100 pt-3 text-sm">
            <Row label="주문번호" value={order.orderNumber} />
            <Row label="결제 금액" value={`${order.totalAmount.toLocaleString()}원`} strong />
            <Row label="결제 수단" value={paymentLabel} />
          </dl>
        </section>

        <section className="flex flex-col gap-2 bg-white px-5 py-4">
          <h2 className="text-sm font-bold text-gray-900">배송지</h2>
          <p className="text-sm text-gray-900">
            {order.recipientName} · {order.recipientPhone}
          </p>
          <p className="text-sm text-gray-600 break-keep">
            {order.address} {order.addressDetail}
          </p>
        </section>
      </div>
    </Content>
  );
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-gray-500">{label}</dt>
      <dd className={strong ? "font-bold text-gray-900 tabular-nums" : "text-gray-900 tabular-nums"}>{value}</dd>
    </div>
  );
}
