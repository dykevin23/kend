import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "~/supa-client";

type Client = SupabaseClient<Database>;
export type LegalDocumentType = Database["public"]["Enums"]["legal_document_type"];
export type ConsentType = Database["public"]["Enums"]["consent_type"];

/**
 * 약관·처리방침 조회 (2026-12) — 문서는 DB(legal_documents)에 버전별로 있고 관리자가 kend-seller에서 올린다.
 * 지금 시행 중인 버전 = 공개됨 + 시행일 지남 중 가장 높은 버전 (current_legal_documents() SQL 함수와 같은 기준)
 */
export const getLegalDocument = async (
  client: Client,
  type: LegalDocumentType,
  version?: number | null
) => {
  let query = client
    .from("legal_documents")
    .select("id, type, version, title, content, summary, effective_at")
    .eq("type", type)
    .not("published_at", "is", null);
  query = version
    ? query.eq("version", version)
    : query.lte("effective_at", new Date().toISOString()).order("version", { ascending: false }).limit(1);
  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  return data;
};

/** 시행된 버전 목록 (이전 버전 보기) */
export const getLegalDocumentVersions = async (client: Client, type: LegalDocumentType) => {
  const { data, error } = await client
    .from("legal_documents")
    .select("version, effective_at, summary")
    .eq("type", type)
    .not("published_at", "is", null)
    .lte("effective_at", new Date().toISOString())
    .order("version", { ascending: false });
  if (error) throw error;
  return data;
};

/** 로그인 회원이 아직 동의하지 않은 필수 항목 (TERMS·PRIVACY 최신 시행 버전, 만 14세 확인) */
export const getMissingConsents = async (client: Client) => {
  const { data, error } = await client.rpc("get_missing_consents");
  if (error) throw error;
  return data ?? [];
};
