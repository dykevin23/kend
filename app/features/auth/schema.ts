import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { profiles } from "../users/schema";

/**
 * Apple 로그인 refresh token — 회원 탈퇴 시 Apple에 토큰 철회(revoke)를 요청하기 위해 보관
 * (App Store 심사 5.1.1: Apple로 로그인을 제공하는 앱은 계정 삭제 시 토큰을 철회해야 한다)
 *
 * - Apple 로그인 완료 화면(social-complete)이 Supabase 세션의 provider_refresh_token을 저장
 * - 탈퇴 처리(my-page deleteAccount)가 이 토큰으로 철회한 뒤 계정 삭제 (계정 삭제 시 cascade)
 * - RLS 켜고 정책 없음 → 사용자는 읽기·쓰기 불가, 서버(secret 키)만 접근
 */
export const appleAuthTokens = pgTable("apple_auth_tokens", {
  user_id: uuid()
    .primaryKey()
    .references(() => profiles.profile_id, { onDelete: "cascade" }),
  refresh_token: text().notNull(),
  updated_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
}).enableRLS();
