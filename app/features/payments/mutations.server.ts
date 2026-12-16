/**
 * TossPayments 서버 사이드 유틸리티
 * .server.ts 접미사로 서버 번들에만 포함 (TOSS_SECRET_KEY 보호)
 */
import { makeAdminClient } from "~/lib/supa-admin.server";

interface ConfirmPaymentParams {
  paymentKey: string;
  orderId: string;
  amount: number;
}

interface TossApiResult {
  success: boolean;
  error?: string;
  /** Toss 오류 코드 (예: ALREADY_PROCESSED_PAYMENT) — 결제 시도 기록용 */
  code?: string;
  /**
   * 결과를 알 수 없는 실패 — 네트워크 오류·Toss 5xx. Toss 쪽에선 승인됐을 수 있으므로
   * 실패로 단정하지 말고 결제 상태를 다시 조회해야 한다 (#11)
   */
  ambiguous?: boolean;
  data?: Record<string, unknown>;
}

/**
 * TossPayments 결제 확인 API 호출
 * https://docs.tosspayments.com/reference#결제-승인
 */
export async function confirmPayment({
  paymentKey,
  orderId,
  amount,
}: ConfirmPaymentParams): Promise<TossApiResult> {
  const secretKey = process.env.TOSS_SECRET_KEY;

  if (!secretKey) {
    console.error("TOSS_SECRET_KEY is not configured");
    return { success: false, error: "결제 설정 오류입니다." };
  }

  const authorization = `Basic ${Buffer.from(secretKey + ":").toString("base64")}`;

  try {
    const response = await fetch(
      "https://api.tosspayments.com/v1/payments/confirm",
      {
        method: "POST",
        headers: {
          Authorization: authorization,
          "Content-Type": "application/json",
          // 같은 주문의 승인 요청이 두 번 가도(새로고침·중복 이동) Toss가 첫 결과를 그대로 돌려준다 (#11)
          "Idempotency-Key": `confirm-${orderId}`,
        },
        body: JSON.stringify({ paymentKey, orderId, amount }),
      }
    );

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      console.error("TossPayments confirm failed:", response.status, data?.code);
      return {
        success: false,
        error: data.message ?? "결제 확인에 실패했습니다.",
        code: data.code,
        ambiguous: response.status >= 500,
      };
    }

    return { success: true, data };
  } catch (error) {
    console.error("TossPayments confirm error:", error);
    return { success: false, error: "결제 서버 연결에 실패했습니다.", code: "NETWORK_ERROR", ambiguous: true };
  }
}

/**
 * 결제 조회 — 승인 결과가 애매할 때 Toss 쪽 실제 상태 확인 (#11)
 * https://docs.tosspayments.com/reference#paymentkey로-결제-조회
 */
export async function getPayment(paymentKey: string): Promise<TossApiResult> {
  const secretKey = process.env.TOSS_SECRET_KEY;
  if (!secretKey) return { success: false, error: "결제 설정 오류입니다." };
  const authorization = `Basic ${Buffer.from(secretKey + ":").toString("base64")}`;
  try {
    const response = await fetch(`https://api.tosspayments.com/v1/payments/${encodeURIComponent(paymentKey)}`, {
      headers: { Authorization: authorization },
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return { success: false, error: data.message ?? "결제 조회에 실패했습니다.", code: data.code };
    }
    return { success: true, data };
  } catch (error) {
    console.error("TossPayments get error:", error);
    return { success: false, error: "결제 서버 연결에 실패했습니다.", code: "NETWORK_ERROR" };
  }
}

/**
 * 결제 시도 기록 (#11) — 실패해도 결제 흐름은 막지 않는다
 */
export async function recordPaymentAttempt(attempt: {
  orderGroupId?: string | null;
  orderNumber: string;
  paymentKey?: string | null;
  amount?: number | null;
  stage: "confirm" | "status_check" | "void" | "fail_callback";
  result: "success" | "failed";
  errorCode?: string | null;
  errorMessage?: string | null;
}): Promise<void> {
  try {
    const { error } = await makeAdminClient().from("payment_attempts").insert({
      order_group_id: attempt.orderGroupId ?? null,
      order_number: attempt.orderNumber,
      payment_key: attempt.paymentKey ?? null,
      amount: attempt.amount ?? null,
      stage: attempt.stage,
      result: attempt.result,
      error_code: attempt.errorCode ?? null,
      error_message: attempt.errorMessage?.slice(0, 500) ?? null,
    });
    if (error) console.error("[payment-attempt] record failed:", error.message);
  } catch (e) {
    console.error("[payment-attempt] record failed:", e);
  }
}

interface CancelPaymentParams {
  paymentKey: string;
  cancelReason: string;
  /** 미지정 시 전액 취소. 부분 취소는 배송 도입 이후 사용 예정 */
  cancelAmount?: number;
  /**
   * 멱등키. 같은 키로 재요청하면 Toss가 최초 결과를 그대로 반환하므로
   * 네트워크 실패/재시도 시에도 이중 환불이 발생하지 않는다.
   */
  idempotencyKey?: string;
}

/**
 * TossPayments 결제 취소 API 호출
 * https://docs.tosspayments.com/reference#결제-취소
 */
export async function cancelPayment({
  paymentKey,
  cancelReason,
  cancelAmount,
  idempotencyKey,
}: CancelPaymentParams): Promise<TossApiResult> {
  const secretKey = process.env.TOSS_SECRET_KEY;

  if (!secretKey) {
    console.error("TOSS_SECRET_KEY is not configured");
    return { success: false, error: "결제 설정 오류입니다." };
  }

  const authorization = `Basic ${Buffer.from(secretKey + ":").toString("base64")}`;

  const headers: Record<string, string> = {
    Authorization: authorization,
    "Content-Type": "application/json",
  };
  if (idempotencyKey) {
    headers["Idempotency-Key"] = idempotencyKey;
  }

  try {
    const response = await fetch(
      `https://api.tosspayments.com/v1/payments/${paymentKey}/cancel`,
      {
        method: "POST",
        headers,
        body: JSON.stringify(
          cancelAmount != null
            ? { cancelReason, cancelAmount }
            : { cancelReason }
        ),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("TossPayments cancel failed:", data);
      return {
        success: false,
        error: data.message ?? "결제 취소에 실패했습니다.",
        code: data.code,
      };
    }

    return { success: true, data };
  } catch (error) {
    console.error("TossPayments cancel error:", error);
    return { success: false, error: "결제 서버 연결에 실패했습니다.", code: "NETWORK_ERROR" };
  }
}

/**
 * TossPayments 결제수단을 DB payment_method_type enum으로 매핑
 * https://docs.tosspayments.com/reference#payment-객체
 */
export function mapTossMethodToEnum(
  tossMethod: string
): "bank_transfer" | "credit_card" | "mobile_payment" | "easy_pay" | "virtual_account" {
  switch (tossMethod) {
    case "카드":
      return "credit_card";
    case "가상계좌":
      return "virtual_account";
    case "계좌이체":
      return "bank_transfer";
    case "휴대폰":
      return "mobile_payment";
    case "간편결제":
      return "easy_pay";
    case "토스페이":
      return "easy_pay";
    default:
      return "credit_card";
  }
}
