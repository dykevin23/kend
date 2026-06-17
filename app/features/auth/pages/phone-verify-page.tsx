import { useEffect, useRef, useState } from "react";
import {
  Form,
  redirect,
  useActionData,
  useNavigation,
  useSubmit,
} from "react-router";
import TextField from "~/common/components/text-field";
import { Button } from "~/common/components/ui/button";
import { cn } from "~/lib/utils";
import { useAlert } from "~/hooks/useAlert";
import { makeSSRClient } from "~/supa-client";
import { getAuthGateStatus } from "~/features/users/queries";
import { normalizeKrPhone, toE164 } from "~/lib/phone";
import { sendOtp, verifyOtp, deleteUnverifiedSelf } from "../otp.server";
import type { Route } from "./+types/phone-verify-page";

// 휴대폰 인증 페이지 (회원가입/기존회원 게이트 흐름의 1단계)
//
// loader: 인증 필요. 이미 인증 완료면 다음 단계로 보냄.
// action:
//   intent=send   → 번호로 OTP 발송
//   intent=verify → 코드 검증 후 profiles.phone / phone_verified 갱신 → /auth/profile-setup

const CODE_TTL_SEC = 180;

export const loader = async ({ request }: Route.LoaderArgs) => {
  const { client } = makeSSRClient(request);
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return redirect("/auth/login");

  const gate = await getAuthGateStatus(client, user.id);
  if (gate.phoneVerified) {
    // 이미 인증됨 → 추가정보 미완이면 setup, 완료면 홈
    return redirect(gate.profileCompleted ? "/" : "/auth/profile-setup");
  }
  return null;
};

export async function action({ request }: Route.ActionArgs) {
  const { client, headers } = makeSSRClient(request);
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return redirect("/auth/login");

  const formData = await request.formData();
  const intent = formData.get("intent")?.toString();

  // 번호 중복 안내 후 사용자가 "로그인하러 가기"를 누른 경우:
  // 미완성(미인증) 계정을 정리하고 로그아웃 → 로그인으로.
  if (intent === "abandon") {
    const {
      data: { session },
    } = await client.auth.getSession();
    if (session?.access_token) {
      await deleteUnverifiedSelf(session.access_token);
    }
    await client.auth.signOut();
    return redirect("/auth/login", { headers });
  }

  const localPhone = normalizeKrPhone(formData.get("phone")?.toString() ?? "");

  if (!localPhone) {
    return { error: "올바른 휴대폰번호를 입력해주세요." };
  }

  if (intent === "send") {
    const result = await sendOtp(localPhone, "signup");
    if (!result.ok) return { error: result.error };
    return { sent: true, phone: localPhone };
  }

  if (intent === "verify") {
    const code = formData.get("code")?.toString().trim() ?? "";
    if (!code) return { error: "인증번호를 입력해주세요.", sent: true, phone: localPhone };

    const result = await verifyOtp(localPhone, code, "signup");
    if (!result.ok) return { error: result.error, sent: true, phone: localPhone };

    // 검증 성공 → 인증 세션으로 본인 프로필에 휴대폰/인증상태 기록
    const { error: updateError } = await client
      .from("profiles")
      .update({
        phone: toE164(localPhone),
        phone_verified: true,
        phone_verified_at: new Date().toISOString(),
      })
      .eq("profile_id", user.id);

    if (updateError) {
      // UNIQUE 위반(23505) = 이미 다른 계정이 인증에 사용 중인 번호.
      // 삭제하지 않고 먼저 안내 화면을 띄운다. (정리는 사용자가 "로그인하러 가기" → intent=abandon)
      if (updateError.code === "23505") {
        return { phoneTaken: true };
      }
      return { error: "인증 처리 중 오류가 발생했어요. 다시 시도해주세요.", sent: true, phone: localPhone };
    }

    return redirect("/auth/profile-setup", { headers });
  }

  return { error: "잘못된 요청입니다." };
}

export default function PhoneVerifyPage() {
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const submitting = navigation.state === "submitting";

  const submit = useSubmit();
  const { alert } = useAlert();

  const sent = actionData?.sent === true;
  const phone = actionData?.phone ?? "";
  const phoneTaken = actionData?.phoneTaken === true;

  // 번호 중복 시 모달로 안내 → 확인 누르면 미완성 계정 정리(abandon) 후 로그인 이동
  useEffect(() => {
    if (!phoneTaken) return;
    alert({
      title: "이미 사용 중인 번호예요",
      message:
        "이미 다른 계정에서 사용 중인 휴대폰 번호예요. 기존 계정으로 로그인하거나 아이디/비밀번호 찾기를 이용해주세요.",
      primaryButton: {
        label: "로그인하러 가기",
        onClick: () => submit({ intent: "abandon" }, { method: "post" }),
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phoneTaken]);

  // 만료 타이머 (코드 발송 후 카운트다운)
  const [remaining, setRemaining] = useState(0);
  const startedRef = useRef(false);

  useEffect(() => {
    if (sent && !startedRef.current) {
      startedRef.current = true;
      setRemaining(CODE_TTL_SEC);
    }
    if (!sent) startedRef.current = false;
  }, [sent]);

  useEffect(() => {
    if (remaining <= 0) return;
    const t = setInterval(() => setRemaining((r) => r - 1), 1000);
    return () => clearInterval(t);
  }, [remaining]);

  const mmss = `${String(Math.floor(remaining / 60)).padStart(2, "0")}:${String(
    remaining % 60
  ).padStart(2, "0")}`;

  return (
    <div
      className="flex flex-col min-h-screen bg-primary/50"
      style={{
        paddingTop: "max(3.125rem, var(--safe-area-inset-top))",
        paddingBottom: "max(1.5rem, var(--safe-area-inset-bottom))",
      }}
    >
      <div className="flex w-full flex-col items-center gap-4 px-6">
        <span className="text-center font-arimo text-[40px] font-bold italic leading-[100%] text-secondary">
          KEND
        </span>
      </div>

      <div className="flex w-full flex-col items-start gap-8 pt-10 px-6 flex-1">
        <div className="flex flex-col gap-2 self-stretch">
          <span className="text-xl leading-[130%] tracking-[-0.4px] text-secondary text-center">
            휴대폰 인증
          </span>
          <span className="text-sm leading-[140%] text-center text-muted-foreground">
            서비스 이용을 위해 휴대폰 인증이 필요해요.
          </span>
        </div>

        {/* 번호 발송 단계 */}
        {!sent && (
          <Form method="post" className="flex flex-col gap-6 self-stretch">
            <input type="hidden" name="intent" value="send" />
            <TextField
              label="휴대폰 번호"
              name="phone"
              type="tel"
              id="phone"
              placeholder="010-1234-5678"
              required
            />
            {actionData?.error && <ErrorBox message={actionData.error} />}
            <Button
              type="submit"
              variant="secondary"
              disabled={submitting}
              className={cn(
                "w-full h-14 rounded-full text-base",
                submitting && "opacity-60"
              )}
            >
              {submitting ? "발송 중..." : "인증번호 받기"}
            </Button>
          </Form>
        )}

        {/* 코드 검증 단계 */}
        {sent && (
          <Form method="post" className="flex flex-col gap-6 self-stretch">
            <input type="hidden" name="intent" value="verify" />
            <input type="hidden" name="phone" value={phone} />
            <div className="flex flex-col gap-1">
              <TextField
                label="인증번호"
                name="code"
                type="text"
                inputMode="numeric"
                id="code"
                placeholder="6자리 숫자"
                maxLength={6}
                required
              />
              <span className="px-4 text-sm text-secondary">
                {remaining > 0 ? `남은 시간 ${mmss}` : "인증번호가 만료되었어요. 다시 받아주세요."}
              </span>
            </div>
            {actionData?.error && <ErrorBox message={actionData.error} />}
            <Button
              type="submit"
              variant="secondary"
              disabled={submitting || remaining <= 0}
              className={cn(
                "w-full h-14 rounded-full text-base",
                (submitting || remaining <= 0) && "opacity-60"
              )}
            >
              {submitting ? "확인 중..." : "확인"}
            </Button>
          </Form>
        )}

        {/* 재발송: 별도 폼으로 intent=send 재제출 (폼 중첩 방지) */}
        {sent && (
          <Form method="post" className="self-center">
            <input type="hidden" name="intent" value="send" />
            <input type="hidden" name="phone" value={phone} />
            <button
              type="submit"
              className="text-sm text-secondary underline"
              disabled={submitting}
            >
              인증번호 재발송
            </button>
          </Form>
        )}
      </div>
    </div>
  );
}

function ErrorBox({ message }: { message: string }) {
  return (
    <div className="flex w-full px-4 py-3 rounded-lg bg-red-100 border border-red-400">
      <span className="text-sm text-red-700">{message}</span>
    </div>
  );
}
