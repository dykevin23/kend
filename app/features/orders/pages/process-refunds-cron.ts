import {
  processApprovedReturns,
  processCancelledOrderRefunds,
} from "~/features/orders/mutations.server";
import type { Route } from "./+types/process-refunds-cron";

/**
 * 환불 처리 엔드포인트 — 반품 환불(P2.5-3) + 판매자 취소·SLA 자동취소 환불(2026-12)
 *
 * 사용자 세션이 없는 서버간 호출 전용 — DB 트리거·보조 크론(pg_net)이 CRON_SECRET을 헤더에 실어 호출한다.
 * kend-seller·pg_cron은 Toss 시크릿 키가 없어 상태만 바꾸고(반품 'returned', 주문 'cancelled'),
 * 실제 Toss 환불은 여기서 처리한다.
 *
 * 주소: /api/cron/process-refunds (2026-12~). 옛 주소 /api/cron/process-returns도 같은 처리 —
 * 운영 DB의 트리거·크론 SQL을 새 주소로 바꾸기 전까지 호출이 끊기지 않게 남겨 둔다.
 */
export const action = async ({ request }: Route.ActionArgs) => {
  const secret = request.headers.get("x-cron-secret");
  if (!secret || secret !== process.env.CRON_SECRET) {
    return new Response("Unauthorized", { status: 401 });
  }

  // 한쪽이 실패해도 다른 쪽은 처리한다 (실패 건은 다음 호출에 재시도)
  const [returns, cancellations] = await Promise.allSettled([
    processApprovedReturns(),
    processCancelledOrderRefunds(),
  ]);

  const summarize = (r: PromiseSettledResult<{ processed: number; failed: number }>) =>
    r.status === "fulfilled" ? r.value : { error: String(r.reason) };

  return Response.json({
    returns: summarize(returns),
    cancellations: summarize(cancellations),
  });
};
