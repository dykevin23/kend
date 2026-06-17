// 휴대폰번호 정규화/검증 유틸 (앱 서버/클라이언트 공용)
// Edge Function 쪽 _shared/phone.ts 와 동일한 규칙. (Deno/앱 모듈 경로가 달라 분리 유지)

/**
 * 입력된 휴대폰번호를 국내 표준 형식(01012345678)으로 정규화한다.
 * 유효하지 않으면 null 반환.
 */
export function normalizeKrPhone(input: string): string | null {
  const digits = input.replace(/[^\d]/g, "");

  let local = digits;
  if (local.startsWith("82")) {
    local = "0" + local.slice(2);
  }

  if (/^01[016789]\d{7,8}$/.test(local)) {
    return local;
  }
  return null;
}

/** DB/표시에 쓰는 E.164 형식(+8210...)으로 변환. 입력은 정규화된 국내 형식. */
export function toE164(localPhone: string): string {
  return "+82" + localPhone.slice(1);
}
