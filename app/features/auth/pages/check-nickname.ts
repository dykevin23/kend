import { makeSSRClient } from "~/supa-client";
import type { Route } from "./+types/check-nickname";

// 닉네임 중복확인 리소스 라우트 (POST { nickname }) — profile-setup 의 "중복확인" 버튼용.
//
// 현재 RLS 미적용 상태라 앱 세션으로 직접 profiles 를 조회한다.
// (RLS 적용 시 닉네임 존재 확인이 가능하도록 정책에 반영 필요)
// 본인 행은 제외(가입 시 트리거가 만든 placeholder 닉네임과의 충돌 방지).

export async function action({ request }: Route.ActionArgs) {
  const { client } = makeSSRClient(request);
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) {
    return { nickname: "", available: false, message: "로그인이 필요해요." };
  }

  const formData = await request.formData();
  const nickname = formData.get("nickname")?.toString().trim() ?? "";

  if (nickname.length < 1 || nickname.length > 20) {
    return { nickname, available: false, message: "닉네임은 1~20자로 입력해주세요." };
  }

  const { data, error } = await client
    .from("profiles")
    .select("profile_id")
    .eq("nickname", nickname)
    .neq("profile_id", user.id)
    .maybeSingle();

  if (error) {
    return { nickname, available: false, message: "확인 중 오류가 발생했어요." };
  }

  return data
    ? { nickname, available: false, message: "이미 사용 중인 닉네임이에요." }
    : { nickname, available: true, message: "사용 가능한 닉네임이에요." };
}
