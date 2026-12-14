import type { Route } from "./+types/naver-callback-page";
import { redirect } from "react-router";
import { useEffect } from "react";
import { makeSSRClient } from "~/supa-client";
import { trackAuthCompleted } from "~/lib/analytics.server";
import { saveSocialRefreshToken } from "../social-tokens.server";
import { clearNaverRefreshCookie, readNaverRefreshCookie } from "../naver-state";

export const loader = async ({ request }: Route.LoaderArgs) => {
  const url = new URL(request.url);
  const accessToken = url.searchParams.get("access_token");
  const refreshToken = url.searchParams.get("refresh_token");

  if (accessToken && refreshToken) {
    const { client, headers } = makeSSRClient(request);
    const { data: sessionData, error } = await client.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });

    if (error) {
      console.error("Session set error:", error);
    } else {
      trackAuthCompleted(request, sessionData.user, "naver");
      // 탈퇴 시 네이버 연결 끊기용 토큰 저장 (naver-complete가 쿠키로 넘김)
      const naverRefreshToken = readNaverRefreshCookie(request);
      if (naverRefreshToken && sessionData.user) {
        await saveSocialRefreshToken(sessionData.user.id, "naver", naverRefreshToken);
      }
    }
    headers.append("Set-Cookie", clearNaverRefreshCookie(request));

    // 세션 설정 후 홈으로 redirect
    return redirect("/stores", { headers });
  }
};

export default function NaverCallbackPage() {
  useEffect(() => {
    if (window.location.hash.startsWith("#access_token")) {
      if (typeof window === "undefined") return;
      const hash = window.location.hash.substring(1);
      const params = new URLSearchParams(hash);
      const query = params.toString();
      window.location.replace(`/auth/naver/callback?${query}`);
    }
  }, []);
  return <></>;
}
