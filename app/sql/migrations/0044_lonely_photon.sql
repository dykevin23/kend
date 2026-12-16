CREATE TYPE "public"."payment_attempt_result" AS ENUM('success', 'failed');--> statement-breakpoint
CREATE TYPE "public"."payment_attempt_stage" AS ENUM('confirm', 'status_check', 'void', 'fail_callback');--> statement-breakpoint
CREATE TABLE "payment_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_group_id" uuid,
	"order_number" text NOT NULL,
	"payment_key" text,
	"amount" integer,
	"stage" "payment_attempt_stage" NOT NULL,
	"result" "payment_attempt_result" NOT NULL,
	"error_code" text,
	"error_message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "payment_attempts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "payment_attempts" ADD CONSTRAINT "payment_attempts_order_group_id_order_groups_id_fk" FOREIGN KEY ("order_group_id") REFERENCES "public"."order_groups"("id") ON DELETE set null ON UPDATE no action;