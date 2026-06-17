// OTP Edge Function 호출 래퍼 (서버 전용)
//
// send-otp / verify-otp Edge Function 을 앱 서버(action)에서 호출한다.
// create-naver-user 호출과 동일하게 SUPABASE_URL + ANON_KEY 로 functions/v1 엔드포인트를 친다.

export type OtpPurpose = "signup" | "find_id" | "find_password";

interface OtpResult {
  ok: boolean;
  error?: string;
  expiresInSec?: number;
}

async function callOtpFunction(
  name: "send-otp" | "verify-otp",
  payload: Record<string, unknown>,
): Promise<OtpResult> {
  try {
    const res = await fetch(
      `${process.env.SUPABASE_URL}/functions/v1/${name}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify(payload),
      },
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) {
      return { ok: false, error: data.error ?? "요청을 처리하지 못했어요." };
    }
    return { ok: true, expiresInSec: data.expiresInSec };
  } catch {
    return { ok: false, error: "네트워크 오류가 발생했어요. 잠시 후 다시 시도해주세요." };
  }
}

export function sendOtp(phone: string, purpose: OtpPurpose) {
  return callOtpFunction("send-otp", { phone, purpose });
}

// 미완성(미인증) 본인 계정 삭제 — 번호 중복으로 가입을 끝낼 수 없을 때 호출.
// 호출자 access_token 으로 본인을 식별하므로 토큰을 그대로 전달한다.
export async function deleteUnverifiedSelf(
  accessToken: string,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(
      `${process.env.SUPABASE_URL}/functions/v1/delete-self`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) {
      return { ok: false, error: data.error ?? "계정 정리에 실패했어요." };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "네트워크 오류가 발생했어요." };
  }
}

export function verifyOtp(phone: string, code: string, purpose: OtpPurpose) {
  return callOtpFunction("verify-otp", { phone, code, purpose });
}

// 아이디/비번 찾기: OTP 검증 + 계정 조회/재설정을 한 번에 처리하는 find-account 호출.
// 응답 형태가 용도별로 달라(아이디=계정정보, 비번=성공/소셜안내) 원본 데이터를 그대로 돌려준다.
export interface FindAccountResult {
  ok: boolean;
  error?: string;
  provider?: string; // 가입 경로 (email | google | kakao | apple | naver)
  email?: string; // find_id: 마스킹된 이메일
  social?: boolean; // find_password: 소셜 계정이라 재설정 불가
  success?: boolean; // find_password: 재설정 완료
}

export async function findAccount(payload: {
  phone: string;
  code: string;
  purpose: "find_id" | "find_password";
  newPassword?: string;
}): Promise<FindAccountResult> {
  try {
    const res = await fetch(
      `${process.env.SUPABASE_URL}/functions/v1/find-account`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify(payload),
      },
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) {
      return { ok: false, error: data.error ?? "요청을 처리하지 못했어요." };
    }
    return {
      ok: true,
      provider: data.provider,
      email: data.email,
      social: data.social,
      success: data.success,
    };
  } catch {
    return { ok: false, error: "네트워크 오류가 발생했어요. 잠시 후 다시 시도해주세요." };
  }
}
