import { useState } from "react";
import { z } from "zod";
import {
  Form,
  redirect,
  useActionData,
  useFetcher,
  useLoaderData,
  useNavigation,
} from "react-router";
import TextField from "~/common/components/text-field";
import { Input } from "~/common/components/ui/input";
import { Button } from "~/common/components/ui/button";
import { cn } from "~/lib/utils";
import { makeSSRClient } from "~/supa-client";
import { getAuthGateStatus } from "~/features/users/queries";
import type { action as checkNicknameAction } from "./check-nickname";
import type { Route } from "./+types/profile-setup-page";

// 추가정보 입력 페이지 (게이트 흐름의 2단계)
//
// loader: 인증 + 휴대폰 인증 완료 필요. 이미 추가정보까지 완료면 홈으로.
// action: 닉네임/실명(username)/생년월일(birth_date)/성별(gender) 저장 → 홈
//
// - 실명은 기존 username 컬럼 재사용 (가입 경로별로 값이 제각각이라 이 단계에서 통일)
// - 닉네임은 "중복확인" 버튼으로 1차 검증, 저장 시 서버에서 한 번 더 확인(클라이언트 우회 방지)

const setupSchema = z.object({
  nickname: z
    .string()
    .min(1, "닉네임을 입력해주세요.")
    .max(20, "닉네임은 20자 이하로 입력해주세요."),
  realName: z.string().min(1, "이름을 입력해주세요.").max(30, "이름이 너무 길어요."),
  birthDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "생년월일을 선택해주세요."),
  gender: z.enum(["male", "female"]).optional(),
});

export const loader = async ({ request }: Route.LoaderArgs) => {
  const { client } = makeSSRClient(request);
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return redirect("/auth/login");

  const gate = await getAuthGateStatus(client, user.id);
  if (!gate.phoneVerified) return redirect("/auth/phone/verify");
  if (gate.profileCompleted) return redirect("/");

  // 소셜 가입은 트리거가 username 에 provider 실명을 넣어둔다 → "이름" 필드 pre-fill.
  // 이메일 가입은 placeholder('Anonymous')라 빈칸으로 둔다.
  const { data: profile } = await client
    .from("profiles")
    .select("username")
    .eq("profile_id", user.id)
    .single();
  const defaultRealName =
    profile && profile.username !== "Anonymous" ? profile.username : "";
  return { defaultRealName };
};

export async function action({ request }: Route.ActionArgs) {
  const { client, headers } = makeSSRClient(request);
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return redirect("/auth/login");

  const formData = await request.formData();
  const result = setupSchema.safeParse({
    nickname: formData.get("nickname")?.toString().trim() ?? "",
    realName: formData.get("realName")?.toString().trim() ?? "",
    birthDate: formData.get("birthDate")?.toString() ?? "",
    gender: formData.get("gender")?.toString() || undefined,
  });

  if (!result.success) {
    return { error: result.error.errors[0]?.message ?? "입력값을 확인해주세요." };
  }

  const { nickname, realName, birthDate, gender } = result.data;

  // 닉네임 중복 재확인 (클라이언트 우회 방지). UNIQUE 제약은 추후 DB 배치에서 추가 예정.
  const { data: dup } = await client
    .from("profiles")
    .select("profile_id")
    .eq("nickname", nickname)
    .neq("profile_id", user.id)
    .maybeSingle();
  if (dup) {
    return { error: "이미 사용 중인 닉네임이에요. 다른 닉네임을 입력해주세요." };
  }

  const { error } = await client
    .from("profiles")
    .update({
      nickname,
      username: realName,
      birth_date: birthDate,
      gender: gender ?? null,
    })
    .eq("profile_id", user.id);

  if (error) {
    return { error: "저장 중 오류가 발생했어요. 다시 시도해주세요." };
  }

  return redirect("/", { headers });
}

export default function ProfileSetupPage() {
  const { defaultRealName } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const submitting = navigation.state === "submitting";

  const [nickname, setNickname] = useState("");
  const trimmed = nickname.trim();

  const checkFetcher = useFetcher<typeof checkNicknameAction>();
  const checkData = checkFetcher.data;
  const checking = checkFetcher.state !== "idle";

  // 현재 입력값과 동일한 닉네임으로 확인 성공한 경우에만 "확인됨" 상태.
  // 입력을 수정하면 trimmed 가 달라져 다시 중복확인 버튼이 노출된다.
  const isChecked =
    !!checkData && checkData.nickname === trimmed && checkData.available;
  const showResult = !!checkData && checkData.nickname === trimmed;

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
            추가 정보 입력
          </span>
          <span className="text-sm leading-[140%] text-center text-muted-foreground">
            서비스 이용을 위해 기본 정보를 입력해주세요.
          </span>
        </div>

        <Form method="post" className="flex flex-col gap-6 self-stretch">
          {/* 닉네임 + 중복확인 */}
          <div className="flex flex-col p-4 gap-2 self-stretch">
            <label htmlFor="nickname" className="px-1 text-base leading-[100%]">
              닉네임
            </label>
            <div className="flex gap-2 items-center">
              <Input
                id="nickname"
                name="nickname"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="사용할 닉네임을 입력해주세요"
                maxLength={20}
                className="h-14 flex-1"
                required
              />
              {isChecked ? (
                <span className="flex h-14 w-24 shrink-0 items-center justify-center text-sm font-medium text-green-600">
                  ✓ 확인완료
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    checkFetcher.submit(
                      { nickname: trimmed },
                      { method: "post", action: "/auth/check-nickname" }
                    )
                  }
                  disabled={checking || trimmed.length === 0}
                  className="h-14 w-24 shrink-0 rounded-md border border-secondary text-sm text-secondary disabled:opacity-50"
                >
                  {checking ? "확인 중" : "중복확인"}
                </button>
              )}
            </div>
            {showResult && (
              <span
                className={cn(
                  "px-1 text-sm",
                  checkData.available ? "text-green-600" : "text-red-600"
                )}
              >
                {checkData.message}
              </span>
            )}
          </div>

          <TextField
            label="이름"
            name="realName"
            type="text"
            id="realName"
            placeholder="실명을 입력해주세요"
            defaultValue={defaultRealName}
            required
          />
          <TextField
            label="생년월일"
            name="birthDate"
            type="date"
            id="birthDate"
            required
          />
          <div className="flex flex-col p-4 gap-2 self-stretch">
            <span className="px-1 text-base leading-[100%]">성별 (선택)</span>
            <div className="flex gap-3">
              <label className="flex-1">
                <input
                  type="radio"
                  name="gender"
                  value="male"
                  className="peer sr-only"
                />
                <span className="flex h-12 items-center justify-center rounded-md border border-input text-sm peer-checked:border-secondary peer-checked:bg-secondary peer-checked:text-secondary-foreground">
                  남성
                </span>
              </label>
              <label className="flex-1">
                <input
                  type="radio"
                  name="gender"
                  value="female"
                  className="peer sr-only"
                />
                <span className="flex h-12 items-center justify-center rounded-md border border-input text-sm peer-checked:border-secondary peer-checked:bg-secondary peer-checked:text-secondary-foreground">
                  여성
                </span>
              </label>
            </div>
          </div>

          {actionData?.error && (
            <div className="flex w-full px-4 py-3 rounded-lg bg-red-100 border border-red-400">
              <span className="text-sm text-red-700">{actionData.error}</span>
            </div>
          )}

          <Button
            type="submit"
            variant="secondary"
            disabled={submitting || !isChecked}
            className={cn(
              "w-full h-14 rounded-full text-base",
              (submitting || !isChecked) && "opacity-60"
            )}
          >
            {submitting ? "저장 중..." : "완료"}
          </Button>
          {!isChecked && (
            <span className="text-center text-sm text-muted-foreground -mt-2">
              닉네임 중복확인을 완료해주세요.
            </span>
          )}
        </Form>
      </div>
    </div>
  );
}
