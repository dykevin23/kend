import { useMemo, useState } from "react";
import { Form, Link, redirect, useActionData, useLoaderData, useNavigate, useNavigation } from "react-router";
import { Button } from "~/common/components/ui/button";
import { Checkbox } from "~/common/components/ui/checkbox";
import AuthLayout from "~/features/auth/components/auth-layout";
import { unregisterPushToken } from "~/features/notifications/push";
import { browserClient, makeSSRClient } from "~/supa-client";
import { recordConsents, setMarketingConsent } from "../mutations";
import { getMissingConsents } from "../queries";
import type { Route } from "./+types/consent-page";

/**
 * 약관 동의 (2026-12) — root loader의 동의 확인 관문이 보내는 화면
 * - 처음(새 가입·기존 회원): 만 14세·이용약관·개인정보 처리방침(필수) + 마케팅 정보 수신(선택)
 * - 약관 개정 후 로그인: 바뀐 필수 문서만 다시 동의 (마케팅은 묻지 않음)
 * 동의하지 않으면 로그아웃할 수 있다 (개정 약관에 끝까지 동의하지 않으려면 탈퇴 — 이용약관 제4조)
 */
const safeNext = (value: string | null) =>
  value && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/auth") ? value : "/stores";

const DOC_PATH: Record<string, string> = { TERMS: "/terms", PRIVACY: "/privacy" };

export const loader = async ({ request }: Route.LoaderArgs) => {
  const { client, headers } = makeSSRClient(request);
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return redirect("/auth/login", { headers });

  const next = safeNext(new URL(request.url).searchParams.get("next"));
  const missing = await getMissingConsents(client);
  if (missing.length === 0) return redirect(next, { headers });

  // 예전에 필수 동의를 한 적이 있으면 "개정 재동의"
  const { count } = await client
    .from("user_consents")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .in("type", ["TERMS", "PRIVACY"])
    .eq("agreed", true);
  const isReconsent = (count ?? 0) > 0;

  // 개정 요약 (재동의 화면에 표시)
  const docIds = missing.map((m) => m.document_id).filter((id): id is string => !!id);
  const { data: docs } = docIds.length
    ? await client.from("legal_documents").select("id, summary").in("id", docIds)
    : { data: [] as { id: string; summary: string | null }[] };

  return {
    next,
    isReconsent,
    items: missing.map((m) => ({
      type: m.type,
      title: m.title,
      version: m.version,
      path: DOC_PATH[m.type] ?? null,
      summary: docs?.find((d) => d.id === m.document_id)?.summary ?? null,
    })),
  };
};

export const action = async ({ request }: Route.ActionArgs) => {
  const { client, headers } = makeSSRClient(request);
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return redirect("/auth/login", { headers });

  const formData = await request.formData();
  const next = safeNext(formData.get("next")?.toString() ?? null);
  const missing = await getMissingConsents(client);

  // 필수 항목은 모두 체크해야 한다 (화면에서도 막지만 서버에서 다시 확인)
  const unchecked = missing.filter((m) => formData.get(`agree_${m.type}`) !== "on");
  if (unchecked.length > 0) {
    return { error: "필수 항목에 모두 동의해 주세요." };
  }

  const isReconsent = formData.get("isReconsent") === "true";
  await recordConsents(
    client,
    user.id,
    missing.map((m) => ({ type: m.type, documentId: m.document_id, version: m.version, agreed: true })),
    isReconsent ? "reconsent" : "signup"
  );

  // 마케팅은 처음 동의 화면에서만 묻는다 (선택 — 체크하지 않았어도 "동의 안 함"으로 기록)
  if (!isReconsent) {
    await setMarketingConsent(client, user.id, formData.get("agree_MARKETING") === "on", "signup");
  }

  return redirect(next, { headers });
};

export default function ConsentPage() {
  const { next, isReconsent, items } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const navigate = useNavigate();
  const isSubmitting = navigation.state === "submitting";

  const allTypes = useMemo(
    () => [...items.map((item) => item.type as string), ...(isReconsent ? [] : ["MARKETING"])],
    [items, isReconsent]
  );
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const requiredDone = items.every((item) => checked[item.type]);
  const allChecked = allTypes.every((type) => checked[type]);

  const toggleAll = (value: boolean) =>
    setChecked(Object.fromEntries(allTypes.map((type) => [type, value])));

  const handleLogout = async () => {
    await unregisterPushToken();
    await browserClient.auth.signOut();
    navigate("/auth/login", { replace: true });
  };

  return (
    <AuthLayout
      title={isReconsent ? "약관이 변경되었어요" : "서비스 이용 동의"}
      subtitle={
        isReconsent
          ? "변경된 내용을 확인하고 동의하면 KEND를 계속 이용할 수 있어요."
          : "KEND를 이용하려면 아래 항목에 동의해 주세요."
      }
      logoSize="sm"
    >
      <Form method="post" className="flex w-full flex-col gap-4">
        <input type="hidden" name="next" value={next} />
        <input type="hidden" name="isReconsent" value={String(isReconsent)} />

        <label className="flex items-center gap-3 rounded-md bg-white px-4 py-3.5 border border-gray-200">
          <Checkbox
            id="agree_all"
            checked={allChecked}
            onCheckedChange={(value) => toggleAll(value === true)}
            className="size-5"
          />
          <span className="text-sm font-bold text-gray-900">
            {isReconsent ? "변경된 약관에 모두 동의합니다" : "전체 동의 (선택 항목 포함)"}
          </span>
        </label>

        <ul className="flex flex-col gap-1 px-1">
          {items.map((item) => (
            <ConsentRow
              key={item.type}
              name={`agree_${item.type}`}
              label={item.type === "AGE_14" ? "만 14세 이상입니다" : `${item.title} 동의`}
              required
              checked={!!checked[item.type]}
              onChange={(value) => setChecked((prev) => ({ ...prev, [item.type]: value }))}
              viewPath={item.path}
              summary={isReconsent ? item.summary : null}
            />
          ))}
          {!isReconsent && (
            <ConsentRow
              name="agree_MARKETING"
              label="혜택·이벤트 알림 수신 동의"
              checked={!!checked.MARKETING}
              onChange={(value) => setChecked((prev) => ({ ...prev, MARKETING: value }))}
              viewPath="/marketing"
              summary="동의하지 않아도 서비스를 이용할 수 있어요. 마이페이지 > 알림 설정에서 언제든 바꿀 수 있어요."
            />
          )}
        </ul>

        {actionData?.error && <p className="px-1 text-xs text-red-500">{actionData.error}</p>}

        <Button type="submit" variant="secondary" className="w-full" disabled={!requiredDone || isSubmitting}>
          {isSubmitting ? "처리 중..." : "동의하고 시작하기"}
        </Button>
        <div className="flex flex-col items-center gap-1">
          <button type="button" onClick={handleLogout} className="text-xs text-muted underline">
            동의하지 않고 로그아웃
          </button>
          {isReconsent && (
            <span className="text-[11px] text-muted/70 text-center">
              변경된 약관에 동의하지 않으면 마이페이지에서 회원 탈퇴를 할 수 있어요.
            </span>
          )}
        </div>
      </Form>
    </AuthLayout>
  );
}

function ConsentRow({
  name,
  label,
  required = false,
  checked,
  onChange,
  viewPath,
  summary,
}: {
  name: string;
  label: string;
  required?: boolean;
  checked: boolean;
  onChange: (value: boolean) => void;
  viewPath: string | null;
  summary?: string | null;
}) {
  return (
    <li className="flex flex-col gap-0.5 py-2">
      <div className="flex items-center gap-3">
        <Checkbox id={name} name={name} checked={checked} onCheckedChange={(value) => onChange(value === true)} />
        <label htmlFor={name} className="flex-1 text-sm text-gray-900">
          <span className={required ? "text-primary font-bold" : "text-muted"}>
            {required ? "[필수] " : "[선택] "}
          </span>
          {label}
        </label>
        {viewPath && (
          <Link to={viewPath} className="text-xs text-muted underline shrink-0">
            보기
          </Link>
        )}
      </div>
      {summary && <p className="pl-7 text-[11px] text-muted/80 leading-4">{summary}</p>}
    </li>
  );
}
