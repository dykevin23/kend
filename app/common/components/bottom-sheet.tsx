import type { Dispatch, SetStateAction } from "react";
import { Sheet, SheetContent, SheetTitle } from "./ui/sheet";

interface BottomSheetProps {
  open: boolean;
  setOpen: Dispatch<SetStateAction<boolean>>;
  /** 화면 읽기 프로그램용 제목 (화면엔 안 보임) — Radix Dialog는 제목이 없으면 접근성 경고를 낸다 */
  title: string;
  children: React.ReactNode;
}

export default function BottomSheet({
  open,
  setOpen,
  title,
  children,
}: BottomSheetProps) {
  return (
    <Sheet open={open}>
      <SheetContent
        className="pb-[max(2rem,var(--safe-area-inset-bottom))] pt-2.5 rounded-t-[26px] border-none shadow-[0_-20px_50px_rgba(11,33,56,0.3)] flex px-5 flex-col items-start"
        side="bottom"
        onClose={() => setOpen(false)}
        aria-describedby={undefined}
      >
        <SheetTitle className="sr-only">{title}</SheetTitle>
        <div className="w-10 h-1 mx-auto rounded-full bg-gray-200" />
        {children}
      </SheetContent>
    </Sheet>
  );
}
