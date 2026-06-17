import {
  boolean,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * 휴대폰 OTP 인증(phone_verifications) 테이블
 *
 * SMS OTP 발송/검증 과정의 단기 상태를 보관한다.
 * - 발송 시 row 생성, 검증 성공/만료 시 consumed 처리
 * - 이 테이블은 service_role(Edge Function)만 접근한다. RLS는 전체 deny 정책으로 막는다.
 *
 * id           인증 시도 ID
 * phone        대상 휴대폰번호 (E.164, +8210...)
 * code         발송한 OTP 코드 (6자리)
 * purpose      용도 (signup | find_id | find_password) — 같은 번호의 흐름 구분
 * expires_at   만료 일시 (발송 +3분)
 * attempts     검증 시도 횟수 (제한 초과 시 무효화)
 * consumed     사용 완료 여부 (검증 성공 또는 폐기)
 * created_at   발송 일시 (발송 빈도 rate limit 판단에 사용)
 */
export const phoneVerifications = pgTable("phone_verifications", {
  id: uuid().primaryKey().defaultRandom(),
  phone: text().notNull(),
  code: text().notNull(),
  purpose: text().notNull(),
  expires_at: timestamp().notNull(),
  attempts: integer().notNull().default(0),
  consumed: boolean().notNull().default(false),
  created_at: timestamp().notNull().defaultNow(),
});
