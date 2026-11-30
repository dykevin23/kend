import { redirect } from "react-router";
import type { Route } from "./+types/naver-start-page";
import { naverStateCookie } from "../naver-state";

// 네이버 로그인 시작 — state를 쿠키에 저장해 두고, 돌아올 때(naver-complete) 비교한다 (CSRF 방지).
// 예전엔 state를 만들기만 하고 저장하지 않아 비교가 불가능했다.
export const loader = async ({ request }: Route.LoaderArgs) => {
  const redirectTo = `${process.env.REDIRECT_LOGIN_URL}/auth/naver/complete`;
  const state = crypto.randomUUID();
  const naverAuthUrl = new URL("https://nid.naver.com/oauth2.0/authorize");
  naverAuthUrl.searchParams.set("response_type", "code");
  naverAuthUrl.searchParams.set("client_id", process.env.NAVER_CLIENT_ID!);
  naverAuthUrl.searchParams.set("redirect_uri", redirectTo);
  naverAuthUrl.searchParams.set("state", state);

  return redirect(naverAuthUrl.toString(), {
    headers: { "Set-Cookie": naverStateCookie(request, state) },
  });
};
