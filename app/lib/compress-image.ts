/**
 * 업로드 전 사진 줄이기 (브라우저 전용, 2026-12)
 *
 * iPhone 원본 사진은 3~10MB라 Storage 버킷 제한(5MB)과 Vercel 요청 제한(4.5MB)에 걸리고,
 * HEIC 형식은 업로드 허용 형식(JPG·PNG·WebP)이 아니다. 긴 변을 maxSize px로 줄이고 JPEG로 다시 저장한다.
 *
 * - 이미 작은 JPEG·PNG·WebP(1MB 이하, 크기 제한 안)는 그대로 둔다 (화질 손실 없이)
 * - 사진을 읽지 못하면(지원하지 않는 형식 등) 원본을 돌려준다 → 이후 validateImageFile이 안내
 * - 투명 배경 PNG는 흰 배경으로 바뀐다 (사진 용도라 문제없음)
 */
export async function compressImage(
  file: File,
  { maxSize = 1600, quality = 0.85 }: { maxSize?: number; quality?: number } = {}
): Promise<File> {
  if (typeof window === "undefined") return file;

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await loadImage(objectUrl);
    const { naturalWidth: width, naturalHeight: height } = image;
    if (!width || !height) return file;

    const isAllowedType = ["image/jpeg", "image/png", "image/webp"].includes(file.type);
    const fitsSize = Math.max(width, height) <= maxSize;
    if (isAllowedType && fitsSize && file.size <= 1024 * 1024) return file;

    const scale = Math.min(1, maxSize / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", quality)
    );
    if (!blob) return file;

    const baseName = file.name.replace(/\.[^.]+$/, "") || "photo";
    return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("이미지를 읽을 수 없어요."));
    image.src = src;
  });
