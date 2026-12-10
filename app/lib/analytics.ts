/**
 * PostHog — 행동 로그 + 웹 에러 (계획: readme/active/posthog-analytics-plan.md)
 *
 * 원칙
 * - 브라우저에서만 동작. VITE_POSTHOG_KEY가 없으면(로컬) 아무것도 하지 않는다
 * - 자동 수집(autocapture)·세션 녹화 끔 → 화면 조회와 코드에서 부르는 track만 보낸다
 * - 식별은 회원 ID(UUID)만. 이름·이메일·전화·주소는 보내지 않는다
 * - 주소의 쿼리스트링(?뒤 — 검색어·결제 키 등)은 보내기 전에 잘라낸다
 * - 모든 이벤트에 environment(prod/dev)·client(app/web) 공통 속성
 */
import posthog, { type CaptureResult, type Properties } from "posthog-js";
import { APP_CLIENT_COOKIE } from "~/common/constants/app-client";

const KEY = import.meta.env.VITE_POSTHOG_KEY as string | undefined;
const HOST = (import.meta.env.VITE_POSTHOG_HOST as string | undefined) || "https://us.i.posthog.com";
const PROD_HOSTS = ["kend.co.kr", "www.kend.co.kr"];

let enabled = false;
let identifiedId: string | null = null;

// 쿼리스트링을 지울 URL 속성 (PostHog 기본 속성)
const URL_PROPS = ["$current_url", "$referrer", "$initial_current_url", "$initial_referrer"];

const stripQuery = (value: unknown) => {
  if (typeof value !== "string") return value;
  const i = value.search(/[?#]/);
  return i === -1 ? value : value.slice(0, i);
};

const sanitizeUrls = (props: Properties | undefined) => {
  if (!props) return;
  for (const key of URL_PROPS) if (key in props) props[key] = stripQuery(props[key]);
};

const isAppClient = () => document.cookie.split("; ").includes(`${APP_CLIENT_COOKIE}=app`);

/** root에서 한 번 호출 */
export function initAnalytics() {
  if (enabled || typeof window === "undefined" || !KEY) return;
  posthog.init(KEY, {
    api_host: HOST,
    autocapture: false,
    capture_pageview: false, // 화면 이동은 trackPageview로 직접 (SPA)
    capture_pageleave: false,
    disable_session_recording: true,
    capture_exceptions: true, // 처리되지 않은 예외·Promise 거부
    person_profiles: "identified_only",
    before_send: (event: CaptureResult | null) => {
      if (!event) return event;
      sanitizeUrls(event.properties);
      sanitizeUrls(event.$set_once as Properties | undefined);
      sanitizeUrls(event.$set as Properties | undefined);
      return event;
    },
  });
  posthog.register({
    environment: PROD_HOSTS.includes(window.location.hostname) ? "prod" : "dev",
    client: isAppClient() ? "app" : "web",
  });
  enabled = true;
}

/** 화면 조회 — route는 화면 단위 패턴(예: /products/:productId) */
export function trackPageview(route: string) {
  if (!enabled) return;
  posthog.capture("$pageview", { route });
}

/** 기능 이벤트 (성공 시점에만, 개인정보 속성 금지) */
export function track(event: string, props?: Properties) {
  if (!enabled) return;
  posthog.capture(event, props);
}

/** 로그인 사용자 연결/해제 — 로그인 상태 변화에 맞춰 root에서 호출 */
export function syncAnalyticsUser(userId: string | null) {
  if (!enabled) return;
  if (userId) {
    if (userId !== identifiedId) posthog.identify(userId);
  } else if (identifiedId || posthog.get_property("$user_state") === "identified") {
    // 로그아웃·탈퇴·세션 만료 → 이후 이벤트는 익명
    // (새로고침으로 로그아웃된 경우도: PostHog가 저장해 둔 이전 식별 상태를 지운다)
    posthog.reset();
  }
  identifiedId = userId;
}

/** 화면 오류(ErrorBoundary) 등 직접 잡은 예외 */
export function captureError(error: unknown, props?: Properties) {
  if (!enabled) return;
  posthog.captureException(error, props);
}
