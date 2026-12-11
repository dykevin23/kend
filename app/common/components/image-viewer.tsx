import * as DialogPrimitive from "@radix-ui/react-dialog";
import { XIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface ImageViewerProps {
  images: string[];
  /** 열려 있으면 처음 보여줄 사진 순서, 닫혀 있으면 null */
  openIndex: number | null;
  onClose: () => void;
  alt?: string;
}

/**
 * 사진 확대 보기 (리뷰 사진 등 공용)
 *
 * 화면 전체를 덮는 검은 배경에 사진을 화면 너비로 보여주고, 좌우로 넘겨 다른 사진을 본다.
 * 넘기기는 CSS scroll-snap(브라우저 기본 스크롤)이라 별도 제스처 라이브러리가 필요 없다.
 * 앱 전체가 확대 불가(viewport user-scalable=no)라 손가락 확대는 지원하지 않는다.
 */
export default function ImageViewer({ images, openIndex, onClose, alt = "사진" }: ImageViewerProps) {
  const open = openIndex !== null;
  const [current, setCurrent] = useState(openIndex ?? 0);
  const trackRef = useRef<HTMLDivElement>(null);

  // 열릴 때 누른 사진 위치로 이동
  useEffect(() => {
    if (openIndex === null) return;
    setCurrent(openIndex);
    const frame = requestAnimationFrame(() => {
      const track = trackRef.current;
      if (track) track.scrollTo({ left: track.clientWidth * openIndex, behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [openIndex]);

  const handleScroll = () => {
    const track = trackRef.current;
    if (!track || track.clientWidth === 0) return;
    setCurrent(Math.round(track.scrollLeft / track.clientWidth));
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/95" />
        <DialogPrimitive.Content
          className="fixed inset-0 z-50 flex flex-col outline-none"
          aria-describedby={undefined}
          onClick={onClose}
        >
          <DialogPrimitive.Title className="sr-only">{alt} 크게 보기</DialogPrimitive.Title>

          <div
            className="flex items-center justify-between px-4 pt-[calc(env(safe-area-inset-top,0px)+12px)] pb-3 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="text-sm tabular-nums">
              {images.length > 1 ? `${current + 1} / ${images.length}` : ""}
            </span>
            <DialogPrimitive.Close
              className="flex size-10 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-white"
              aria-label="닫기"
            >
              <XIcon className="size-6" />
            </DialogPrimitive.Close>
          </div>

          <div
            ref={trackRef}
            onScroll={handleScroll}
            className="flex flex-1 min-h-0 snap-x snap-mandatory overflow-x-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {images.map((url, index) => (
              <div
                key={url}
                className="flex w-full h-full shrink-0 snap-center items-center justify-center"
              >
                <img
                  src={url}
                  alt={`${alt} ${index + 1}`}
                  className="max-w-full max-h-full object-contain"
                  onClick={(e) => e.stopPropagation()}
                />
              </div>
            ))}
          </div>

          <div className="pb-[calc(env(safe-area-inset-bottom,0px)+16px)]" />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
