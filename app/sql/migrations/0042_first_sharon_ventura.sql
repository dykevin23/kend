CREATE TYPE "public"."social_auth_provider" AS ENUM('apple', 'naver');--> statement-breakpoint
CREATE TABLE "social_auth_tokens" (
	"user_id" uuid NOT NULL,
	"provider" "social_auth_provider" NOT NULL,
	"refresh_token" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "social_auth_tokens_user_id_provider_pk" PRIMARY KEY("user_id","provider")
);
--> statement-breakpoint
ALTER TABLE "social_auth_tokens" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "social_auth_tokens" ADD CONSTRAINT "social_auth_tokens_user_id_profiles_profile_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("profile_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- 기존 Apple 토큰을 옮긴다 (apple_auth_tokens는 0043에서 삭제)
INSERT INTO "social_auth_tokens" ("user_id", "provider", "refresh_token", "updated_at") SELECT "user_id", 'apple', "refresh_token", "updated_at" FROM "apple_auth_tokens" ON CONFLICT DO NOTHING;
