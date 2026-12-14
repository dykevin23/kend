import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "~/supa-client";
import type { ConsentType } from "./queries";

type Client = SupabaseClient<Database>;

/**
 * 동의 기록 (2026-12) — user_consents는 쌓기만 한다(RLS: 본인 이름 등록만, 수정·삭제 없음)
 * source: signup 첫 동의 / reconsent 개정 후 재동의 / settings 알림 설정에서 변경
 */
export const recordConsents = async (
  client: Client,
  userId: string,
  items: { type: ConsentType; documentId?: string | null; version?: number | null; agreed: boolean }[],
  source: "signup" | "reconsent" | "settings"
) => {
  if (items.length === 0) return;
  const { error } = await client.from("user_consents").insert(
    items.map((item) => ({
      user_id: userId,
      type: item.type,
      document_id: item.documentId ?? null,
      version: item.version ?? null,
      agreed: item.agreed,
      source,
    }))
  );
  if (error) throw error;
};

/**
 * 마케팅(혜택·이벤트) 수신 동의 변경 — 동의 화면·알림 설정 공용
 * 동의 기록(지금 시행 중인 마케팅 동의문 버전) + 알림 설정 marketing·marketing_updated_at을 함께 바꾼다.
 * 혜택 알림 발송은 enqueue_notification이 notification_settings.marketing을 보고 거른다.
 */
export const setMarketingConsent = async (
  client: Client,
  userId: string,
  agreed: boolean,
  source: "signup" | "settings"
) => {
  const { data: doc } = await client
    .from("legal_documents")
    .select("id, version")
    .eq("type", "MARKETING")
    .not("published_at", "is", null)
    .lte("effective_at", new Date().toISOString())
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();

  await recordConsents(
    client,
    userId,
    [{ type: "MARKETING", documentId: doc?.id ?? null, version: doc?.version ?? null, agreed }],
    source
  );

  const now = new Date().toISOString();
  const { error } = await client
    .from("notification_settings")
    .upsert(
      { user_id: userId, marketing: agreed, marketing_updated_at: now, updated_at: now },
      { onConflict: "user_id" }
    );
  if (error) throw error;
};
