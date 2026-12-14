/**
 * 소셜 로그인 연결 보관·해제 (서버 전용 — secret 키 사용, 2026-12 apple-token.server 일반화)
 * 배경: app/features/auth/schema.ts socialAuthTokens 주석 참고
 *
 * 회원 탈퇴 시 해당 서비스와의 연결을 끊는다 (각 서비스 "연결된 서비스" 목록에서 KEND가 사라지도록)
 * - Apple: 저장한 refresh token 철회 (App Store 5.1.1)
 * - 네이버: 저장한 refresh token으로 새 access token을 받아 토큰 삭제(=연결 끊기)
 * - 카카오: Admin 키 + 카카오 회원번호로 연결 끊기 (토큰 저장 불필요)
 * 모두 결과만 돌려주고 예외는 던지지 않는다 — 연결 끊기 실패로 탈퇴가 막히면 안 되므로.
 *
 * 필요한 환경변수
 * - APPLE_CLIENT_ID / APPLE_CLIENT_SECRET (Supabase Apple provider와 같은 값, secret 만료 2027-05-09)
 * - NAVER_CLIENT_ID / NAVER_CLIENT_SECRET (네이버 로그인과 같은 값)
 * - KAKAO_ADMIN_KEY (카카오 개발자 콘솔 > 앱 키 > Admin 키)
 */
import { createClient, type User } from "@supabase/supabase-js";
import type { Database } from "database.types";

type Provider = "apple" | "naver";
export type UnlinkResult = "unlinked" | "not_linked" | "failed";

const adminClient = () =>
  createClient<Database>(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!);

/** 로그인 완료 시 refresh token 저장. 실패해도 로그인은 막지 않는다 */
export async function saveSocialRefreshToken(
  userId: string,
  provider: Provider,
  refreshToken: string
): Promise<void> {
  try {
    const { error } = await adminClient()
      .from("social_auth_tokens")
      .upsert(
        { user_id: userId, provider, refresh_token: refreshToken, updated_at: new Date().toISOString() },
        { onConflict: "user_id,provider" }
      );
    if (error) console.error(`[social-token] ${provider} save failed:`, error.message);
  } catch (e) {
    console.error(`[social-token] ${provider} save failed:`, e);
  }
}

const getRefreshToken = async (userId: string, provider: Provider) => {
  const { data } = await adminClient()
    .from("social_auth_tokens")
    .select("refresh_token")
    .eq("user_id", userId)
    .eq("provider", provider)
    .maybeSingle();
  return data?.refresh_token ?? null;
};

/** Apple 토큰 철회 */
export async function revokeApple(userId: string): Promise<UnlinkResult> {
  try {
    const token = await getRefreshToken(userId, "apple");
    if (!token) return "not_linked";

    const clientId = process.env.APPLE_CLIENT_ID;
    const clientSecret = process.env.APPLE_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      console.error("[social-token] apple revoke skipped: APPLE_CLIENT_ID/SECRET 없음");
      return "failed";
    }

    const res = await fetch("https://appleid.apple.com/auth/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        token,
        token_type_hint: "refresh_token",
      }),
    });
    if (!res.ok) {
      console.error("[social-token] apple revoke failed:", res.status, (await res.text()).slice(0, 200));
      return "failed";
    }
    return "unlinked";
  } catch (e) {
    console.error("[social-token] apple revoke failed:", e);
    return "failed";
  }
}

/** 네이버 연결 끊기 — refresh token → 새 access token → 토큰 삭제 요청 */
export async function unlinkNaver(userId: string): Promise<UnlinkResult> {
  try {
    const token = await getRefreshToken(userId, "naver");
    if (!token) return "not_linked";

    const clientId = process.env.NAVER_CLIENT_ID;
    const clientSecret = process.env.NAVER_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      console.error("[social-token] naver unlink skipped: NAVER_CLIENT_ID/SECRET 없음");
      return "failed";
    }

    const refreshed = await fetch(
      "https://nid.naver.com/oauth2.0/token?" +
        new URLSearchParams({
          grant_type: "refresh_token",
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: token,
        })
    ).then((res) => res.json());
    if (!refreshed.access_token) {
      console.error("[social-token] naver refresh failed:", refreshed.error ?? "no access_token");
      return "failed";
    }

    const deleted = await fetch(
      "https://nid.naver.com/oauth2.0/token?" +
        new URLSearchParams({
          grant_type: "delete",
          client_id: clientId,
          client_secret: clientSecret,
          access_token: refreshed.access_token,
          service_provider: "NAVER",
        })
    ).then((res) => res.json());
    if (deleted.result !== "success") {
      console.error("[social-token] naver delete failed:", deleted.error ?? deleted.result);
      return "failed";
    }
    return "unlinked";
  } catch (e) {
    console.error("[social-token] naver unlink failed:", e);
    return "failed";
  }
}

/** 카카오 연결 끊기 — Admin 키로 카카오 회원번호의 연결을 끊는다 */
export async function unlinkKakao(user: User): Promise<UnlinkResult> {
  try {
    const identity = user.identities?.find((item) => item.provider === "kakao");
    const kakaoId = identity?.identity_data?.provider_id ?? identity?.identity_data?.sub ?? identity?.id;
    if (!kakaoId) return "not_linked";

    const adminKey = process.env.KAKAO_ADMIN_KEY;
    if (!adminKey) {
      console.error("[social-token] kakao unlink skipped: KAKAO_ADMIN_KEY 없음");
      return "failed";
    }

    const res = await fetch("https://kapi.kakao.com/v1/user/unlink", {
      method: "POST",
      headers: {
        Authorization: `KakaoAK ${adminKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ target_id_type: "user_id", target_id: String(kakaoId) }),
    });
    if (!res.ok) {
      console.error("[social-token] kakao unlink failed:", res.status, (await res.text()).slice(0, 200));
      return "failed";
    }
    return "unlinked";
  } catch (e) {
    console.error("[social-token] kakao unlink failed:", e);
    return "failed";
  }
}
