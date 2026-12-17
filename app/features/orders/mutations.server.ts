import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { raiseOpsAlert, resolveOpsAlert } from "~/features/ops/alerts.server";
import { BUYER_CANCELLABLE_GROUP_STATUSES, BUYER_CANCELLABLE_ORDER_STATUSES } from "./utils";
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
/** 결제 전(대기) 묶음 상태 — 카드 결제 진행 중 / 무통장 대기 */
export const PAYMENT_WAITING_STATUSES = ["payment_in_progress", "payment_pending"] as const;

export const failOrderGroup = async (client: Client, orderGroupId: string): Promise<boolean> => {
  // 결제 대기 묶음만 실패로 — 이미 결제 완료(paid)된 묶음을 실패로 바꾸면
  // 돈은 빠졌는데 환불 트리거도 건너뛴다(failed = 결제 전 정리로 취급). 결제 실패 주소 재진입·승인 중복 대비 (#11)
  const { data: failed } = await client
    .from("order_groups")
    .update({ status: "failed" })
    .eq("id", orderGroupId)
    .in("status", [...PAYMENT_WAITING_STATUSES])
    .select("id");
  if (!failed?.length) return false;

  // handle_order_cancelled 트리거가 재고를 복원한다. order_groups는 이미 failed로
  // 바뀐 뒤라 트리거의 "그룹 승격"(status='paid'일 때만 동작)은 안 걸려 failed로 유지된다.
  await client
    .from("orders")
    .update({ status: "cancelled" })
    .eq("order_group_id", orderGroupId)
    .neq("status", "cancelled");
  return true;
};

/**
 * 남은 결제 잔액 — 마지막 Toss 응답(balanceAmount), 없으면 결제 금액 (판매자·자동·구매자 취소 공용)
 * 다음 취소가 "잔액 전부"인지(전액 취소 API) "일부"인지(부분 취소) 판단하는 데 쓴다
 */
const getPaymentBalance = async (client: Client, paymentKey: string): Promise<number | null> => {
  const { data: payment } = await client
    .from("payments")
    .select("total_amount, raw_response")
    .eq("payment_key", paymentKey)
    .maybeSingle();
  const raw = (payment?.raw_response ?? {}) as { balanceAmount?: number };
  return raw.balanceAmount ?? payment?.total_amount ?? null;
};

/**
 * 환불이 끝난 취소 주문 정리 (판매자·자동·구매자 취소 공용)
 * - 결제 상세(raw_response)를 마지막 Toss 응답으로 — 다음 부분 취소의 잔액 판단 기준
 * - 배송 아이템도 취소 (정산·주문 화면이 delivery_items 기준)
 * - 묶음 상태: 모두 취소면 cancelled, 남은 주문이 있으면 partially_refunded
 *   (handle_order_cancelled 트리거는 paid일 때만 승격해서, 이미 일부 환불된 묶음의 마지막 취소를 못 잡는다)
 */
const finalizeOrderCancellation = async (
  client: Client,
  {
    orderIds,
    orderGroupId,
    paymentKey,
    paymentData,
  }: { orderIds: string[]; orderGroupId: string; paymentKey: string; paymentData?: Record<string, unknown> }
) => {
  if (paymentData) {
    await client
      .from("payments")
      .update({
        status: (paymentData.status as string) ?? "PARTIAL_CANCELED",
        raw_response: paymentData as Json,
      })
      .eq("payment_key", paymentKey);
  }

  const { data: deliveries } = await client.from("deliveries").select("id").in("order_id", orderIds);
  const deliveryIds = (deliveries ?? []).map((delivery) => delivery.id);
  if (deliveryIds.length > 0) {
    await client
      .from("delivery_items")
      .update({ status: "cancelled" })
      .in("delivery_id", deliveryIds)
      .eq("status", "normal");
  }

  const { count: activeOrders } = await client
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("order_group_id", orderGroupId)
    .neq("status", "cancelled");

  await client
    .from("order_groups")
    .update({ status: activeOrders === 0 ? "cancelled" : "partially_refunded" })
    .eq("id", orderGroupId)
    .in("status", ["paid", "partially_refunded", "cancelled"]);
};

interface CancelOrdersByBuyerParams {
  userId: string;
  orderGroupId: string;
  /** 취소할 판매자 주문 — 비우면 남은(취소 안 된) 주문 전부 */
  orderIds?: string[];
  cancelReason: string;
}

/**
 * 구매자 취소 — 판매자 주문 단위 (2026-12 #33, 판매자 취소와 같은 단위)
 *
 * 결제는 묶음(order_group) 단위 paymentKey 1개라 여러 판매자 상품이 한 결제에 묶여 있다.
 * 판매자 한 명이 먼저 취소해 묶음이 partially_refunded가 돼도, 남은 판매자 주문은 구매자가 취소할 수 있어야 한다.
 *
 * 1. 본인 묶음·상태 확인 (paid / partially_refunded), 대상 주문이 모두 발송 전인지 확인
 * 2. Toss 환불 먼저 — 실패하면 아무것도 바꾸지 않고 오류 (구매자가 바로 다시 시도·문의)
 *    - 대상이 남은 잔액 전부: 전액 취소 API 1번 (부분 취소를 지원하지 않는 결제수단도 처리)
 *    - 일부: 주문마다 부분 취소 (멱등키 cancel-order-{주문} — 판매자 취소 환불과 같은 키라 중복 환불 없음)
 * 3. 환불된 주문만 DB 반영: cancelled + BUYER + 사유 + refunded_at(→ 판매자 취소 환불 트리거가 다시 환불하지 않음),
 *    재고는 handle_order_cancelled 트리거, 배송 아이템·결제 상세·묶음 상태는 finalizeOrderCancellation
 */
export const cancelOrdersByBuyer = async (
  client: Client,
  { userId, orderGroupId, orderIds, cancelReason }: CancelOrdersByBuyerParams
) => {
  const { data: orderGroup, error: queryError } = await client
    .from("order_groups")
    .select("id, order_number, status, payment_key, orders (id, order_number, status, total_amount)")
    .eq("id", orderGroupId)
    .eq("user_id", userId)
    .single();

  if (queryError || !orderGroup) {
    throw new Error("주문을 찾을 수 없습니다.");
  }
  if (!BUYER_CANCELLABLE_GROUP_STATUSES.includes(orderGroup.status)) {
    throw new Error("결제 완료된 주문만 취소할 수 있습니다.");
  }
  if (!orderGroup.payment_key) {
    throw new Error("결제 정보를 찾을 수 없어 취소할 수 없습니다.");
  }
  const paymentKey = orderGroup.payment_key;

  const activeOrders = orderGroup.orders.filter((order) => order.status !== "cancelled");
  const targets = orderIds?.length
    ? activeOrders.filter((order) => orderIds.includes(order.id))
    : activeOrders;

  if (targets.length === 0 || (orderIds?.length && targets.length !== orderIds.length)) {
    throw new Error("이미 취소되었거나 취소할 수 없는 주문입니다.");
  }
  if (targets.some((order) => SHIPPED_ORDER_STATUSES.includes(order.status))) {
    throw new Error("배송이 시작된 주문은 취소할 수 없어요. 상품을 받은 뒤 반품을 신청해 주세요.");
  }
  if (targets.some((order) => !BUYER_CANCELLABLE_ORDER_STATUSES.includes(order.status))) {
    throw new Error("지금은 취소할 수 없는 주문입니다.");
  }

  const targetAmount = targets.reduce((sum, order) => sum + order.total_amount, 0);
  const balance = await getPaymentBalance(client, paymentKey);
  const isWholeBalance = balance !== null && targetAmount >= balance;

  // 2. Toss 환불 — 환불된 주문만 모은다
  const refunded: { ids: string[]; paymentData?: Record<string, unknown> } = { ids: [] };

  if (isWholeBalance) {
    const result = await cancelPayment({
      paymentKey,
      cancelReason,
      idempotencyKey: `cancel-rest-${orderGroup.id}-${targets.map((order) => order.id).sort().join("-").slice(0, 200)}`,
    });
    if (!result.success) throw new Error(result.error ?? "결제 취소에 실패했습니다.");
    refunded.ids = targets.map((order) => order.id);
    refunded.paymentData = result.data;
  } else {
    for (const order of targets) {
      if (order.total_amount <= 0) {
        refunded.ids.push(order.id);
        continue;
      }
      const result = await cancelPayment({
        paymentKey,
        cancelReason,
        cancelAmount: order.total_amount,
        idempotencyKey: `cancel-order-${order.id}`,
      });
      if (!result.success) {
        // 앞서 환불된 주문은 아래에서 반영하고, 실패한 주문부터는 그대로 둔다
        if (refunded.ids.length === 0) throw new Error(result.error ?? "결제 취소에 실패했습니다.");
        console.error(`구매자 취소 일부 실패 (order ${order.order_number}): ${result.error}`);
        break;
      }
      refunded.ids.push(order.id);
      refunded.paymentData = result.data ?? refunded.paymentData;
    }
  }

  // 3. DB 반영 (환불된 주문만)
  await client
    .from("orders")
    .update({
      status: "cancelled",
      cancelled_by: "BUYER",
      cancel_reason: cancelReason,
      refunded_at: new Date().toISOString(),
      refund_error: null,
    })
    .in("id", refunded.ids)
    .neq("status", "cancelled");

  await finalizeOrderCancellation(client, {
    orderIds: refunded.ids,
    orderGroupId: orderGroup.id,
    paymentKey,
    paymentData: refunded.paymentData,
  });

  if (refunded.ids.length < targets.length) {
    throw new Error("일부 주문만 취소되었어요. 나머지 주문은 다시 시도하거나 문의해 주세요.");
  }

  return {
    orderGroupId: orderGroup.id,
    orderNumber: orderGroup.order_number,
    cancelledOrderIds: refunded.ids,
    refundAmount: targets.reduce((sum, order) => sum + order.total_amount, 0),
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
 * - 보조: 하루 1회 크론 — 트리거 호출이 실패한 건 재처리 (app/sql/functions/schedule_process_refunds.sql)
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
          order_number,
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

    // 실패는 운영 알림으로 (같은 건은 한 번만, 다음 실행 때 재시도 — 성공하면 자동 해결) #9
    const alertReturnFailure = (detail: string) =>
      raiseOpsAlert({
        kind: "return_refund_failed",
        targetId: item.id,
        orderNumber: orderItem.orders.order_number,
        title: "반품 환불 실패",
        detail,
      });

    if (!orderGroup.payment_key) {
      console.error(`반품 환불 실패 — payment_key 없음 (delivery_item ${item.id})`);
      await alertReturnFailure("결제 정보(payment_key) 없음 — 자동 재시도로 해결되지 않음, Toss에서 직접 환불 필요");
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
      await alertReturnFailure(`Toss 부분 취소 실패 (${cancelAmount.toLocaleString()}원): ${result.code ?? ""} ${result.error ?? ""}`.trim());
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
      await alertReturnFailure(`Toss 환불은 됐지만 기록 실패 — 다음 실행 때 같은 멱등키로 다시 기록: ${claimError.message}`);
      failed++;
      continue;
    }
    if (!claimed || claimed.length === 0) {
      // 다른 실행이 먼저 처리함 — 재고·상태는 그쪽에서 처리
      continue;
    }
    await resolveOpsAlert("return_refund_failed", item.id);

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

/**
 * 판매자 취소·SLA 자동취소 건 환불 (2026-12 — P0-1 환불 누락 수정)
 *
 * kend-seller(판매자 취소)와 pg_cron(expire_unconfirmed_orders / expire_unshipped_orders)은
 * orders.status만 'cancelled'로 바꾼다 — Toss 시크릿 키가 kend에만 있어 환불은 여기서 한다.
 * 재고 복원·묶음 승격은 기존 handle_order_cancelled 트리거가 이미 처리한다.
 *
 * 대상: status='cancelled' AND refunded_at IS NULL, 결제가 된 묶음만
 *   (failed·payment_in_progress·payment_pending 묶음은 결제 전 정리라 환불할 돈이 없다 — failOrderGroup 등)
 * 금액: 그 주문의 total_amount (상품 + 그 판매자 배송비, 플랫폼 무료배송이면 0원 그대로)
 *   남은 결제 잔액과 같으면 전액 취소 API, 작으면 부분 취소 (부분 취소가 안 되는 결제수단 대비 — C072)
 *
 * 호출 시점은 반품 환불과 같다: 취소 즉시 DB 트리거 → /api/cron/process-refunds, 실패 건은 하루 1회 보조 크론.
 * 이중 환불 방지: Toss idempotencyKey(cancel-order-{id}) + refunded_at "비어 있을 때만" 기록.
 */
export const processCancelledOrderRefunds = async () => {
  const adminClient = createClient<Database>(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!
  );

  const { data: pendingOrders, error } = await adminClient
    .from("orders")
    .select(
      `
      id,
      order_number,
      total_amount,
      cancelled_by,
      cancel_reason,
      order_group_id,
      order_groups!inner ( id, status, payment_key )
    `
    )
    .eq("status", "cancelled")
    .is("refunded_at", null)
    .not("order_groups.status", "in", "(payment_in_progress,payment_pending,failed)");

  if (error) throw error;

  let processed = 0;
  let failed = 0;

  for (const order of pendingOrders ?? []) {
    const orderGroup = order.order_groups;

    const recordError = async (message: string) => {
      console.error(`취소 환불 실패 (order ${order.order_number}): ${message}`);
      await adminClient.from("orders").update({ refund_error: message }).eq("id", order.id);
      // 운영 알림 (같은 건은 한 번만, 다음 실행 때 재시도 — 성공하면 자동 해결) #9
      await raiseOpsAlert({
        kind: "refund_failed",
        targetId: order.id,
        orderNumber: order.order_number,
        title: order.cancelled_by === "SYSTEM" ? "자동 취소 환불 실패" : "판매자 취소 환불 실패",
        detail: `${order.total_amount.toLocaleString()}원 — ${message}`,
      });
      failed++;
    };

    if (!orderGroup.payment_key) {
      await recordError("결제 정보(payment_key) 없음");
      continue;
    }

    // 0원 주문(전액 할인 등)은 환불할 금액이 없다 — 완료로만 기록
    if (order.total_amount <= 0) {
      await adminClient
        .from("orders")
        .update({ refunded_at: new Date().toISOString(), refund_error: null })
        .eq("id", order.id)
        .is("refunded_at", null);
      await resolveOpsAlert("refund_failed", order.id);
      processed++;
      continue;
    }

    const balance = await getPaymentBalance(adminClient, orderGroup.payment_key);
    const isWholeBalance = balance !== null && order.total_amount >= balance;

    const reason =
      order.cancel_reason ??
      (order.cancelled_by === "SYSTEM" ? "판매자 처리 지연으로 자동 취소" : "판매자 주문 취소");

    const result = await cancelPayment({
      paymentKey: orderGroup.payment_key,
      cancelReason: reason,
      // 잔액 전부면 전액 취소 API(부분 취소를 지원하지 않는 결제수단도 처리됨), 아니면 이 주문 금액만
      cancelAmount: isWholeBalance ? undefined : order.total_amount,
      idempotencyKey: `cancel-order-${order.id}`,
    });

    if (!result.success) {
      await recordError(result.error ?? "결제 취소 실패");
      continue;
    }

    // 환불 완료 기록은 "아직 비어 있을 때만" — 트리거·보조 크론이 동시에 돌아도 한 쪽만 아래 정리를 한다
    const { data: claimed, error: claimError } = await adminClient
      .from("orders")
      .update({
        refunded_at: new Date().toISOString(),
        refund_error: null,
        cancelled_by: order.cancelled_by ?? "SELLER",
        cancel_reason: reason,
      })
      .eq("id", order.id)
      .is("refunded_at", null)
      .select("id");

    if (claimError) {
      // Toss 환불은 됐는데 기록 실패 — 다음 실행에서 같은 idempotencyKey로 재시도되어 기록된다
      console.error(`취소 환불 기록 실패 (order ${order.order_number}): ${claimError.message}`);
      await raiseOpsAlert({
        kind: "refund_failed",
        targetId: order.id,
        orderNumber: order.order_number,
        title: "취소 환불 기록 실패",
        detail: `Toss 환불은 됐지만 기록 실패 — 다음 실행 때 같은 멱등키로 다시 기록: ${claimError.message}`,
      });
      failed++;
      continue;
    }
    if (!claimed || claimed.length === 0) continue; // 다른 실행이 먼저 처리함
    await resolveOpsAlert("refund_failed", order.id);

    await finalizeOrderCancellation(adminClient, {
      orderIds: [order.id],
      orderGroupId: orderGroup.id,
      paymentKey: orderGroup.payment_key,
      paymentData: result.data,
    });

    processed++;
  }

  return { processed, failed };
};
