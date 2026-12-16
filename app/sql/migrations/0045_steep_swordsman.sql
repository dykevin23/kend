CREATE TYPE "public"."ops_alert_kind" AS ENUM('refund_failed', 'return_refund_failed', 'void_failed', 'tracking_failed');--> statement-breakpoint
CREATE TABLE "ops_alerts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" "ops_alert_kind" NOT NULL,
	"target_id" text NOT NULL,
	"order_number" text,
	"title" text NOT NULL,
	"detail" text,
	"occurrences" integer DEFAULT 1 NOT NULL,
	"first_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone,
	"resolved_by" uuid,
	"resolution_note" text
);
--> statement-breakpoint
ALTER TABLE "ops_alerts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ops_alerts" ADD CONSTRAINT "ops_alerts_resolved_by_profiles_profile_id_fk" FOREIGN KEY ("resolved_by") REFERENCES "public"."profiles"("profile_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "ops_alerts_open_unique" ON "ops_alerts" USING btree ("kind","target_id") WHERE "ops_alerts"."resolved_at" is null;