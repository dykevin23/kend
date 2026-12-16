import { trackServer } from "~/lib/analytics.server";
import { redirect } from "react-router";
import type { Route } from "./+types/payment-success-page";
import { makeSSRClient } from "~/supa-client";
import { makeAdminClient } from "~/lib/supa-admin.server";
import {
  cancelPayment,
  confirmPayment,
  getPayment,
  mapTossMethodToEnum,
  recordPaymentAttempt,
} from "~/features/payments/mutations.server";
import { failOrderGroup, PAYMENT_WAITING_STATUSES } from "~/features/orders/mutations.server";
import { raiseOpsAlert } from "~/features/ops/alerts.server";
import type { Json } from "database.types";

/**
 * 결제 성공 콜백 페이지 (TossPayments → 리다이렉트)
 *
 * 이 페이지는 컴포넌트를 렌더링하지 않고 loader에서 모든 처리 후 redirect합니다.
 * → 브라우저 히스토리에 이 URL이 남지 않아 뒤로가기 문제가 없음
 */
export const loader = async ({ request }: Route.LoaderArgs) => {
  const url = new URL(request.url);
  const paymentKey = url.searchParams.get("paymentKey");
  const orderId = url.searchParams.get("orderId");
  const amount = Number(url.searchParams.get("amount"));

  if (!paymentKey || !orderId || !amount) {
    return redirect("/carts?payment_error=" + encodeURIComponent("잘못된 결제 정보입니다."));
  }

  const { client } = makeSSRClient(request);
  const {
    data: { user },
  } = await client.auth.getUser();

  if (!user) {
    return redirect("/carts?payment_error=" + encodeURIComponent("로그인이 필요합니다."));
  }

  // 주문 상태·결제 기록 쓰기는 서버 권한으로만 (RLS 부록 A 원칙 1). 본인 주문 확인은 아래 user_id 조건.
  const db = makeAdminClient();

  // 1. order_group 조회 및 금액 검증
  const { data: orderGroup, error: queryError } = await db
    .from("order_groups")
    .select("id, total_amount, status")
    .eq("order_number", orderId)
    .eq("user_id", user.id)
    .single();

  if (queryError || !orderGroup) {
    return redirect("/carts?payment_error=" + encodeURIComponent("주문 정보를 찾을 수 없습니다."));
  }

  // 이미 결제 완료 → 완료 화면 (새로고침·중복 이동). 결제 후 취소·환불된 묶음도 완료 화면이 주문 상세로 보낸다
  const isWaiting = (PAYMENT_WAITING_STATUSES as readonly string[]).includes(orderGroup.status);
  if (!isWaiting && orderGroup.status !== "failed") {
    return redirect(`/orders/complete/${orderId}`);
  }

  // 결제 대기가 아니면(15분 지나 자동 정리됐거나 결제창 실패 처리됨) 승인하지 않는다 —
  // 승인하지 않은 결제는 Toss가 청구하지 않으므로 돈이 빠지지 않는다 (#11)
  if (orderGroup.status === "failed") {
    await recordPaymentAttempt({
      orderGroupId: orderGroup.id, orderNumber: orderId, paymentKey, amount,
      stage: "confirm", result: "failed", errorCode: "ORDER_EXPIRED", errorMessage: "결제 대기 아님 — 승인 요청 안 함",
    });
    trackServer(request, user.id, "payment_failed", { reason: "order_expired" });
    return redirect(
      "/carts?payment_error=" +
        encodeURIComponent("결제 시간이 지나 주문이 취소되었어요. 결제는 청구되지 않았으니 다시 주문해 주세요.")
    );
  }

  if (orderGroup.total_amount !== amount) {
    // order_group만 failed로 바꾸면 하위 orders가 pending에 방치돼 재고가 안 돌아온다
    // (handle_order_cancelled 트리거는 orders.status='cancelled' 전이에만 반응) —
    // failOrderGroup이 orders 취소까지 같이 처리한다
    await failOrderGroup(db, orderGroup.id);
    await recordPaymentAttempt({
      orderGroupId: orderGroup.id, orderNumber: orderId, paymentKey, amount,
      stage: "confirm", result: "failed", errorCode: "AMOUNT_MISMATCH", errorMessage: `주문 금액 ${orderGroup.total_amount}`,
    });
    trackServer(request, user.id, "payment_failed", { reason: "amount_mismatch" });
    return redirect("/carts?payment_error=" + encodeURIComponent("결제 금액이 일치하지 않습니다."));
  }

  // 2. TossPayments Confirm API 호출 (멱등키 confirm-{주문번호})
  let confirmResult = await confirmPayment({ paymentKey, orderId, amount });
  await recordPaymentAttempt({
    orderGroupId: orderGroup.id, orderNumber: orderId, paymentKey, amount,
    stage: "confirm", result: confirmResult.success ? "success" : "failed",
    errorCode: confirmResult.code, errorMessage: confirmResult.success ? null : confirmResult.error,
  });

  // 결과를 알 수 없는 실패(네트워크·Toss 5xx) → Toss에 실제 상태를 다시 물어본다.
  // 이미 승인(DONE)됐으면 성공으로 이어서 처리 — 실패로 단정하면 돈만 빠지고 주문은 취소된다 (#11)
  if (!confirmResult.success && confirmResult.ambiguous) {
    const check = await getPayment(paymentKey);
    const tossStatus = check.data?.status as string | undefined;
    const approved =
      check.success && tossStatus === "DONE" && check.data?.orderId === orderId && check.data?.totalAmount === amount;
    await recordPaymentAttempt({
      orderGroupId: orderGroup.id, orderNumber: orderId, paymentKey, amount,
      stage: "status_check", result: approved ? "success" : "failed",
      errorCode: check.success ? (tossStatus ?? null) : check.code, errorMessage: check.success ? null : check.error,
    });
    if (approved) confirmResult = { success: true, data: check.data };
  }

  if (!confirmResult.success) {
    await failOrderGroup(db, orderGroup.id);
    trackServer(request, user.id, "payment_failed", { reason: "confirm_failed" });
    return redirect(
      "/carts?payment_error=" + encodeURIComponent(confirmResult.error ?? "결제 확인에 실패했습니다.")
    );
  }

  // 3. order_group 상태 업데이트 — 결제 대기인 묶음만 paid로, 결과 확인.
  // 승인 직후 자동 정리(15분)와 겹쳤거나 저장이 실패하면 돈만 빠진 상태가 되므로 즉시 전액 취소(void) (#11)
  const paymentData = confirmResult.data as Record<string, unknown> | undefined;
  const tossMethod = (paymentData?.method as string) ?? "";
  const paymentMethod = mapTossMethodToEnum(tossMethod);

  const { data: paidRows, error: paidError } = await db
    .from("order_groups")
    .update({
      status: "paid",
      payment_key: paymentKey,
      payment_method: paymentMethod,
      paid_at: new Date().toISOString(),
    })
    .eq("id", orderGroup.id)
    .in("status", [...PAYMENT_WAITING_STATUSES])
    .select("id");

  if (paidError || !paidRows?.length) {
    const reason = paidError ? `주문 저장 실패: ${paidError.message}` : "승인 후 주문이 결제 대기가 아님(자동 정리 경합)";
    console.error("[payment-success] paid update failed → void:", orderId, reason);
    const voidResult = await cancelPayment({
      paymentKey,
      cancelReason: "주문 처리 실패로 결제 자동 취소",
      idempotencyKey: `void-${orderId}`,
    });
    await recordPaymentAttempt({
      orderGroupId: orderGroup.id, orderNumber: orderId, paymentKey, amount,
      stage: "void", result: voidResult.success ? "success" : "failed",
      errorCode: voidResult.success ? null : voidResult.code,
      errorMessage: voidResult.success ? reason : `${reason} / 취소 실패: ${voidResult.error}`,
    });
    if (!voidResult.success) {
      // 돈이 빠졌는데 취소도 못 함 → 관리자가 Toss 콘솔에서 직접 취소해야 함 (#9 운영 알림)
      console.error("[payment-success] VOID FAILED — 수동 취소 필요:", orderId, voidResult.code);
      await raiseOpsAlert({
        kind: "void_failed",
        targetId: orderGroup.id,
        orderNumber: orderId,
        title: "결제 자동 취소 실패 — Toss에서 직접 취소 필요",
        detail: `${amount.toLocaleString()}원 승인됨, 주문은 취소. 원인: ${reason} / 취소 실패: ${voidResult.code ?? ""} ${voidResult.error ?? ""}. Toss 상점관리자 > 결제 내역에서 주문번호로 찾아 전액 취소`,
      });
    }
    await failOrderGroup(db, orderGroup.id);
    trackServer(request, user.id, "payment_failed", { reason: voidResult.success ? "voided" : "void_failed" });
    return redirect(
      "/carts?payment_error=" +
        encodeURIComponent(
          voidResult.success
            ? "주문을 처리하지 못해 결제를 취소했어요. 다시 주문해 주세요."
            : "주문 처리 중 문제가 생겼어요. 결제 금액은 확인 후 취소해 드릴게요. 고객센터로 문의해 주세요."
        )
    );
  }

  trackServer(request, user.id, "payment_succeeded", {
    order_group_id: orderGroup.id,
    amount,
    method: paymentMethod,
  });

  // 4. payments 테이블에 결제 상세 정보 저장
  const card = paymentData?.card as Record<string, unknown> | null;
  const easyPay = paymentData?.easyPay as Record<string, unknown> | null;
  const receipt = paymentData?.receipt as Record<string, unknown> | null;

  const { error: paymentInsertError } = await db.from("payments").insert({
    order_group_id: orderGroup.id,
    payment_key: paymentKey,
    order_id: orderId,
    method: tossMethod || null,
    status: (paymentData?.status as string) ?? "DONE",
    total_amount: amount,
    requested_at: (paymentData?.requestedAt as string) ?? null,
    approved_at: (paymentData?.approvedAt as string) ?? null,
    card_issuer_code: (card?.issuerCode as string) ?? null,
    card_acquirer_code: (card?.acquirerCode as string) ?? null,
    card_number: (card?.number as string) ?? null,
    card_installment_plan_months: (card?.installmentPlanMonths as number) ?? null,
    card_approve_no: (card?.approveNo as string) ?? null,
    card_type: (card?.cardType as string) ?? null,
    card_owner_type: (card?.ownerType as string) ?? null,
    easy_pay_provider: (easyPay?.provider as string) ?? null,
    easy_pay_amount: (easyPay?.amount as number) ?? null,
    easy_pay_discount_amount: (easyPay?.discountAmount as number) ?? null,
    receipt_url: (receipt?.url as string) ?? null,
    raw_response: (paymentData ?? null) as Json,
  });
  if (paymentInsertError) {
    // 주문은 정상 결제 완료라 취소하지 않는다 — 결제 상세만 빠진 상태(승인 기록은 payment_attempts에 있음)
    console.error("[payment-success] payments insert failed:", orderId, paymentInsertError.message);
  }

  // 5. 장바구니 정리 (서버에서 처리)
  const { data: cartItems } = await client
    .from("carts")
    .select("id, sku_id")
    .eq("user_id", user.id);

  if (cartItems && cartItems.length > 0) {
    // 주문한 SKU ID 목록 조회
    const { data: orderItems } = await client
      .from("order_items")
      .select("sku_id, orders!inner(order_group_id)")
      .eq("orders.order_group_id", orderGroup.id);

    if (orderItems) {
      const orderedSkuIds = new Set(orderItems.map((item) => item.sku_id));
      const cartIdsToDelete = cartItems
        .filter((cart) => orderedSkuIds.has(cart.sku_id))
        .map((cart) => cart.id);

      if (cartIdsToDelete.length > 0) {
        await client.from("carts").delete().in("id", cartIdsToDelete);
      }
    }
  }

  // 결제 성공 → 주문 완료 화면으로 redirect (히스토리에 이 페이지 안 남음, 2026-12 전용 화면)
  return redirect(`/orders/complete/${orderId}`);
};

/**
 * 컴포넌트는 loader에서 항상 redirect하므로 렌더링되지 않음.
 * React Router 라우트 등록을 위해 default export 유지.
 */
export default function PaymentSuccessPage() {
  return null;
}
