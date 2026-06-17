import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

// 미완성(미인증) 본인 계정 삭제 Edge Function
//
// 휴대폰 인증 중 "이미 사용 중인 번호"로 막혀 진행 불가한 account-first 가입 계정을
// 정리하기 위한 용도. orphan 계정/이메일 잠김을 방지한다.
//
// 보안:
//   - 호출자 JWT(Authorization)로 본인을 식별한다. 클라이언트가 넘긴 id 를 신뢰하지 않는다.
//   - phone_verified=true(이미 정상 가입 완료) 계정은 삭제를 거부한다.
//
// 요청: POST (Authorization: Bearer <user access_token>)
// 응답: { success: true } | { error: string }

serve(async (req) => {
  try {
    const authHeader = req.headers.get("Authorization") ?? "";

    // 1) 호출자 JWT 로 본인 식별
    const userClient = createClient(
      Deno.env.get("PROJECT_URL"),
      Deno.env.get("ANON_KEY"),
      { global: { headers: { Authorization: authHeader } } },
    );
    const {
      data: { user },
    } = await userClient.auth.getUser();

    if (!user) {
      return json({ error: "인증되지 않은 요청입니다." }, 401);
    }

    // 2) service_role 로 상태 확인 + 삭제
    const admin = createClient(
      Deno.env.get("PROJECT_URL"),
      Deno.env.get("SERVICE_ROLE_KEY"),
    );

    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("phone_verified")
      .eq("profile_id", user.id)
      .maybeSingle();

    if (profileError) throw profileError;

    // 안전장치: 이미 인증 완료된 정상 계정은 삭제 금지
    if (profile?.phone_verified) {
      return json({ error: "이미 인증된 계정은 삭제할 수 없습니다." }, 400);
    }

    const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
    if (deleteError) throw deleteError;

    return json({ success: true }, 200);
  } catch (error) {
    console.error("Error in delete-self:", error);
    return json({ error: error.message ?? "삭제 중 오류가 발생했습니다." }, 400);
  }
});

function json(payload: unknown, status: number): Response {
  return new Response(JSON.stringify(payload), {
    headers: { "Content-Type": "application/json" },
    status,
  });
}
