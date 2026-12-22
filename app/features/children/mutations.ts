import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "~/supa-client";
import { getNextChildCode } from "./queries";

type Client = SupabaseClient<Database>;
type Tables = Database["public"]["Tables"];

// ============================================================
// 자녀 관련 mutations
// ============================================================

interface CreateChildInput {
  userId: string;
  nickname: string;
  name?: string;
  gender?: "boy" | "girl";
  birthDate: string; // YYYY-MM-DD
  profileImageUrl?: string;
}

/**
 * 자녀 추가
 */
export const createChild = async (client: Client, input: CreateChildInput) => {
  const { userId, nickname, name, gender, birthDate, profileImageUrl } = input;

  // 다음 code 조회
  const nextCode = await getNextChildCode(client, userId);

  const { data, error } = await client
    .from("children")
    .insert({
      user_id: userId,
      code: nextCode,
      nickname,
      name: name ?? null,
      gender: gender ?? null,
      birth_date: birthDate,
      profile_image_url: profileImageUrl ?? null,
    })
    .select()
    .single();

  if (error) throw error;

  return {
    id: data.id,
    code: data.code,
    nickname: data.nickname,
    name: data.name,
    gender: data.gender,
    birthDate: data.birth_date,
    profileImageUrl: data.profile_image_url,
  };
};

interface UpdateChildInput {
  childId: string;
  nickname?: string;
  name?: string;
  gender?: "boy" | "girl";
  birthDate?: string;
  profileImageUrl?: string;
}

/**
 * 자녀 정보 수정
 */
export const updateChild = async (client: Client, input: UpdateChildInput) => {
  const { childId, nickname, name, gender, birthDate, profileImageUrl } = input;

  const updateData: Tables["children"]["Update"] = {
    updated_at: new Date().toISOString(),
  };

  if (nickname !== undefined) updateData.nickname = nickname;
  if (name !== undefined) updateData.name = name;
  if (gender !== undefined) updateData.gender = gender;
  if (birthDate !== undefined) updateData.birth_date = birthDate;
  if (profileImageUrl !== undefined)
    updateData.profile_image_url = profileImageUrl;

  const { data, error } = await client
    .from("children")
    .update(updateData)
    .eq("id", childId)
    .select()
    .single();

  if (error) throw error;

  return {
    id: data.id,
    code: data.code,
    nickname: data.nickname,
    name: data.name,
    gender: data.gender,
    birthDate: data.birth_date,
    profileImageUrl: data.profile_image_url,
  };
};

/**
 * 자녀 삭제
 */
export const deleteChild = async (client: Client, childId: string) => {
  const { error } = await client.from("children").delete().eq("id", childId);

  if (error) throw error;

  return { success: true };
};

/**
 * 자녀 프로필 사진 업로드 — 브라우저에서 Storage로 바로 (2026-12)
 *
 * 예전엔 사진을 폼에 담아 서버(Vercel)를 거쳐 올렸는데, Vercel이 4.5MB 넘는 요청을 거절해(413)
 * iPhone 사진 저장 시 오류 화면이 떴다. 프로필·리뷰 사진처럼 브라우저가 줄여서(compressImage) 바로 올리고
 * 폼에는 주소만 보낸다.
 *
 * 경로: profiles/{부모userId}/child-{무작위}.jpg — 바꿀 때마다 새 주소라 캐시에 예전 사진이 남지 않고,
 * 자녀를 만들기 전(등록 화면)에도 올릴 수 있다. 예전 경로({userId}/{childId})의 사진도 계속 표시된다.
 */
export const uploadChildPhoto = async (client: Client, file: File): Promise<string> => {
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) throw new Error("로그인이 필요합니다.");

  const filePath = `${user.id}/child-${crypto.randomUUID()}.jpg`;
  const { error: uploadError } = await client.storage
    .from("profiles")
    .upload(filePath, file, { cacheControl: "3600", upsert: false, contentType: file.type });

  if (uploadError) {
    throw new Error(`이미지 업로드 실패: ${uploadError.message}`);
  }

  const {
    data: { publicUrl },
  } = client.storage.from("profiles").getPublicUrl(filePath);
  return publicUrl;
};

const PROFILES_MARKER = "/storage/v1/object/public/profiles/";

/** profiles 버킷 공개 주소 → 저장 경로 (주소가 아니면 null) */
const toProfilesPath = (url: string) => {
  const index = url.indexOf(PROFILES_MARKER);
  return index === -1 ? null : decodeURIComponent(url.slice(index + PROFILES_MARKER.length).split("?")[0]);
};

/** 서버에서 받은 사진 주소가 이 회원 폴더의 자녀 사진인지 — 다른 회원 사진 주소를 저장하지 못하게 */
export const isOwnChildPhotoUrl = (url: string, userId: string) => {
  const path = toProfilesPath(url);
  return !!path && path.startsWith(`${userId}/`);
};

/**
 * 자녀 사진 파일 삭제 (사진 교체·자녀 삭제 시). 본인 폴더 파일만, 실패해도 저장·삭제는 진행한다.
 * 예전 경로({userId}/{childId})도 함께 지운다.
 */
export const removeChildPhotos = async (
  client: Client,
  userId: string,
  { urls = [], childId }: { urls?: (string | null | undefined)[]; childId?: string }
) => {
  const paths = urls
    .filter((url): url is string => !!url)
    .map(toProfilesPath)
    .filter((path): path is string => !!path && path.startsWith(`${userId}/`));
  if (childId) paths.push(`${userId}/${childId}`);
  if (paths.length === 0) return;
  const { error } = await client.storage.from("profiles").remove(paths);
  if (error) console.error("자녀 사진 파일 삭제 실패:", error.message);
};

// ============================================================
// 성장 기록 관련 mutations
// ============================================================

interface CreateGrowthRecordInput {
  childId: string;
  measuredAt: string; // YYYY-MM-DD
  height?: number;
  weight?: number;
  footSize?: number;
  headCircumference?: number;
}

/**
 * 성장 기록 추가
 */
export const createGrowthRecord = async (
  client: Client,
  input: CreateGrowthRecordInput
) => {
  const { childId, measuredAt, height, weight, footSize, headCircumference } =
    input;

  // 최소 하나의 측정값이 있어야 함
  if (
    height === undefined &&
    weight === undefined &&
    footSize === undefined &&
    headCircumference === undefined
  ) {
    throw new Error("최소 하나의 측정값을 입력해주세요.");
  }

  const { data, error } = await client
    .from("growth_records")
    .insert({
      child_id: childId,
      measured_at: measuredAt,
      height: height ?? null,
      weight: weight ?? null,
      foot_size: footSize ?? null,
      head_circumference: headCircumference ?? null,
    })
    .select()
    .single();

  if (error) throw error;

  return {
    id: data.id,
    childId: data.child_id,
    measuredAt: data.measured_at,
    height: data.height ? Number(data.height) : null,
    weight: data.weight ? Number(data.weight) : null,
    footSize: data.foot_size ? Number(data.foot_size) : null,
    headCircumference: data.head_circumference
      ? Number(data.head_circumference)
      : null,
  };
};

interface UpdateGrowthRecordInput {
  recordId: string;
  measuredAt?: string;
  height?: number | null;
  weight?: number | null;
  footSize?: number | null;
  headCircumference?: number | null;
}

/**
 * 성장 기록 수정
 */
export const updateGrowthRecord = async (
  client: Client,
  input: UpdateGrowthRecordInput
) => {
  const { recordId, measuredAt, height, weight, footSize, headCircumference } =
    input;

  const updateData: Tables["growth_records"]["Update"] = {
    updated_at: new Date().toISOString(),
  };

  if (measuredAt !== undefined) updateData.measured_at = measuredAt;
  if (height !== undefined) updateData.height = height;
  if (weight !== undefined) updateData.weight = weight;
  if (footSize !== undefined) updateData.foot_size = footSize;
  if (headCircumference !== undefined)
    updateData.head_circumference = headCircumference;

  const { data, error } = await client
    .from("growth_records")
    .update(updateData)
    .eq("id", recordId)
    .select()
    .single();

  if (error) throw error;

  return {
    id: data.id,
    childId: data.child_id,
    measuredAt: data.measured_at,
    height: data.height ? Number(data.height) : null,
    weight: data.weight ? Number(data.weight) : null,
    footSize: data.foot_size ? Number(data.foot_size) : null,
    headCircumference: data.head_circumference
      ? Number(data.head_circumference)
      : null,
  };
};

/**
 * 성장 기록 삭제
 */
export const deleteGrowthRecord = async (client: Client, recordId: string) => {
  const { error } = await client
    .from("growth_records")
    .delete()
    .eq("id", recordId);

  if (error) throw error;

  return { success: true };
};

/**
 * 성장 기록 한 줄에는 신장·체중·발·머리둘레가 함께 들어갈 수 있다 (자녀 화면 입력 시트는 한 번에 여러 값 저장).
 * 상세 화면은 측정값 하나 단위로 보여주므로, 수정·삭제도 "그 값 하나"만 건드려야 같은 날 잰 다른 값이 보존된다.
 */
export type GrowthField = "height" | "weight" | "footSize" | "headCircumference";

const GROWTH_COLUMN = {
  height: "height",
  weight: "weight",
  footSize: "foot_size",
  headCircumference: "head_circumference",
} as const;

const getOwnGrowthRow = async (
  client: Client,
  childId: string,
  recordId: string
) => {
  const { data, error } = await client
    .from("growth_records")
    .select("*")
    .eq("id", recordId)
    .eq("child_id", childId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("기록을 찾을 수 없어요.");
  return data;
};

type GrowthUpdate = Tables["growth_records"]["Update"];

/** 컬럼 하나만 바꾸는 update 객체 — 계산된 키는 타입이 string으로 넓어져서 여기서 좁힌다 */
const setColumn = (field: GrowthField, value: number | null): GrowthUpdate =>
  ({ [GROWTH_COLUMN[field]]: value, updated_at: new Date().toISOString() }) as GrowthUpdate;

const hasOtherValues = (
  row: Tables["growth_records"]["Row"],
  field: GrowthField
) =>
  (Object.keys(GROWTH_COLUMN) as GrowthField[]).some(
    (f) => f !== field && row[GROWTH_COLUMN[f]] !== null
  );

/**
 * 측정값 하나 수정 (값·측정일)
 * - 날짜가 그대로이거나 그 줄에 이 값만 있으면 → 그 줄을 고친다
 * - 날짜를 바꿨는데 같은 줄에 다른 값이 있으면 → 새 날짜로 새 줄을 만들고 기존 줄에선 이 값만 비운다
 *   (새 줄 먼저 만든다 — 중간에 실패해도 값이 사라지지 않고 최악이 중복)
 */
export const updateGrowthValue = async (
  client: Client,
  input: {
    childId: string;
    recordId: string;
    field: GrowthField;
    value: number;
    measuredAt: string;
  }
) => {
  const { childId, recordId, field, value, measuredAt } = input;
  const row = await getOwnGrowthRow(client, childId, recordId);

  if (row.measured_at === measuredAt || !hasOtherValues(row, field)) {
    const { error } = await client
      .from("growth_records")
      .update({ ...setColumn(field, value), measured_at: measuredAt })
      .eq("id", recordId);
    if (error) throw error;
    return;
  }

  await createGrowthRecord(client, { childId, measuredAt, [field]: value });
  const { error } = await client
    .from("growth_records")
    .update(setColumn(field, null))
    .eq("id", recordId);
  if (error) throw error;
};

/**
 * 측정값 하나 삭제 — 같은 줄에 다른 값이 남아 있으면 이 값만 비우고, 없으면 줄을 지운다
 */
export const deleteGrowthValue = async (
  client: Client,
  input: { childId: string; recordId: string; field: GrowthField }
) => {
  const { childId, recordId, field } = input;
  const row = await getOwnGrowthRow(client, childId, recordId);

  if (!hasOtherValues(row, field)) {
    await deleteGrowthRecord(client, recordId);
    return;
  }

  const { error } = await client
    .from("growth_records")
    .update(setColumn(field, null))
    .eq("id", recordId);
  if (error) throw error;
};

/**
 * 여러 성장 기록 한번에 추가 (자녀 등록 시 초기 데이터 입력용)
 */
export const createGrowthRecordsBatch = async (
  client: Client,
  childId: string,
  records: Omit<CreateGrowthRecordInput, "childId">[]
) => {
  const insertData = records
    .filter(
      (r) =>
        r.height !== undefined ||
        r.weight !== undefined ||
        r.footSize !== undefined ||
        r.headCircumference !== undefined
    )
    .map((record) => ({
      child_id: childId,
      measured_at: record.measuredAt,
      height: record.height ?? null,
      weight: record.weight ?? null,
      foot_size: record.footSize ?? null,
      head_circumference: record.headCircumference ?? null,
    }));

  if (insertData.length === 0) {
    return [];
  }

  const { data, error } = await client
    .from("growth_records")
    .insert(insertData)
    .select();

  if (error) throw error;

  return data.map((record) => ({
    id: record.id,
    childId: record.child_id,
    measuredAt: record.measured_at,
    height: record.height ? Number(record.height) : null,
    weight: record.weight ? Number(record.weight) : null,
    footSize: record.foot_size ? Number(record.foot_size) : null,
    headCircumference: record.head_circumference
      ? Number(record.head_circumference)
      : null,
  }));
};
