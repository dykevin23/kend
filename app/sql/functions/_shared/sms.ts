// SMS 발송 어댑터
//
// 벤더(Coolsms / NHN Cloud)가 아직 미정이므로, 발송 호출을 이 한 곳으로 격리한다.
// 벤더가 정해지면 해당 case 의 구현만 채우면 되고, 나머지 OTP 로직(send-otp / verify-otp)은
// 손대지 않는다.
//
// 환경변수:
//   SMS_PROVIDER   "coolsms" | "nhn" | "mock"(기본) — 발송 채널 선택
//   SMS_SENDER     발신번호 (사전 등록된 번호)
//   (coolsms)      COOLSMS_API_KEY, COOLSMS_API_SECRET
//   (nhn)          NHN_APP_KEY, NHN_SECRET_KEY, NHN_SEND_NO

export interface SmsMessage {
  to: string; // 수신번호 (정규화된 국내 형식, 01012345678)
  text: string;
}

export async function sendSms(message: SmsMessage): Promise<void> {
  const provider = Deno.env.get("SMS_PROVIDER") ?? "mock";

  switch (provider) {
    case "coolsms":
      return sendViaCoolsms(message);
    case "nhn":
      return sendViaNhn(message);
    case "mock":
    default:
      // 벤더 결정 전 개발/테스트용. 실제 발송 없이 로그만 남긴다.
      console.log(`[SMS:mock] to=${message.to} text=${message.text}`);
      return;
  }
}

// 벤더 결정 시 구현. 결정 전에는 호출 시 명시적으로 실패시켜 "조용한 미발송"을 방지한다.
function sendViaCoolsms(_message: SmsMessage): Promise<void> {
  throw new Error("Coolsms 발송 미구현 — 벤더 확정 후 연동 필요");
}

function sendViaNhn(_message: SmsMessage): Promise<void> {
  throw new Error("NHN Cloud 발송 미구현 — 벤더 확정 후 연동 필요");
}
