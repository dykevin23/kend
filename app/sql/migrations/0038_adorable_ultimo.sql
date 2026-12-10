CREATE TYPE "public"."order_cancelled_by" AS ENUM('BUYER', 'SELLER', 'SYSTEM');--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "cancelled_by" "order_cancelled_by";--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "cancel_reason" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "refunded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "refund_error" text;--> statement-breakpoint
-- 기존 취소 건은 환불 대상에서 제외 (새 환불 처리가 켜질 때 과거 dev 테스트 취소 건을 일괄 환불하지 않도록).
-- 구매자 취소 건은 실제로 환불됐고, 판매자·자동취소 건은 운영 실주문이 없어 영향 없음.
UPDATE "orders" SET "refunded_at" = "updated_at" WHERE "status" = 'cancelled' AND "refunded_at" IS NULL;
