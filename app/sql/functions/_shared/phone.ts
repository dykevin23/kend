// 휴대폰번호 정규화/검증 유틸 (send-otp / verify-otp 공용)

/**
 * 입력된 휴대폰번호를 국내 표준 형식(01012345678)으로 정규화한다.
 * 허용 입력 예: "010-1234-5678", "+821012345678", "01012345678"
 * 유효하지 않으면 null 반환.
 */
export function normalizeKrPhone(input: string): string | null {
  const digits = input.replace(/[^\d]/g, "");

  // +8210... → 0210... 형태로 들어온 국가코드 제거
  let local = digits;
  if (local.startsWith("82")) {
    local = "0" + local.slice(2);
  }

  // 휴대폰: 010/011/016/017/018/019 로 시작하는 10~11자리
  if (/^01[016789]\d{7,8}$/.test(local)) {
    return local;
  }
  return null;
}

/** DB/표시에 쓰는 E.164 형식(+8210...)으로 변환. 입력은 정규화된 국내 형식. */
export function toE164(localPhone: string): string {
  return "+82" + localPhone.slice(1);
}
