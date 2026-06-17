// OTP 검증 공통 로직 (verify-otp / find-account 공용)
//
// phone_verifications 에서 최근 미사용 코드를 찾아 만료/시도횟수/일치를 검증하고,
// 성공 시 consumed 처리한다. 검증과 사용처리를 한 곳에 묶어, 비로그인 권한 작업
// (아이디/비번 찾기)에서도 "검증됐다는 증거" 없이 우회되는 일을 막는다.

const MAX_ATTEMPTS = 5;

export interface ConsumeResult {
  ok: boolean;
  error?: string;
}

// deno-lint-ignore no-explicit-any
export async function consumeOtp(
  supabase: any,
  e164: string,
  code: string,
  purpose: string,
): Promise<ConsumeResult> {
  const { data: rows, error: selectError } = await supabase
    .from("phone_verifications")
    .select("id, code, expires_at, attempts")
    .eq("phone", e164)
    .eq("purpose", purpose)
    .eq("consumed", false)
    .order("created_at", { ascending: false })
    .limit(1);

  if (selectError) throw selectError;

  const row = rows?.[0];
  if (!row) {
    return { ok: false, error: "인증번호를 다시 요청해주세요." };
  }

  if (new Date(row.expires_at).getTime() < Date.now()) {
    await supabase
      .from("phone_verifications")
      .update({ consumed: true })
      .eq("id", row.id);
    return { ok: false, error: "인증번호가 만료되었어요. 다시 요청해주세요." };
  }

  if (row.attempts >= MAX_ATTEMPTS) {
    await supabase
      .from("phone_verifications")
      .update({ consumed: true })
      .eq("id", row.id);
    return { ok: false, error: "인증 시도 횟수를 초과했어요. 다시 요청해주세요." };
  }

  if (row.code !== code) {
    await supabase
      .from("phone_verifications")
      .update({ attempts: row.attempts + 1 })
      .eq("id", row.id);
    const remaining = MAX_ATTEMPTS - (row.attempts + 1);
    return { ok: false, error: `인증번호가 일치하지 않아요. (남은 횟수 ${remaining}회)` };
  }

  const { error: consumeError } = await supabase
    .from("phone_verifications")
    .update({ consumed: true })
    .eq("id", row.id);

  if (consumeError) throw consumeError;

  return { ok: true };
}
