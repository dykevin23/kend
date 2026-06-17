// 가입 경로(provider) → 사용자 표시 라벨
const LABELS: Record<string, string> = {
  email: "이메일",
  google: "구글",
  kakao: "카카오",
  apple: "애플",
  naver: "네이버",
};

export function providerLabel(provider?: string): string {
  if (!provider) return "소셜";
  return LABELS[provider] ?? provider;
}
