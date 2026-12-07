/**
 * PostHog 서버 이벤트 — 성공이 서버에서 확정되는 행동(가입·결제·취소·리뷰 등)
 * 화면 쪽(app/lib/analytics.ts)과 같은 원칙: 회원 ID만, 개인정보 속성 금지,
 * 공통 속성 environment(prod/dev)·client(app/web).
 *
 * - 키가 없으면(로컬) 아무것도 하지 않는다 — 화면 쪽과 같은 VITE_POSTHOG_KEY 사용
 * - 응답을 늦추지 않도록 전송은 waitUntil로 응답 뒤에 처리 (Vercel 밖에서는 그냥 백그라운드 실행)
 * - 실패해도 요청 처리에 영향 없음 (예외를 밖으로 던지지 않는다)
 */
import { PostHog } from "posthog-node";
import { waitUntil } from "@vercel/functions";
import { isAppRequest } from "~/common/constants/app-client";

const KEY = process.env.VITE_POSTHOG_KEY;
const HOST = process.env.VITE_POSTHOG_HOST || "https://us.i.posthog.com";
const PROD_HOSTS = ["kend.co.kr", "www.kend.co.kr"];

let client: PostHog | null = null;
const getClient = () => {
  if (!KEY) return null;
  // 서버 IP로 지역을 계산하면 엉뚱한 값이 되므로 끈다
  client ??= new PostHog(KEY, { host: HOST, disableGeoip: true });
  return client;
};

export type ServerEventProps = Record<string, string | number | boolean | null | undefined>;

export function trackServer(
  request: Request,
  userId: string | null | undefined,
  event: string,
  props?: ServerEventProps,
) {
  try {
    const ph = getClient();
    if (!ph || !userId) return;
    const sending = ph
      .captureImmediate({
        distinctId: userId,
        event,
        properties: {
          ...props,
          environment: PROD_HOSTS.includes(new URL(request.url).hostname) ? "prod" : "dev",
          client: isAppRequest(request) ? "app" : "web",
          sent_from: "server",
        },
      })
      .catch((e) => console.error("[analytics] send failed:", event, e));
    waitUntil(sending);
  } catch (e) {
    console.error("[analytics] track failed:", event, e);
  }
}

/**
 * 로그인 완료 시점: 방금 만들어진 계정이면 가입, 아니면 로그인으로 기록
 * (소셜 로그인은 첫 로그인이 곧 가입이라 같은 지점에서 구분한다)
 */
export function trackAuthCompleted(
  request: Request,
  user: { id: string; created_at?: string } | null | undefined,
  method: "email" | "kakao" | "naver" | "google" | "apple",
) {
  if (!user) return;
  const createdAt = user.created_at ? Date.parse(user.created_at) : NaN;
  const isNew = !Number.isNaN(createdAt) && Date.now() - createdAt < 10 * 60 * 1000;
  trackServer(request, user.id, isNew ? "signup_completed" : "login_completed", { method });
}
