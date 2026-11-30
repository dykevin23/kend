/**
 * 네이버 로그인 state(CSRF 방지) 쿠키
 * - naver-start가 무작위 state를 쿠키에 저장 → naver-complete가 네이버가 돌려준 state와 비교
 * - 다르면(다른 사람의 인증 결과를 밀어 넣는 공격 등) 로그인하지 않는다
 * - 네이버 로그인 경로에서만 보내고, 10분 뒤 만료, 쓰고 나면 지운다
 */
export const NAVER_STATE_COOKIE = "naver_oauth_state";
const COOKIE_PATH = "/auth/naver";
const MAX_AGE_SECONDS = 600;

// 로컬(http)에서도 동작하도록 https일 때만 Secure
const isHttps = (request: Request) =>
  new URL(request.url).protocol === "https:" ||
  request.headers.get("x-forwarded-proto") === "https";

export function naverStateCookie(request: Request, state: string): string {
  return [
    `${NAVER_STATE_COOKIE}=${encodeURIComponent(state)}`,
    `Path=${COOKIE_PATH}`,
    `Max-Age=${MAX_AGE_SECONDS}`,
    "HttpOnly",
    "SameSite=Lax",
    isHttps(request) ? "Secure" : "",
  ]
    .filter(Boolean)
    .join("; ");
}

export function clearNaverStateCookie(request: Request): string {
  return [
    `${NAVER_STATE_COOKIE}=`,
    `Path=${COOKIE_PATH}`,
    "Max-Age=0",
    "HttpOnly",
    "SameSite=Lax",
    isHttps(request) ? "Secure" : "",
  ]
    .filter(Boolean)
    .join("; ");
}

/** 요청 쿠키의 state와 네이버가 돌려준 state가 같은지 */
export function isValidNaverState(request: Request, state: string | null): boolean {
  if (!state) return false;
  const saved = (request.headers.get("cookie") ?? "")
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${NAVER_STATE_COOKIE}=`))
    ?.slice(NAVER_STATE_COOKIE.length + 1);
  return !!saved && decodeURIComponent(saved) === state;
}
