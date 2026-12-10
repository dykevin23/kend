import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "~/supa-client";

type Client = SupabaseClient<Database>;

/**
 * 사용자 프로필 조회 (로그인한 본인)
 *
 * 전화번호는 profiles.phone 칼럼 권한이 막혀 있어 본인 전용 함수 get_my_phone()으로 읽는다
 * (리뷰 작성자 등 다른 회원 행이 보이는 경우에도 번호는 노출되지 않게 — RLS 부록 A).
 */
export const getUserProfile = async (client: Client, userId: string) => {
  const [{ data, error }, { data: phone, error: phoneError }] = await Promise.all([
    client
      .from("profiles")
      .select("profile_id, nickname, username, avatar, introduction, comment")
      .eq("profile_id", userId)
      .single(),
    client.rpc("get_my_phone"),
  ]);

  if (error) throw error;
  if (phoneError) throw phoneError;

  return {
    id: data.profile_id,
    nickname: data.nickname,
    username: data.username,
    phone: phone ?? null,
    avatar: data.avatar,
    introduction: data.introduction,
    comment: data.comment,
  };
};

export type UserProfile = Awaited<ReturnType<typeof getUserProfile>>;

/**
 * 사용자 배송지 목록 조회
 */
export const getUserAddresses = async (client: Client, userId: string) => {
  const { data, error } = await client
    .from("user_addresses")
    .select("*")
    .eq("user_id", userId)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) throw error;

  return data.map((address) => ({
    id: address.id,
    label: address.label,
    recipientName: address.recipient_name,
    recipientPhone: address.recipient_phone,
    zoneCode: address.zone_code,
    address: address.address,
    addressDetail: address.address_detail,
    isDefault: address.is_default,
  }));
};

export type UserAddress = Awaited<ReturnType<typeof getUserAddresses>>[number];

/**
 * 기본 배송지 조회
 */
export const getDefaultAddress = async (client: Client, userId: string) => {
  const { data, error } = await client
    .from("user_addresses")
    .select("*")
    .eq("user_id", userId)
    .eq("is_default", true)
    .single();

  if (error) {
    // 기본 배송지가 없는 경우 null 반환
    if (error.code === "PGRST116") return null;
    throw error;
  }

  return {
    id: data.id,
    label: data.label,
    recipientName: data.recipient_name,
    recipientPhone: data.recipient_phone,
    zoneCode: data.zone_code,
    address: data.address,
    addressDetail: data.address_detail,
    isDefault: data.is_default,
  };
};

/**
 * 공지사항 조회 (노출중이고 구매자 대상인 것만, 최신순)
 *
 * `notices` 테이블은 kend-seller 소유(관리자가 등록). `target`으로 대상을
 * 구분(ALL/SELLER/BUYER) — kend은 구매자 앱이라 SELLER 전용 공지는 제외
 */
export const getVisibleNotices = async (client: Client) => {
  const { data, error } = await client
    .from("notices")
    .select("id, title, content, created_at")
    .eq("is_visible", true)
    .in("target", ["ALL", "BUYER"])
    .order("created_at", { ascending: false });

  if (error) throw error;

  return data;
};
