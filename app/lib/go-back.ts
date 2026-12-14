/**
 * 논리적 뒤로가기 (2026-12)
 *
 * 문제: 결제(Toss·카드사)나 외부 화면을 다녀오면 WebView 방문 기록의 바로 뒤가 이미 끝난 결제창이라,
 *   뒤로가기(헤더 버튼·스와이프)가 막혀 화면에 갇혔다. 푸시 알림으로 앱을 열어 바로 상세 화면에 들어온 경우도
 *   뒤로 갈 기록이 없다.
 * 해결: 앱 안 기록이 있으면 한 칸 뒤로, 없으면(React Router history.state.idx === 0 — 새 문서로 들어온 첫 화면)
 *   이 화면의 "상위 화면"으로 replace 이동한다.
 *
 * native 계약 — window.kendGoBack(): boolean
 *   - true : kend가 처리함(한 칸 뒤로 또는 상위 화면으로 이동)
 *   - false: 하단 탭 맨 위 화면이라 갈 곳 없음 → native가 기본 동작(Android 앱 종료 등)
 *   native는 (1) iOS 스와이프·Android 백이 결제·외부 URL로 돌아가려 해서 취소할 때,
 *   (2) Android 하드웨어 백에서 이 함수를 부른다.
 */

/** 하단 탭 맨 위 화면 — 여기서는 더 갈 상위 화면이 없다 */
export const TAB_ROOTS = ["/stores", "/children", "/likes", "/myPage"];

const HOME = "/stores";

/** 지금 화면의 상위 화면 (탭 맨 위면 null) */
export const parentPathOf = (pathname: string): string | null => {
  const path = pathname.replace(/\/+$/, "") || "/";
  // 하단 탭 화면(자녀 상세 /children/{번호} 포함 — 하단 탭이 보이는 화면)
  if (TAB_ROOTS.includes(path) || /^\/children\/\d+$/.test(path)) return null;

  const rules: [RegExp, string | ((m: RegExpMatchArray) => string)][] = [
    [/^\/stores\/[^/]+$/, "/stores"],
    [/^\/products\/[^/]+$/, HOME],
    [/^\/carts$/, HOME],
    [/^\/search$/, HOME],
    [/^\/notifications$/, HOME],
    [/^\/payments\//, HOME],
    [/^\/orders\/complete\//, HOME],
    [/^\/orders$/, "/myPage"],
    [/^\/orders\/[^/]+$/, "/orders"],
    [/^\/children\/submit$/, "/children"],
    [/^\/children\/([^/]+)\/(edit|growth)$/, (m) => `/children/${m[1]}`],
    [/^\/children\/[^/]+$/, "/children"],
    [/^\/myPage\/inquiries\/(new|[^/]+)$/, "/myPage/inquiries"],
    [/^\/myPage\/profile\/edit$/, "/myPage"],
    [/^\/myPage\/[^/]+$/, "/myPage"],
  ];
  for (const [pattern, target] of rules) {
    const match = path.match(pattern);
    if (match) return typeof target === "string" ? target : target(match);
  }
  return HOME;
};

/** 이 문서 안에서 앱이 쌓은 방문 기록이 있는지 (React Router가 history.state.idx에 순번을 남긴다) */
export const hasInAppHistory = () => {
  if (typeof window === "undefined") return false;
  const idx = (window.history.state as { idx?: number } | null)?.idx;
  return typeof idx === "number" && idx > 0;
};
