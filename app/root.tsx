import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  redirect,
  Scripts,
  ScrollRestoration,
  useLocation,
  useMatches,
  useNavigation,
  useRouteLoaderData,
  type ShouldRevalidateFunction,
} from "react-router";
import { useEffect, useRef, useState } from "react";

import type { Route } from "./+types/root";
import "./app.css";
import { Settings } from "luxon";
import BottomNavigation from "./common/components/bottom-navigation";
import OfflineBanner from "./common/components/offline-banner";
import { makeSSRClient } from "./supa-client";
import { Toaster } from "sonner";
import { AlertProvider } from "./hooks/useAlert";
import { useAuthListener } from "./hooks/useAuthListener";
import { useGoBack } from "~/hooks/useGoBack";
import { hasInAppHistory, parentPathOf } from "~/lib/go-back";
import { postNavState } from "~/lib/native-bridge";
import { getMissingConsents } from "~/features/legal/queries";
import { getCartCount } from "./features/carts/queries";
import { getUnreadNotificationCount } from "./features/notifications/queries";
import { refreshPushToken, syncPushToken } from "./features/notifications/push";
import { APP_CLIENT_SCRIPT, isConsentExempt, isPublicPath } from "./common/constants/app-client";
import { captureError, initAnalytics, syncAnalyticsUser, trackPageview } from "./lib/analytics";

export const links: Route.LinksFunction = () => [
  {
    rel: "preconnect",
    href: "https://cdn.jsdelivr.net",
    crossOrigin: "anonymous",
  },
  {
    rel: "stylesheet",
    href: "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css",
  },
];

export function Layout({ children }: { children: React.ReactNode }) {
  Settings.defaultLocale = "ko";
  Settings.defaultZone = "Asia/Seoul";
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover"
        />
        {/* 앱(WebView) 판별 쿠키 — 렌더 전에 실행돼야 해서 인라인 (app-client.ts 참고) */}
        <script dangerouslySetInnerHTML={{ __html: APP_CLIENT_SCRIPT }} />
        <Meta />
        <Links />
      </head>
      <body>
        <main>
          <AlertProvider>{children}</AlertProvider>
        </main>
        <Toaster position="top-center" richColors duration={3000} />
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export const loader = async ({ request }: Route.LoaderArgs) => {
  const { client, headers } = makeSSRClient(request);
  const {
    data: { user },
  } = await client.auth.getUser();
  if (user) {
    const { data: profile } = await client
      .from("profiles")
      .select("role")
      .eq("profile_id", user.id)
      .single();

    if (profile?.role === "seller") {
      await client.auth.signOut();
      return redirect("/auth/login?error=invalid_credentials", { headers });
    }

    // 약관 동의 확인 관문 (2026-12): 가입 직후(이메일·소셜)·기존 회원·약관 개정 후 로그인 모두
    // 지금 시행 중인 필수 문서에 동의한 기록이 없으면 동의 화면으로 (동의 화면·약관·결제 처리 중은 제외)
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\.data$/, "").replace(/^\/_root$/, "/");
    const checkConsent = !isConsentExempt(pathname);
    const [cartCount, unreadNotificationCount, missingConsents] = await Promise.all([
      getCartCount(client, user.id),
      getUnreadNotificationCount(client, user.id),
      checkConsent ? getMissingConsents(client) : Promise.resolve([]),
    ]);
    if (missingConsents.length > 0) {
      const next = pathname + url.search;
      return redirect(`/auth/consent?next=${encodeURIComponent(next)}`, { headers });
    }
    return { user, cartCount, unreadNotificationCount };
  } else {
    const url = new URL(request.url);
    const pathname = url.pathname;
    if (!isPublicPath(pathname)) {
      return redirect("/auth/login", { headers });
    }
  }
  return { user: null, cartCount: 0, unreadNotificationCount: 0 };
};

// 뒤로가기(POP) 등 단순 경로 변경에서는 root loader 재실행 방지.
// form action(로그인/로그아웃/장바구니 담기 등) 후에는 정상 revalidate.
// 같은 URL 내 쿼리 변경 등에선 기본 동작 유지.
export const shouldRevalidate: ShouldRevalidateFunction = ({
  currentUrl,
  nextUrl,
  formMethod,
  formData,
  defaultShouldRevalidate,
}) => {
  // 주문 생성(intent=create) 직후엔 곧바로 Toss 결제창으로 페이지를 떠난다.
  // 이때 revalidation fetch가 페이지 이동에 의해 abort되면 ErrorBoundary가
  // 잠깐 떴다 사라지는 현상이 있어, 이 케이스만 revalidate를 건너뛴다.
  if (formData?.get("intent") === "create") return false;
  if (formMethod && formMethod !== "GET") return true;
  // 알림함을 드나들 때는 안 읽은 알림 수(종 아이콘 점)를 새로 받는다
  if (currentUrl.pathname === "/notifications" || nextUrl.pathname === "/notifications") return true;
  if (currentUrl.pathname !== nextUrl.pathname) return false;
  return defaultShouldRevalidate;
};

/**
 * 화면 이동(로더 실행) 중 표시 — 이전 화면이 그대로 눌리는 문제 방지
 * - 0.2초 미만: 표시 없음 (빠른 이동에서 번쩍임 방지)
 * - 0.2초~: 상단 진행 막대 + 투명 막으로 터치 차단 + 살짝 흐리게
 * - 1초~: 가운데 로딩 점
 * fetcher(좋아요·장바구니 등 화면 안 동작)는 각 버튼이 자체 처리하므로 대상이 아니다.
 */
function GlobalLoadingBar() {
  const navigation = useNavigation();
  const isLoading = navigation.state !== "idle";
  const [phase, setPhase] = useState<"none" | "block" | "spinner">("none");

  useEffect(() => {
    if (!isLoading) {
      setPhase("none");
      return;
    }
    const blockTimer = setTimeout(() => setPhase("block"), 200);
    const spinnerTimer = setTimeout(() => setPhase("spinner"), 1000);
    return () => {
      clearTimeout(blockTimer);
      clearTimeout(spinnerTimer);
    };
  }, [isLoading]);

  if (phase === "none") return null;

  return (
    <>
      <div className="fixed top-0 left-0 right-0 z-50 h-0.5 bg-gray-200">
        <div className="h-full bg-primary animate-progress" />
      </div>
      <div
        className="fixed inset-0 z-40 flex items-center justify-center bg-white/40 transition-opacity"
        aria-busy="true"
        aria-label="불러오는 중"
      >
        {phase === "spinner" && (
          <div className="flex gap-1.5">
            {[0, 120, 240].map((delay) => (
              <span
                key={delay}
                className="size-2 rounded-full bg-accent animate-bounce"
                style={{ animationDelay: `${delay}ms` }}
              />
            ))}
          </div>
        )}
      </div>
    </>
  );
}

// /products/123 → /products/:productId (상품마다가 아니라 화면 단위로 집계)
function toRoutePattern(match: { pathname: string; params: Record<string, string | undefined> } | undefined) {
  if (!match) return "/";
  const byValue = new Map(
    Object.entries(match.params)
      .filter(([key, v]) => key !== "*" && v)
      .map(([key, v]) => [v as string, key]),
  );
  return match.pathname
    .split("/")
    .map((seg) => (byValue.has(decodeURIComponent(seg)) ? `:${byValue.get(decodeURIComponent(seg))}` : seg))
    .join("/");
}

export default function App() {
  useAuthListener();
  const rootData = useRouteLoaderData("root") as { user: { id: string } | null } | undefined;
  const userId = rootData?.user?.id;

  // 앱(WebView)에서 로그인 상태면: 실행당 한 번 토큰 재등록(+첫 실행이면 권한 팝업),
  // 앱이 다시 화면에 나타날 때마다(설정 앱에서 알림 켜고 복귀 등) 토큰 재확인
  useEffect(() => {
    if (!userId) return;
    syncPushToken(userId);
    const onVisible = () => {
      if (document.visibilityState === "visible") refreshPushToken();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [userId]);

  // PostHog: 초기화(키 없으면 무동작) → 로그인 사용자 연결/해제 → 화면 조회
  const { pathname } = useLocation();
  const matches = useMatches();
  useEffect(() => {
    initAnalytics();
  }, []);
  useEffect(() => {
    syncAnalyticsUser(userId ?? null);
  }, [userId]);
  useEffect(() => {
    trackPageview(toRoutePattern(matches[matches.length - 1]));
    // pathname이 바뀔 때만 (같은 화면의 재검증은 조회로 세지 않음)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // native(WebView)가 부르는 논리적 뒤로가기 — 결제·외부 URL로 돌아가는 뒤로가기를 막을 때,
  // Android 하드웨어 백에서 호출. 반환값 false면 탭 맨 위라 native 기본 동작(앱 종료 등). app/lib/go-back.ts
  const goBack = useGoBack();
  const goBackRef = useRef(goBack);
  goBackRef.current = goBack;
  // 화면이 바뀔 때마다 native에 "앱 안 기록이 있는지" 알림 → iOS 스와이프 켜기/끄기 판단
  const location = useLocation();
  useEffect(() => {
    postNavState({
      inAppHistory: hasInAppHistory(),
      isTabRoot: parentPathOf(location.pathname) === null,
      path: location.pathname,
    });
  }, [location.key]);
  useEffect(() => {
    const w = window as typeof window & { kendGoBack?: () => boolean };
    w.kendGoBack = () => goBackRef.current();
    return () => {
      delete w.kendGoBack;
    };
  }, []);

  const showBottomNav =
    pathname === "/stores" ||
    pathname === "/children" ||
    /^\/children\/\d+$/.test(pathname) ||
    pathname === "/likes" ||
    pathname === "/myPage";

  return (
    <div className="h-screen overflow-hidden">
      <OfflineBanner />
      <GlobalLoadingBar />
      <Outlet />
      {showBottomNav && <BottomNavigation />}
    </div>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let title = "문제가 발생했어요";
  let details = "일시적인 오류가 발생했어요. 잠시 후 다시 시도해주세요.";
  let stack: string | undefined;
  let is404 = false;

  // 404를 뺀 화면 오류는 PostHog에 기록
  useEffect(() => {
    if (isRouteErrorResponse(error) && error.status === 404) return;
    initAnalytics(); // App 밖에서 난 오류일 수 있어 여기서도 (중복 호출 무시됨)
    captureError(error, { source: "error_boundary" });
  }, [error]);

  if (isRouteErrorResponse(error)) {
    if (error.status === 404) {
      is404 = true;
      title = "페이지를 찾을 수 없어요";
      details = "요청하신 페이지가 존재하지 않아요.";
    } else {
      title = `오류가 발생했어요 (${error.status})`;
      details = error.statusText || details;
    }
  } else if (import.meta.env.DEV && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <main className="flex flex-col items-center justify-center h-screen px-6 text-center">
      <p className="text-6xl mb-4">{is404 ? "404" : "!"}</p>
      <h1 className="text-xl font-semibold mb-2">{title}</h1>
      <p className="text-sm text-gray-500 mb-8">{details}</p>
      <div className="flex gap-3">
        <a
          href="/"
          className="px-6 py-2.5 rounded-full border border-gray-300 text-sm"
        >
          홈으로
        </a>
        <button
          onClick={() => window.location.reload()}
          className="px-6 py-2.5 rounded-full bg-primary text-primary-foreground text-sm"
        >
          다시 시도
        </button>
      </div>
      {stack && (
        <pre className="mt-8 w-full max-w-lg p-4 overflow-x-auto text-left text-xs bg-gray-100 rounded-lg">
          <code>{stack}</code>
        </pre>
      )}
    </main>
  );
}
