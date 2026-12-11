import {
  boolean,
  pgEnum,
  pgSchema,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

const users = pgSchema("auth").table("users", {
  id: uuid().primaryKey(),
});

export const roles = pgEnum("role", ["customer", "seller", "administrator"]);

/**
 * 사용자(profiles) 테이블
 * profile_id       사용자ID(key)
 * nickname         닉네임
 * username         이름
 * phone            전화번호
 * avatar           아바타url
 * introduction     한줄소개
 * comment          기타 메세지
 * created_at       등록일시
 * updated_at       수정일시
 */
export const profiles = pgTable("profiles", {
  profile_id: uuid()
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  nickname: text().notNull(),
  username: text().notNull(),
  phone: text(),
  avatar: text(),
  introduction: text(),
  comment: text(),
  role: roles().default("customer").notNull(),
  created_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

/**
 * 사용자 배송지(user_addresses) 테이블
 * id               배송지 ID
 * user_id          사용자 ID
 * label            배송지명 (집, 회사 등)
 * recipient_name   수령인 이름
 * recipient_phone  수령인 휴대폰번호
 * zone_code        우편번호
 * address          기본 주소
 * address_detail   상세 주소
 * is_default       기본 배송지 여부
 * created_at       등록일시
 * updated_at       수정일시
 */
export const userAddresses = pgTable("user_addresses", {
  id: uuid().primaryKey().defaultRandom(),
  user_id: uuid()
    .notNull()
    .references(() => profiles.profile_id, { onDelete: "cascade" }),
  label: text().notNull(),
  recipient_name: text().notNull(),
  recipient_phone: text().notNull(),
  zone_code: text().notNull(),
  address: text().notNull(),
  address_detail: text(),
  is_default: boolean().notNull().default(false),
  created_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

/**
 * 회원 차단(user_blocks) — 2026-12, Apple 1.2
 * 차단한 회원의 리뷰가 내 화면에 보이지 않는다 (KEND의 회원 간 접점은 리뷰뿐). 본인 행만 읽기·쓰기(RLS)
 */
export const userBlocks = pgTable(
  "user_blocks",
  {
    blocker_id: uuid()
      .notNull()
      .references(() => profiles.profile_id, { onDelete: "cascade" }),
    blocked_id: uuid()
      .notNull()
      .references(() => profiles.profile_id, { onDelete: "cascade" }),
    created_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.blocker_id, table.blocked_id] })]
);
