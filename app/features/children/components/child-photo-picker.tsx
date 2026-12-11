import { useEffect, useRef, useState } from "react";
import Camera from "~/assets/images/camera";
import ProfileIcon from "~/assets/images/profile-icon";
import { compressImage } from "~/lib/compress-image";
import { validateImageFile } from "~/lib/validate-image";
import { browserClient } from "~/supa-client";
import { uploadChildPhoto } from "../mutations";

interface ChildPhotoPickerProps {
  /** 지금 저장된 사진 주소 (없으면 기본 아이콘) */
  currentUrl?: string | null;
  alt: string;
  /** 업로드 중에는 저장 버튼을 막는다 */
  onUploadingChange?: (uploading: boolean) => void;
}

/**
 * 자녀 사진 고르기 (등록·수정 화면 공용, 2026-12)
 *
 * 사진을 고르면 바로 줄여서(compressImage) Storage에 올리고, 폼에는 주소만 숨은 칸
 * (name="profileImageUrl")으로 보낸다 — 사진을 서버로 보내면 Vercel 4.5MB 제한(413)에 걸렸다.
 * 사진을 바꾸지 않으면 숨은 칸이 없어 서버는 기존 사진을 그대로 둔다.
 */
export default function ChildPhotoPicker({ currentUrl, alt, onUploadingChange }: ChildPhotoPickerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 사진이 없거나 못 불러오면 기본 아이콘 — 표시할 주소가 바뀌면 다시 시도
  const [failed, setFailed] = useState(false);

  const displayUrl = previewUrl ?? currentUrl ?? null;
  useEffect(() => setFailed(false), [displayUrl]);
  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const original = e.target.files?.[0];
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (!original) return;

    setError(null);
    setIsUploading(true);
    onUploadingChange?.(true);
    try {
      const file = await compressImage(original);
      const invalid = validateImageFile(file);
      if (invalid) {
        setError(invalid);
        return;
      }
      setPreviewUrl(URL.createObjectURL(file));
      setUploadedUrl(await uploadChildPhoto(browserClient, file));
    } catch (uploadError) {
      setPreviewUrl(null);
      setError(uploadError instanceof Error ? uploadError.message : "사진을 올리지 못했어요. 다시 시도해 주세요.");
    } finally {
      setIsUploading(false);
      onUploadingChange?.(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-2 py-6">
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        disabled={isUploading}
        className="size-26 shrink-0 aspect-square rounded-full relative"
        aria-label="자녀 사진 바꾸기"
      >
        <div className="w-full h-full rounded-full overflow-hidden bg-muted">
          {displayUrl && !failed ? (
            <img
              src={displayUrl}
              alt={alt}
              className="w-full h-full object-cover"
              onError={() => setFailed(true)}
            />
          ) : (
            <ProfileIcon />
          )}
        </div>
        {isUploading && (
          <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 text-[11px] text-white">
            올리는 중
          </div>
        )}
        <div className="absolute -right-0.5 -bottom-0.5 flex size-7 p-1 justify-center items-center shrink-0 aspect-square rounded-full bg-white border border-muted/30">
          <Camera />
        </div>
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />
      {uploadedUrl && <input type="hidden" name="profileImageUrl" value={uploadedUrl} />}
      {error && <p className="px-4 text-xs text-red-500 text-center">{error}</p>}
    </div>
  );
}
