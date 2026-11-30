/**
 * Apple 로그인 토큰 보관·철회 (서버 전용 — secret 키 사용)
 * 배경: app/features/auth/schema.ts appleAuthTokens 주석 참고
 *
 * 필요한 환경변수 (Supabase Apple provider 설정과 같은 값)
 * - APPLE_CLIENT_ID: Services ID (웹 로그인용)
 * - APPLE_CLIENT_SECRET: Apple 키로 서명한 client secret JWT (만료 2027-05-09 — 재발급 시 Supabase와 함께 교체)
 */
import { createClient } from "@supabase/supabase-js";
import type { Database } from "database.types";

const adminClient = () =>
  createClient<Database>(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!);

/** Apple 로그인 완료 시 refresh token 저장. 실패해도 로그인은 막지 않는다 */
export async function saveAppleRefreshToken(userId: string, refreshToken: string): Promise<void> {
  try {
    const { error } = await adminClient()
      .from("apple_auth_tokens")
      .upsert({ user_id: userId, refresh_token: refreshToken, updated_at: new Date().toISOString() });
    if (error) console.error("[apple-token] save failed:", error.message);
  } catch (e) {
    console.error("[apple-token] save failed:", e);
  }
}

/**
 * 회원 탈퇴 직전: 저장된 Apple refresh token으로 Apple에 철회 요청.
 * 결과만 돌려주고 예외는 던지지 않는다 — 철회 실패로 탈퇴가 막히면 안 되므로.
 * 반환: "revoked" | "no_token"(Apple 로그인 아님·토큰 없음) | "failed"
 */
export async function revokeAppleToken(userId: string): Promise<"revoked" | "no_token" | "failed"> {
  try {
    const { data } = await adminClient()
      .from("apple_auth_tokens")
      .select("refresh_token")
      .eq("user_id", userId)
      .maybeSingle();
    if (!data?.refresh_token) return "no_token";

    const clientId = process.env.APPLE_CLIENT_ID;
    const clientSecret = process.env.APPLE_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      console.error("[apple-token] revoke skipped: APPLE_CLIENT_ID/SECRET 없음");
      return "failed";
    }

    const res = await fetch("https://appleid.apple.com/auth/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        token: data.refresh_token,
        token_type_hint: "refresh_token",
      }),
    });
    if (!res.ok) {
      console.error("[apple-token] revoke failed:", res.status, (await res.text()).slice(0, 200));
      return "failed";
    }
    return "revoked";
  } catch (e) {
    console.error("[apple-token] revoke failed:", e);
    return "failed";
  }
}
