import { useState, useEffect, useRef, type ChangeEvent } from "react";
import { useGoBack } from "~/hooks/useGoBack";
import { useFetcher, useLoaderData, useNavigate } from "react-router";
import { Camera, Loader2, User } from "lucide-react";
import Content from "~/common/components/content";
import { Button } from "~/common/components/ui/button";
import TextField from "~/common/components/text-field";
import { z } from "zod";
import { makeSSRClient, browserClient } from "~/supa-client";
import { getUserProfile } from "../queries";
import { updateUserProfile, uploadProfileImage } from "../mutations";
import { compressImage } from "~/lib/compress-image";
import { actionErrorResponse } from "~/lib/error-handler";
import { validateImageFile } from "~/lib/validate-image";

const profileSchema = z.object({
  nickname: z.string().min(1, "닉네임을 입력해주세요.").max(20, "닉네임은 20자 이하로 입력해주세요."),
  introduction: z.string().max(100, "한줄소개는 100자 이하로 입력해주세요.").optional(),
  comment: z.string().max(500, "기타 메세지는 500자 이하로 입력해주세요.").optional(),
});
import { useAlert } from "~/hooks/useAlert";
import { cn } from "~/lib/utils";
import type { Route } from "./+types/edit-profile-page";

export const loader = async ({ request }: Route.LoaderArgs) => {
  const { client } = makeSSRClient(request);
  const {
    data: { user },
  } = await client.auth.getUser();

  if (!user) {
    return { profile: null, storageImageUrl: null, email: null };
  }

  // 네이버에서 이메일 제공을 거부한 계정은 create-naver-user가 만든 임시 주소라 보여주지 않는다
  const email = user.email?.endsWith("@naver-user.local") ? null : user.email ?? null;

  try {
    const profile = await getUserProfile(client, user.id);
    const storageImageUrl = `${process.env.SUPABASE_URL}/storage/v1/object/public/profiles/${user.id}`;

    return { profile, storageImageUrl, email };
  } catch (error) {
    console.error("Failed to load profile:", error);
    return { profile: null, storageImageUrl: null, email: null };
  }
};

export const action = async ({ request }: Route.ActionArgs) => {
  const { client } = makeSSRClient(request);
  const formData = await request.formData();

  const {
    data: { user },
  } = await client.auth.getUser();

  if (!user) {
    return { success: false, error: "로그인이 필요합니다." };
  }

  const result = profileSchema.safeParse({
    nickname: formData.get("nickname")?.toString().trim() ?? "",
    introduction: formData.get("introduction")?.toString().trim() || undefined,
    comment: formData.get("comment")?.toString().trim() || undefined,
  });

  if (!result.success) {
    const firstError = result.error.errors[0]?.message ?? "입력값을 확인해주세요.";
    return { success: false, error: firstError };
  }

  const { nickname, introduction, comment } = result.data;

  try {
    await updateUserProfile(client, {
      userId: user.id,
      nickname,
      introduction: introduction || undefined,
      comment: comment || undefined,
    });

    return { success: true };
  } catch (error) {
    return actionErrorResponse(error);
  }
};

export default function EditProfilePage() {
  const { profile, storageImageUrl, email } = useLoaderData<typeof loader>();
  const fetcher = useFetcher();
  const navigate = useNavigate();
  const goBack = useGoBack(); // 기록이 없으면 상위 화면으로 (결제 복귀 등 — lib/go-back.ts)
  const { alert } = useAlert();
  const hasHandledRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [nickname, setNickname] = useState(profile?.nickname ?? "");
  const [introduction, setIntroduction] = useState(profile?.introduction ?? "");
  const [comment, setComment] = useState(profile?.comment ?? "");
  const [isUploading, setIsUploading] = useState(false);
  const [imageSrc, setImageSrc] = useState<string | null>(null);

  const isSubmitting = fetcher.state !== "idle";

  // 클라이언트에서만 이미지 로드 시도
  useEffect(() => {
    if (storageImageUrl) {
      const img = new Image();
      img.onload = () => setImageSrc(storageImageUrl);
      img.onerror = () => {
        if (profile?.avatar) {
          const socialImg = new Image();
          socialImg.onload = () => setImageSrc(profile.avatar);
          socialImg.onerror = () => setImageSrc(null);
          socialImg.src = profile.avatar;
        } else {
          setImageSrc(null);
        }
      };
      img.src = storageImageUrl;
    }
  }, [storageImageUrl, profile?.avatar]);

  const handleImageChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const original = e.target.files?.[0];
    if (!original || !profile || !storageImageUrl) return;
    // 업로드 전에 줄인다 (iPhone 원본은 5MB를 넘기 쉬움, HEIC는 JPEG로)
    const file = await compressImage(original);

    const imageError = validateImageFile(file);
    if (imageError) {
      alert({
        title: "오류",
        message: imageError,
        primaryButton: { label: "확인" },
      });
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setIsUploading(true);
    try {
      await uploadProfileImage(browserClient, profile.id, file);
      // 캐시 무효화를 위해 timestamp 추가
      setImageSrc(`${storageImageUrl}?t=${Date.now()}`);
    } catch (error) {
      console.error("Failed to upload image:", error);
      alert({
        title: "오류",
        message: "이미지 업로드에 실패했습니다.",
        primaryButton: { label: "확인" },
      });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  // 결과 처리
  useEffect(() => {
    if (fetcher.data && !hasHandledRef.current) {
      hasHandledRef.current = true;
      if (fetcher.data.success) {
        alert({
          title: "알림",
          message: "프로필이 수정되었습니다.",
          primaryButton: {
            label: "확인",
            onClick: () => goBack(),
          },
        });
      } else {
        alert({
          title: "오류",
          message: fetcher.data.error ?? "프로필 수정에 실패했습니다.",
          primaryButton: { label: "확인" },
        });
        hasHandledRef.current = false;
      }
    }
  }, [fetcher.data]);

  const handleSubmit = () => {
    hasHandledRef.current = false;
    fetcher.submit(
      {
        nickname,
        introduction,
        comment,
      },
      { method: "POST" }
    );
  };

  if (!profile) {
    return (
      <Content headerPorps={{ title: "프로필 수정", useRight: false }}>
        <div className="flex items-center justify-center h-full">
          <span className="text-gray-500">로그인이 필요합니다.</span>
        </div>
      </Content>
    );
  }

  return (
    <Content
      headerPorps={{ title: "프로필 수정", useRight: false }}
      footer={
        <Button
          className="flex w-full h-12.5 rounded-full"
          onClick={handleSubmit}
          disabled={isSubmitting || !nickname.trim()}
        >
          {isSubmitting ? "저장 중..." : "저장하기"}
        </Button>
      }
    >
      <div className="flex flex-col w-full">
        {/* 프로필 이미지 */}
        <div className="flex justify-center py-6">
          <div className="relative">
            <div
              className={cn(
                "w-28 h-28 rounded-full overflow-hidden",
                "bg-gray-200 flex items-center justify-center"
              )}
            >
              {isUploading ? (
                <Loader2 className="w-8 h-8 text-gray-400 animate-spin" />
              ) : imageSrc ? (
                <img
                  src={imageSrc}
                  alt=""
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-12 h-12 text-gray-400" />
              )}
            </div>
            {/* 카메라 아이콘 */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className={cn(
                "absolute bottom-0 right-0",
                "w-8 h-8 rounded-full",
                "bg-white border border-gray-200 shadow-sm",
                "flex items-center justify-center",
                "disabled:opacity-50"
              )}
            >
              <Camera className="w-4 h-4 text-gray-500" />
            </button>
          </div>
        </div>

        {/* 이름 · 로그인 계정 — 가입 시 받은 정보라 읽기 전용 ('Anonymous'는 이름 없는 가입의 기본값) */}
        {profile.username && profile.username !== "Anonymous" && (
          <TextField
            id="username"
            label="이름"
            type="text"
            value={profile.username}
            readOnly
            className="bg-gray-50 text-gray-500 focus-visible:border-gray-200"
          />
        )}
        {email && (
          <TextField
            id="email"
            label="로그인 계정"
            type="email"
            value={email}
            readOnly
            className="bg-gray-50 text-gray-500 focus-visible:border-gray-200"
          />
        )}

        {/* 닉네임 */}
        <TextField
          id="nickname"
          label="닉네임"
          type="text"
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          placeholder="닉네임을 입력해주세요"
        />

        {/* 한줄소개 */}
        <TextField
          id="introduction"
          label="한줄소개"
          type="text"
          value={introduction}
          onChange={(e) => setIntroduction(e.target.value)}
          placeholder="한줄소개를 입력해주세요"
        />

        {/* 기타 메세지 */}
        <TextField
          id="comment"
          label="기타 메세지"
          multiline
          rows={5}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="기타 메세지를 입력해주세요"
        />
      </div>
    </Content>
  );
}
