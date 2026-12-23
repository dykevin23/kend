interface ProductSizeDescriptionProps {
  productName: string;
  /** 사이즈표 이미지 url (표시 순서대로). 빈 배열이면 부모가 섹션 자체를 렌더하지 않는다. */
  images: string[];
  /** 기본 안내 문구 표시 여부 — 판매자 이미지에 비슷한 문구가 있으면 seller에서 끈다 */
  showNotice: boolean;
}

export default function ProductSizeDescription({
  productName,
  images,
  showNotice,
}: ProductSizeDescriptionProps) {
  return (
    <div className="flex flex-col items-start gap-2.5 self-stretch">
      <div className="flex flex-col justify-center items-center self-stretch">
        {images.map((imageUrl, index) => (
          <img
            key={imageUrl}
            className="w-full"
            src={imageUrl}
            alt={`${productName} 사이즈표 ${index + 1}`}
          />
        ))}
      </div>
      {showNotice && (
        <span className="w-full px-4 text-center text-xs leading-[100%] tracking-[-0.4px] text-muted-foreground">
          디자인, 소재, 측정 방법에 따라 오차가 있을 수 있습니다.
        </span>
      )}
    </div>
  );
}
