import { sql } from "drizzle-orm";
import { integer, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { profiles } from "../users/schema";

/**
 * 운영 알림 (2026-12 #9) — 사람이 처리해야 하는 실패를 DB에 모아 seller 관리자 화면(게시판)에서 본다
 * - refund_failed        판매자·자동 취소 환불 실패 (target = orders.id) — 다음 실행 때 자동 재시도
 * - return_refund_failed 반품 환불 실패 (target = delivery_items.id) — 다음 실행 때 자동 재시도
 * - void_failed          승인 후 주문 처리 실패 → 자동 취소(void)까지 실패 = 돈만 빠짐, Toss에서 직접 취소 필요 (target = order_groups.id)
 * - tracking_failed      배송조회 중단 (target = deliveries.id) — seller sync-tracking이 남김
 *
 * 같은 (kind, target_id)의 미해결 알림은 하나만 — 다시 실패하면 occurrences·last_at만 늘린다 (매일 재시도해도 쌓이지 않게)
 * 해결: 재시도 성공 시 자동(resolve_ops_alert) 또는 관리자가 처리 메모와 함께(admin_resolve_ops_alert)
 * 쓰기는 서버 함수로만(raise_ops_alert — service_role), 조회는 관리자만 (RLS)
 * 나중에 메일 알림(#18 Resend)을 붙일 때는 이 테이블 INSERT 트리거만 추가하면 된다
 */
export const opsAlertKind = pgEnum("ops_alert_kind", [
  "refund_failed",
  "return_refund_failed",
  "void_failed",
  "tracking_failed",
]);

export const opsAlerts = pgTable(
  "ops_alerts",
  {
    id: uuid().primaryKey().defaultRandom(),
    kind: opsAlertKind().notNull(),
    target_id: text().notNull(),
    order_number: text(),
    title: text().notNull(),
    detail: text(),
    occurrences: integer().notNull().default(1),
    first_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
    last_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
    resolved_at: timestamp({ withTimezone: true }),
    resolved_by: uuid().references(() => profiles.profile_id, { onDelete: "set null" }),
    resolution_note: text(),
  },
  (table) => [
    uniqueIndex("ops_alerts_open_unique")
      .on(table.kind, table.target_id)
      .where(sql`${table.resolved_at} is null`),
  ]
).enableRLS();
