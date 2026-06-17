import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { sendSms } from "./_shared/sms.ts";
import { normalizeKrPhone, toE164 } from "./_shared/phone.ts";

// OTP 발송 Edge Function
//
// 요청: POST { phone: string, purpose: "signup" | "find_id" | "find_password" }
// 응답: { success: true, expiresInSec: number } | { error: string }
//
// 정책:
//   - 코드 6자리, 만료 3분
//   - 재발송 최소 간격 30초
//   - 동일 번호 시간당 최대 5회
//   - service_role 로 phone_verifications 테이블에 기록 (RLS 우회)

const ALLOWED_PURPOSES = ["signup", "find_id", "find_password"];

const CODE_TTL_SEC = 180; // 3분
const RESEND_INTERVAL_SEC = 30; // 재발송 최소 간격
const HOURLY_LIMIT = 5; // 시간당 최대 발송 횟수

function generateCode(): string {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return (buf[0] % 1_000_000).toString().padStart(6, "0");
}

serve(async (req) => {
  try {
    const supabase = createClient(
      Deno.env.get("PROJECT_URL"),
      Deno.env.get("SERVICE_ROLE_KEY"),
    );

    const body = await req.json().catch(() => ({}));
    const purpose = body.purpose;
    const localPhone = normalizeKrPhone(body.phone ?? "");

    if (!localPhone) {
      return json({ error: "올바른 휴대폰번호를 입력해주세요." }, 400);
    }
    if (!ALLOWED_PURPOSES.includes(purpose)) {
      return json({ error: "잘못된 요청입니다." }, 400);
    }

    const e164 = toE164(localPhone);
    const now = Date.now();

    // rate limit 판단을 위해 최근 1시간 발송 이력 조회
    const oneHourAgo = new Date(now - 3600_000).toISOString();
    const { data: recent, error: recentError } = await supabase
      .from("phone_verifications")
      .select("created_at")
      .eq("phone", e164)
      .eq("purpose", purpose)
      .gte("created_at", oneHourAgo)
      .order("created_at", { ascending: false });

    if (recentError) throw recentError;

    if (recent && recent.length >= HOURLY_LIMIT) {
      return json(
        { error: "잠시 후 다시 시도해주세요. (시간당 발송 한도 초과)" },
        429,
      );
    }
    if (recent && recent.length > 0) {
      const lastSentMs = new Date(recent[0].created_at).getTime();
      if (now - lastSentMs < RESEND_INTERVAL_SEC * 1000) {
        return json(
          { error: `잠시 후 다시 시도해주세요. (${RESEND_INTERVAL_SEC}초 간격)` },
          429,
        );
      }
    }

    const code = generateCode();
    const expiresAt = new Date(now + CODE_TTL_SEC * 1000).toISOString();

    const { error: insertError } = await supabase
      .from("phone_verifications")
      .insert({ phone: e164, code, purpose, expires_at: expiresAt });

    if (insertError) throw insertError;

    await sendSms({
      to: localPhone,
      text: `[KEND] 인증번호 ${code} (3분 내 입력)`,
    });

    return json({ success: true, expiresInSec: CODE_TTL_SEC }, 200);
  } catch (error) {
    console.error("Error in send-otp:", error);
    return json({ error: error.message ?? "발송 중 오류가 발생했습니다." }, 400);
  }
});

function json(payload: unknown, status: number): Response {
  return new Response(JSON.stringify(payload), {
    headers: { "Content-Type": "application/json" },
    status,
  });
}
