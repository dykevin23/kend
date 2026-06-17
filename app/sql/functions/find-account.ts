import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { normalizeKrPhone, toE164 } from "./_shared/phone.ts";
import { consumeOtp } from "./_shared/otp-verify.ts";

// 아이디/비밀번호 찾기 Edge Function (비로그인)
//
// OTP 검증과 권한 작업(계정 조회 / 비밀번호 재설정)을 한 번에 묶어 처리한다.
// 비로그인 상태이므로 service_role 로 동작하며, OTP 검증을 통과한 경우에만 정보를 노출한다.
//
// 요청:
//   find_id:       POST { phone, code, purpose: "find_id" }
//   find_password: POST { phone, code, purpose: "find_password", newPassword }
// 응답:
//   find_id:       { provider, email }            (email 은 마스킹)
//   find_password: { success: true } 또는 { social: true, provider }  (소셜은 재설정 불가)
//   공통 실패:      { error }

const MIN_PASSWORD_LEN = 6;

serve(async (req) => {
  try {
    const supabase = createClient(
      Deno.env.get("PROJECT_URL"),
      Deno.env.get("SERVICE_ROLE_KEY"),
    );

    const body = await req.json().catch(() => ({}));
    const purpose = body.purpose;
    const code = (body.code ?? "").toString().trim();
    const localPhone = normalizeKrPhone(body.phone ?? "");

    if (
      !localPhone ||
      !code ||
      (purpose !== "find_id" && purpose !== "find_password")
    ) {
      return json({ error: "잘못된 요청입니다." }, 400);
    }

    const e164 = toE164(localPhone);

    // 1) OTP 검증 (성공 시 consume)
    const verify = await consumeOtp(supabase, e164, code, purpose);
    if (!verify.ok) {
      return json({ error: verify.error }, 400);
    }

    // 2) 휴대폰번호로 본인 프로필 → auth 사용자 조회
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("profile_id")
      .eq("phone", e164)
      .maybeSingle();

    if (profileError) throw profileError;
    if (!profile) {
      return json({ error: "해당 번호로 가입된 계정이 없어요." }, 404);
    }

    const { data: userData, error: userError } =
      await supabase.auth.admin.getUserById(profile.profile_id);
    if (userError) throw userError;
    const user = userData.user;

    const { label: provider, isSocial } = resolveProvider(user);

    // 3) 용도별 처리
    if (purpose === "find_id") {
      return json({ provider, email: maskEmail(user.email) }, 200);
    }

    // find_password
    if (isSocial) {
      // 소셜 계정은 비밀번호가 없음 → 재설정 불가, 안내만
      return json({ social: true, provider }, 200);
    }

    const newPassword = (body.newPassword ?? "").toString();
    if (newPassword.length < MIN_PASSWORD_LEN) {
      return json(
        { error: `비밀번호는 최소 ${MIN_PASSWORD_LEN}자 이상이어야 해요.` },
        400,
      );
    }

    const { error: updateError } = await supabase.auth.admin.updateUserById(
      profile.profile_id,
      { password: newPassword },
    );
    if (updateError) throw updateError;

    return json({ success: true }, 200);
  } catch (error) {
    console.error("Error in find-account:", error);
    return json({ error: error.message ?? "처리 중 오류가 발생했습니다." }, 400);
  }
});

// 가입 경로 판별.
// - 이메일 가입: app_metadata.provider === "email"
// - 네이버: create-naver-user 가 admin.createUser(email)로 만들어 app provider 는 "email"
//   이지만 user_metadata.provider === "naver" → 소셜로 취급 (비밀번호 없음)
// - 그 외(google/kakao/apple): app_metadata.provider 가 해당 값
// deno-lint-ignore no-explicit-any
function resolveProvider(user: any): { label: string; isSocial: boolean } {
  const appProvider = user?.app_metadata?.provider ?? "email";
  const userProvider = user?.user_metadata?.provider;

  if (userProvider === "naver") return { label: "naver", isSocial: true };
  if (appProvider !== "email") return { label: appProvider, isSocial: true };
  return { label: "email", isSocial: false };
}

function maskEmail(email?: string | null): string {
  if (!email) return "";
  const [local, domain] = email.split("@");
  if (!domain) return email;
  const head = local.slice(0, Math.min(2, local.length));
  return `${head}${"*".repeat(Math.max(local.length - 2, 1))}@${domain}`;
}

function json(payload: unknown, status: number): Response {
  return new Response(JSON.stringify(payload), {
    headers: { "Content-Type": "application/json" },
    status,
  });
}
