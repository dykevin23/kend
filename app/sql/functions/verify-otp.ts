import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { normalizeKrPhone, toE164 } from "./_shared/phone.ts";
import { consumeOtp } from "./_shared/otp-verify.ts";

// OTP 검증 Edge Function (회원가입 휴대폰 인증 흐름용)
//
// 요청: POST { phone: string, code: string, purpose: "signup" | "find_id" | "find_password" }
// 응답: { success: true } | { error: string }
//
// 주의: 이 함수는 OTP 일치 여부만 책임진다. profiles.phone_verified 갱신은
//       인증 세션을 가진 앱 서버(action)에서 수행한다.
//       아이디/비번 찾기(find_id/find_password)는 비로그인 권한 작업이 필요하므로
//       검증+후속처리를 묶은 find-account 함수에서 다룬다.

const ALLOWED_PURPOSES = ["signup", "find_id", "find_password"];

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

    if (!localPhone || !ALLOWED_PURPOSES.includes(purpose) || !code) {
      return json({ error: "잘못된 요청입니다." }, 400);
    }

    const result = await consumeOtp(supabase, toE164(localPhone), code, purpose);
    if (!result.ok) {
      return json({ error: result.error }, 400);
    }

    return json({ success: true }, 200);
  } catch (error) {
    console.error("Error in verify-otp:", error);
    return json({ error: error.message ?? "검증 중 오류가 발생했습니다." }, 400);
  }
});

function json(payload: unknown, status: number): Response {
  return new Response(JSON.stringify(payload), {
    headers: { "Content-Type": "application/json" },
    status,
  });
}
