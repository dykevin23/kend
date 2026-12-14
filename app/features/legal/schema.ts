import {
  boolean,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { profiles } from "../users/schema";

/**
 * 약관·처리방침 버전 관리 + 동의 기록 (2026-12, 출시 전 데이터 보호 묶음 B)
 *
 * - 관리자가 kend-seller에서 새 버전을 작성·공개한다 (공개된 버전은 수정하지 않는다 — 동의 증명용)
 * - 필수 문서(TERMS·PRIVACY)의 새 버전이 시행되면 다음 로그인 때 다시 동의를 받는다 (사용자 결정 12-14)
 * - 동의 기록은 지우지 않고 쌓는다 (누가·언제·어떤 버전에 동의/철회했는지 증명)
 */

/** 문서 종류 — TERMS 이용약관 / PRIVACY 개인정보 처리방침 / REFUND 교환·반품·환불 정책 / MARKETING 마케팅 정보 수신 동의문 */
export const legalDocumentType = pgEnum("legal_document_type", [
  "TERMS",
  "PRIVACY",
  "REFUND",
  "MARKETING",
]);

/** 동의 항목 — 문서 동의 + 만 14세 이상 확인(문서 없음) */
export const consentType = pgEnum("consent_type", [
  "TERMS",
  "PRIVACY",
  "MARKETING",
  "AGE_14",
]);

/**
 * 약관 문서(legal_documents)
 * content: 간단한 텍스트 규칙 — "# 장 제목", "## 조 제목", 나머지는 본문 (kend·seller 같은 규칙으로 그림)
 * effective_at: 시행일 — 지금 시행 중인 버전 = 공개됨 + 시행일 지남 중 가장 높은 버전
 * published_at: 공개 시각, NULL이면 작성 중(관리자만 보임)
 */
export const legalDocuments = pgTable(
  "legal_documents",
  {
    id: uuid().primaryKey().defaultRandom(),
    type: legalDocumentType().notNull(),
    version: integer().notNull(),
    title: text().notNull(),
    content: text().notNull(),
    // 개정 요약 (재동의 화면·이전 버전 목록에 표시)
    summary: text(),
    effective_at: timestamp({ withTimezone: true }).notNull(),
    published_at: timestamp({ withTimezone: true }),
    created_by: uuid().references(() => profiles.profile_id, { onDelete: "set null" }),
    created_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique("legal_documents_type_version_unique").on(table.type, table.version)]
);

/**
 * 동의 기록(user_consents) — 쌓기만 한다 (수정·삭제 없음, RLS)
 * agreed=false 는 철회(마케팅 수신 거부 등)
 * source: signup 가입 / reconsent 개정 후 재동의 / settings 알림 설정에서 변경
 */
export const userConsents = pgTable("user_consents", {
  id: uuid().primaryKey().defaultRandom(),
  user_id: uuid()
    .notNull()
    .references(() => profiles.profile_id, { onDelete: "cascade" }),
  type: consentType().notNull(),
  // 문서 동의면 그 버전 (AGE_14는 없음)
  document_id: uuid().references(() => legalDocuments.id, { onDelete: "restrict" }),
  version: integer(),
  agreed: boolean().notNull(),
  source: text().notNull(),
  created_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
});
