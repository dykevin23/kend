import { createClient } from "@supabase/supabase-js";
import type { Database } from "~/supa-client";

/**
 * 서버 전용 Supabase 클라이언트 (secret 키 — RLS를 거치지 않는다).
 *
 * 돈·주문 상태가 걸린 쓰기(주문 생성, 결제 확정/실패, 취소, 구매확정, 반품 신청)는
 * 이 클라이언트로만 한다. 구매자 로그인 권한에 이 쓰기를 열어두면, 공개 키(publishable key)로
 * 앱을 거치지 않고 직접 "결제 없이 paid", "반품 완료로 변경" 같은 요청을 보낼 수 있기 때문
 * (readme/active/launch-data-protection-plan.md 부록 A 원칙 1).
 *
 * ⚠️ RLS가 적용되지 않으므로, 호출하는 쪽에서 반드시 먼저 본인 확인을 한다
 *    (로그인 사용자 = auth.getUser(), 대상 row의 user_id 일치 확인).
 * `.server.ts` 접미사로 브라우저 번들에 포함되지 않는다.
 */
export const makeAdminClient = () =>
  createClient<Database>(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
