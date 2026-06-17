import { useEffect, useRef, useState } from "react";
import { Form, Link, useActionData, useNavigation } from "react-router";
import TextField from "~/common/components/text-field";
import { Button } from "~/common/components/ui/button";
import { normalizeKrPhone } from "~/lib/phone";
import { providerLabel } from "../provider-label";
import {
  AuthShell,
  ErrorBox,
  ResendForm,
  SubmitButton,
} from "../components/auth-flow-ui";
import { sendOtp, findAccount } from "../otp.server";
import type { Route } from "./+types/find-id-page";

// 아이디 찾기 (비로그인)
//   intent=send   → 번호로 OTP 발송 (purpose=find_id)
//   intent=verify → OTP 검증 + 계정 조회 → 가입 경로/이메일 안내

const CODE_TTL_SEC = 180;

export async function action({ request }: Route.ActionArgs) {
  const formData = await request.formData();
  const intent = formData.get("intent")?.toString();
  const localPhone = normalizeKrPhone(formData.get("phone")?.toString() ?? "");

  if (!localPhone) return { error: "올바른 휴대폰번호를 입력해주세요." };

  if (intent === "send") {
    const result = await sendOtp(localPhone, "find_id");
    if (!result.ok) return { error: result.error };
    return { sent: true, phone: localPhone };
  }

  if (intent === "verify") {
    const code = formData.get("code")?.toString().trim() ?? "";
    if (!code) return { error: "인증번호를 입력해주세요.", sent: true, phone: localPhone };

    const result = await findAccount({ phone: localPhone, code, purpose: "find_id" });
    if (!result.ok) return { error: result.error, sent: true, phone: localPhone };

    return {
      sent: true,
      phone: localPhone,
      found: { provider: result.provider, email: result.email },
    };
  }

  return { error: "잘못된 요청입니다." };
}

export default function FindIdPage() {
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const submitting = navigation.state === "submitting";

  const sent = actionData?.sent === true;
  const phone = actionData?.phone ?? "";
  const found = actionData?.found;

  const [remaining, setRemaining] = useState(0);
  const startedRef = useRef(false);
  useEffect(() => {
    if (sent && !found && !startedRef.current) {
      startedRef.current = true;
      setRemaining(CODE_TTL_SEC);
    }
    if (!sent) startedRef.current = false;
  }, [sent, found]);
  useEffect(() => {
    if (remaining <= 0) return;
    const t = setInterval(() => setRemaining((r) => r - 1), 1000);
    return () => clearInterval(t);
  }, [remaining]);
  const mmss = `${String(Math.floor(remaining / 60)).padStart(2, "0")}:${String(
    remaining % 60
  ).padStart(2, "0")}`;

  return (
    <AuthShell title="아이디 찾기" subtitle="가입 시 인증한 휴대폰 번호로 찾을 수 있어요.">
      {/* 결과 안내 */}
      {found ? (
        <div className="flex flex-col gap-6 self-stretch">
          <div className="flex flex-col gap-2 px-4 py-5 rounded-lg bg-white">
            {found.provider === "email" ? (
              <span className="text-base">
                <b>{found.email}</b> 으로 가입되어 있어요.
              </span>
            ) : (
              <span className="text-base">
                <b>{providerLabel(found.provider)}</b> 로 가입하셨어요.
              </span>
            )}
          </div>
          <Link to="/auth/login">
            <Button variant="secondary" className="w-full h-14 rounded-full text-base">
              로그인하러 가기
            </Button>
          </Link>
        </div>
      ) : !sent ? (
        <Form method="post" className="flex flex-col gap-6 self-stretch">
          <input type="hidden" name="intent" value="send" />
          <TextField label="휴대폰 번호" name="phone" type="tel" id="phone" placeholder="010-1234-5678" required />
          {actionData?.error && <ErrorBox message={actionData.error} />}
          <SubmitButton submitting={submitting} label="인증번호 받기" loadingLabel="발송 중..." />
        </Form>
      ) : (
        <>
          <Form method="post" className="flex flex-col gap-6 self-stretch">
            <input type="hidden" name="intent" value="verify" />
            <input type="hidden" name="phone" value={phone} />
            <div className="flex flex-col gap-1">
              <TextField label="인증번호" name="code" type="text" inputMode="numeric" id="code" placeholder="6자리 숫자" maxLength={6} required />
              <span className="px-4 text-sm text-secondary">
                {remaining > 0 ? `남은 시간 ${mmss}` : "인증번호가 만료되었어요. 다시 받아주세요."}
              </span>
            </div>
            {actionData?.error && <ErrorBox message={actionData.error} />}
            <SubmitButton submitting={submitting} disabled={remaining <= 0} label="확인" loadingLabel="확인 중..." />
          </Form>
          <ResendForm phone={phone} submitting={submitting} />
        </>
      )}
    </AuthShell>
  );
}
