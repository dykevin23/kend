import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "~/supa-client";
import type { Json } from "database.types";
import { cancelPayment } from "~/features/payments/mutations.server";

type Client = SupabaseClient<Database>;

/** 배송이 시작된 이후 상태 — 구매자가 직접 취소할 수 없다 */
const SHIPPED_ORDER_STATUSES = ["shipped", "delivered"];

/**
 * 결제 실패(취소/실패/금액불일치/confirm실패) 시 order_group을 failed로 정리한다.
 *
 * ⚠️ order_groups.status만 바꾸고 끝내면 안 된다 — 재고 복원은 `handle_order_cancelled`
 * 트리거가 **orders.status가 cancelled로 바뀌는 순간**에만 동작한다. order_groups를
 * failed로 바꾸는 것과 orders를 cancelled로 바꾸는 것은 별개 동작이라, 하위 orders를
 * 같이 cancelled로 전이시키지 않으면 재고가 영구히 깎인 채로 남는다
 * (2026-09-11, kend-seller 재고 불일치 리포트로 발견 — payment-fail-page.tsx의
 * 원래 구현이 order_groups만 갱신하고 있었음).
 *
 * `expire_pending_orders` cron도 이 패턴을 따른다: order_groups.failed 처리와
 * orders.cancelled 처리를 항상 같이 한다. 이 함수가 거기 쓰인 것과 동일한 패턴을
 * loader(payment-fail-page, payment-success-page)에서도 쓰도록 통일한 것.
 */
export const failOrderGroup = async (client: Client, orderGroupId: string) => {
  await client
    .from("order_groups")
    .update({ status: "failed" })
    .eq("id", orderGroupId);

  // handle_order_cancelled 트리거가 재고를 복원한다. order_groups는 이미 failed로
  // 바뀐 뒤라 트리거의 "그룹 승격"(status='paid'일 때만 동작)은 안 걸려 failed로 유지된다.
  await client
    .from("orders")
    .update({ status: "cancelled" })
    .eq("order_group_id", orderGroupId)
    .neq("status", "cancelled");
};

interface CancelOrderGroupParams {
  userId: string;
  orderGroupId: string;
  cancelReason: string;
}

/**
 * 취소 확정을 DB에 반영한다 (order_groups / orders / delivery_items / payments).
 *
 * ⚠️ 현재는 순차 update라 원자성이 없다. 중간 실패 시 "환불은 됐는데 상태는 paid"인
 *    불일치가 남을 수 있고, 이는 결제-주문 무결성 체크(P4-3)로 잡는 것을 전제한다.
 *    추후 Postgres RPC(트랜잭션) 호출 한 번으로 교체할 예정이며,
 *    그때 이 함수 내부만 바꾸면 된다 (호출부 변경 불필요).
 */
const applyCancellationToDb = async (
  client: Client,
  {
    orderGroupId,
    orderIds,
    paymentKey,
    paymentData,
  }: {
    orderGroupId: string;
    orderIds: string[];
    paymentKey: string;
    paymentData?: Record<string, unknown>;
  }
) => {
  // 배송 전 구매자 취소는 cancelled. (반품 환불용 refunded 와 구분해서 기록)
  await client
    .from("order_groups")
    .update({ status: "cancelled" })
    .eq("id", orderGroupId);

  if (orderIds.length > 0) {
    await client
      .from("orders")
      .update({ status: "cancelled" })
      .in("id", orderIds);

    // delivery_items 는 부분취소/교환의 기준 단위 → 함께 취소 처리
    const { data: deliveries } = await client
      .from("deliveries")
      .select("id")
      .in("order_id", orderIds);

    const deliveryIds = (deliveries ?? []).map((delivery) => delivery.id);
    if (deliveryIds.length > 0) {
      await client
        .from("delivery_items")
        .update({ status: "cancelled" })
        .in("delivery_id", deliveryIds);
    }
  }

  // 취소 응답으로 결제 상세 갱신 (status: DONE → CANCELED)
  await client
    .from("payments")
    .update({
      status: (paymentData?.status as string) ?? "CANCELED",
      raw_response: (paymentData ?? null) as Json,
    })
    .eq("payment_key", paymentKey);
};

/**
 * 주문 그룹 전체 취소 (전액 환불)
 *
 * 결제가 order_group 단위(paymentKey 1개)이므로 취소도 그룹 전체를 대상으로 한다.
 * 즉 한 번의 결제로 산 모든 판매자/상품이 함께 취소된다.
 * 부분 취소(상품·판매자 단위)는 배송(delivery_items) 도입 이후 별도 구현.
 *
 * 1. 소유·상태 검증 → 2. TossPayments 취소 → 3. DB 반영
 */
export const cancelOrderGroup = async (
  client: Client,
  { userId, orderGroupId, cancelReason }: CancelOrderGroupParams
) => {
  // 1. 본인 주문만 조회
  const { data: orderGroup, error: queryError } = await client
    .from("order_groups")
    .select("id, order_number, status, payment_key, orders (id, status)")
    .eq("id", orderGroupId)
    .eq("user_id", userId)
    .single();

  if (queryError || !orderGroup) {
    throw new Error("주문을 찾을 수 없습니다.");
  }

  // 2. 취소 가능 상태 검증 (이미 취소된 주문의 재취소도 여기서 막힌다)
  if (orderGroup.status !== "paid") {
    throw new Error("결제 완료된 주문만 취소할 수 있습니다.");
  }
  if (
    orderGroup.orders.some((order) =>
      SHIPPED_ORDER_STATUSES.includes(order.status)
    )
  ) {
    throw new Error("배송이 시작된 주문은 취소할 수 없습니다.");
  }
  if (!orderGroup.payment_key) {
    throw new Error("결제 정보를 찾을 수 없어 취소할 수 없습니다.");
  }

  // 3. TossPayments 전액 취소. 멱등키로 재시도 시 이중 환불을 방지한다.
  const result = await cancelPayment({
    paymentKey: orderGroup.payment_key,
    cancelReason,
    idempotencyKey: `cancel-${orderGroup.id}`,
  });

  if (!result.success) {
    throw new Error(result.error ?? "결제 취소에 실패했습니다.");
  }

  // 4. 환불 성공 이후에만 DB 상태 전환
  await applyCancellationToDb(client, {
    orderGroupId: orderGroup.id,
    orderIds: orderGroup.orders.map((order) => order.id),
    paymentKey: orderGroup.payment_key,
    paymentData: result.data,
  });

  return {
    orderGroupId: orderGroup.id,
    orderNumber: orderGroup.order_number,
  };
};

/**
 * 승인된 반품 건 환불 처리 (P2.5-3)
 *
 * kend-seller는 TOSS_SECRET_KEY가 없어 반품 회수를 확인하면 `delivery_items.status`를
 * 'returned'로 바꾸는 것까지만 한다. 이 함수가 인증된 크론 라우트에서 주기 호출되어
 * status='returned' AND refunded_at IS NULL인 건을 찾아 Toss 부분환불 + 재고복원 +
 * order_group 상태 집계까지 마무리한다.
 *
 * 호출 시점 (2026-12 변경 — 10분 폴링이 Vercel CPU를 소진해 계정 정지된 뒤):
 * - 즉시: delivery_items가 'returned'로 바뀌는 순간 DB 트리거가 호출 (app/sql/triggers/on_delivery_item_returned.sql)
 * - 보조: 하루 1회 크론 — 트리거 호출이 실패한 건 재처리 (app/sql/functions/schedule_process_returns.sql)
 * DB 트리거라 seller 코드든 SQL이든 어떤 경로로 승인돼도 호출이 빠지지 않는다.
 *
 * 개별 건이 실패해도 나머지 건 처리를 막지 않고, 실패 건은 다음 호출에 재시도된다
 * (Toss는 idempotencyKey로 이중환불 방지, 재고·상태는 refunded_at 조건부 기록으로 1회만).
 */
export const processApprovedReturns = async () => {
  const adminClient = createClient<Database>(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!
  );

  const { data: pendingItems, error } = await adminClient
    .from("delivery_items")
    .select(
      `
      id,
      quantity,
      order_items!inner (
        sale_price,
        sku_id,
        orders!inner (
          order_group_id,
          order_groups!inner ( id, status, payment_key )
        )
      )
    `
    )
    .eq("status", "returned")
    .is("refunded_at", null);

  if (error) throw error;

  let processed = 0;
  let failed = 0;

  for (const item of pendingItems ?? []) {
    const orderItem = item.order_items;
    const orderGroup = orderItem.orders.order_groups;

    if (!orderGroup.payment_key) {
      console.error(`반품 환불 실패 — payment_key 없음 (delivery_item ${item.id})`);
      failed++;
      continue;
    }

    const cancelAmount = orderItem.sale_price * item.quantity;

    const result = await cancelPayment({
      paymentKey: orderGroup.payment_key,
      cancelReason: "반품 승인에 따른 부분환불",
      cancelAmount,
      idempotencyKey: `return-${item.id}`,
    });

    if (!result.success) {
      console.error(`반품 환불 실패 (delivery_item ${item.id}): ${result.error}`);
      failed++;
      continue;
    }

    // 환불 완료 표시는 "아직 비어 있을 때만" 기록 — 동시에 두 번 실행돼도(트리거 호출 + 보조 크론 등)
    // 기록에 성공한 한 쪽만 아래 재고 복원·상태 정리를 한다. (Toss는 idempotencyKey로 이미 1회만 환불)
    const { data: claimed, error: claimError } = await adminClient
      .from("delivery_items")
      .update({ refunded_at: new Date().toISOString() })
      .eq("id", item.id)
      .is("refunded_at", null)
      .select("id");

    if (claimError) {
      // Toss 환불은 됐는데 기록 실패 — 다음 실행에서 같은 idempotencyKey로 재시도되어 기록된다
      console.error(`반품 환불 기록 실패 (delivery_item ${item.id}): ${claimError.message}`);
      failed++;
      continue;
    }
    if (!claimed || claimed.length === 0) {
      // 다른 실행이 먼저 처리함 — 재고·상태는 그쪽에서 처리
      continue;
    }

    if (orderItem.sku_id) {
      await adminClient.rpc("increment_stock", {
        p_sku_id: orderItem.sku_id,
        p_quantity: item.quantity,
      });
    }

    // order_group 상태 집계 — 이미 종결(cancelled/refunded)된 그룹은 건드리지 않는다
    if (orderGroup.status === "paid" || orderGroup.status === "partially_refunded") {
      const { count: remainingNormal } = await adminClient
        .from("delivery_items")
        .select("id, order_items!inner(orders!inner(order_group_id))", {
          count: "exact",
          head: true,
        })
        .eq("status", "normal")
        .eq("order_items.orders.order_group_id", orderItem.orders.order_group_id);

      await adminClient
        .from("order_groups")
        .update({
          status: remainingNormal === 0 ? "refunded" : "partially_refunded",
        })
        .eq("id", orderGroup.id);
    }

    processed++;
  }

  return { processed, failed };
};
