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
import type { Route } from "./+types/find-password-page";

// 비밀번호 찾기 (비로그인)
//   intent=send   → 번호로 OTP 발송 (purpose=find_password)
//   intent=verify → OTP 검증 + (이메일 가입자면) 새 비밀번호 설정
//                   소셜 가입자는 비밀번호가 없어 재설정 불가 → 안내

const CODE_TTL_SEC = 180;
const MIN_PASSWORD_LEN = 6;

type ActionData = {
  error?: string;
  sent?: boolean;
  phone?: string;
  success?: boolean;
  social?: boolean;
  provider?: string;
};

export async function action({ request }: Route.ActionArgs): Promise<ActionData> {
  const formData = await request.formData();
  const intent = formData.get("intent")?.toString();
  const localPhone = normalizeKrPhone(formData.get("phone")?.toString() ?? "");

  if (!localPhone) return { error: "올바른 휴대폰번호를 입력해주세요." };

  if (intent === "send") {
    const result = await sendOtp(localPhone, "find_password");
    if (!result.ok) return { error: result.error };
    return { sent: true, phone: localPhone };
  }

  if (intent === "verify") {
    const code = formData.get("code")?.toString().trim() ?? "";
    const newPassword = formData.get("newPassword")?.toString() ?? "";
    const confirm = formData.get("passwordConfirm")?.toString() ?? "";

    const base = { sent: true, phone: localPhone };
    if (!code) return { ...base, error: "인증번호를 입력해주세요." };
    if (newPassword.length < MIN_PASSWORD_LEN)
      return { ...base, error: `비밀번호는 최소 ${MIN_PASSWORD_LEN}자 이상이어야 해요.` };
    if (newPassword !== confirm)
      return { ...base, error: "비밀번호가 일치하지 않아요." };

    const result = await findAccount({
      phone: localPhone,
      code,
      purpose: "find_password",
      newPassword,
    });
    if (!result.ok) return { ...base, error: result.error };

    if (result.social) {
      return { ...base, social: true, provider: result.provider };
    }
    return { ...base, success: true };
  }

  return { error: "잘못된 요청입니다." };
}

export default function FindPasswordPage() {
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const submitting = navigation.state === "submitting";

  const sent = actionData?.sent === true;
  const phone = actionData?.phone ?? "";
  const done = actionData?.success || actionData?.social;

  const [remaining, setRemaining] = useState(0);
  const startedRef = useRef(false);
  useEffect(() => {
    if (sent && !done && !startedRef.current) {
      startedRef.current = true;
      setRemaining(CODE_TTL_SEC);
    }
    if (!sent) startedRef.current = false;
  }, [sent, done]);
  useEffect(() => {
    if (remaining <= 0) return;
    const t = setInterval(() => setRemaining((r) => r - 1), 1000);
    return () => clearInterval(t);
  }, [remaining]);
  const mmss = `${String(Math.floor(remaining / 60)).padStart(2, "0")}:${String(
    remaining % 60
  ).padStart(2, "0")}`;

  return (
    <AuthShell title="비밀번호 찾기" subtitle="가입 시 인증한 휴대폰 번호로 재설정할 수 있어요.">
      {/* 결과 안내 */}
      {actionData?.success ? (
        <ResultBox
          message="비밀번호가 변경되었어요. 새 비밀번호로 로그인해주세요."
        />
      ) : actionData?.social ? (
        <ResultBox
          message={`${providerLabel(actionData.provider)} 로 가입한 계정이에요. 비밀번호가 없으니 ${providerLabel(actionData.provider)} 로그인을 이용해주세요.`}
        />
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
            <TextField label="새 비밀번호" name="newPassword" type="password" id="newPassword" placeholder="6자 이상" required />
            <TextField label="새 비밀번호 확인" name="passwordConfirm" type="password" id="passwordConfirm" required />
            {actionData?.error && <ErrorBox message={actionData.error} />}
            <SubmitButton submitting={submitting} disabled={remaining <= 0} label="비밀번호 변경" loadingLabel="변경 중..." />
          </Form>
          <ResendForm phone={phone} submitting={submitting} />
        </>
      )}
    </AuthShell>
  );
}

function ResultBox({ message }: { message: string }) {
  return (
    <div className="flex flex-col gap-6 self-stretch">
      <div className="flex flex-col gap-2 px-4 py-5 rounded-lg bg-white">
        <span className="text-base leading-[150%]">{message}</span>
      </div>
      <Link to="/auth/login">
        <Button variant="secondary" className="w-full h-14 rounded-full text-base">
          로그인하러 가기
        </Button>
      </Link>
    </div>
  );
}
