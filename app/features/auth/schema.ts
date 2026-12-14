import { pgEnum, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { profiles } from "../users/schema";

export const socialAuthProvider = pgEnum("social_auth_provider", ["apple", "naver"]);

/**
 * 소셜 로그인 refresh token — 회원 탈퇴 시 해당 서비스와의 연결을 끊기 위해 보관 (2026-12 apple_auth_tokens 일반화)
 * - apple: App Store 심사 5.1.1 — 계정 삭제 시 Apple 토큰 철회(revoke). social-complete가 provider_refresh_token 저장
 * - naver: 네이버는 관리자 연결 끊기가 없어 회원 토큰이 필요 — 로그인 콜백이 저장, 탈퇴 때 새 access token 받아 삭제 요청
 * - 카카오는 Admin 키로 끊으므로 저장하지 않는다
 * - 탈퇴 처리(my-page deleteAccount)가 끊은 뒤 계정 삭제 (계정 삭제 시 cascade)
 * - RLS 켜고 정책 없음 → 사용자는 읽기·쓰기 불가, 서버(secret 키)만 접근
 */
export const socialAuthTokens = pgTable(
  "social_auth_tokens",
  {
    user_id: uuid()
      .notNull()
      .references(() => profiles.profile_id, { onDelete: "cascade" }),
    provider: socialAuthProvider().notNull(),
    refresh_token: text().notNull(),
    updated_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.user_id, table.provider] })]
).enableRLS();
