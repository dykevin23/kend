import { useEffect, useState } from "react";
import { useFetcher } from "react-router";
import { MoreHorizontal } from "lucide-react";
import BottomSheet from "~/common/components/bottom-sheet";
import { Button } from "~/common/components/ui/button";
import { useAlert } from "~/hooks/useAlert";
import { cn } from "~/lib/utils";

const REPORT_REASONS = [
  { value: "SPAM", label: "스팸·광고" },
  { value: "ABUSIVE", label: "욕설·비방" },
  { value: "SEXUAL", label: "음란·선정적인 내용" },
  { value: "PERSONAL_INFO", label: "개인정보 노출" },
  { value: "IRRELEVANT", label: "상품과 관련 없는 내용" },
  { value: "OTHER", label: "기타" },
] as const;

interface ReviewMoreMenuProps {
  reviewId: string;
  authorId: string;
  authorName: string;
  /** 내가 신고했고 아직 처리 전이면 "신고 취소"를 보여준다 */
  isReported?: boolean;
  /** 차단 확정 즉시 화면에서 숨기기 (서버 재검증을 기다리지 않음) */
  onBlock?: (authorId: string) => void;
  /** 서버 저장 실패 시 다시 보이기 */
  onBlockFailed?: (authorId: string) => void;
}

type ActionResult = { success: boolean; error?: string; alreadyReported?: boolean };

/**
 * 남의 리뷰 "⋯" 메뉴 — 신고하기(이미 신고했으면 신고 취소) / 이 사용자 차단하기 (2026-12, Apple 1.2)
 * 차단하면 상품 화면이 다시 불러와지며 그 회원의 리뷰가 빠진다(fetcher 제출 후 재검증).
 */
export default function ReviewMoreMenu({
  reviewId,
  authorId,
  authorName,
  isReported = false,
  onBlock,
  onBlockFailed,
}: ReviewMoreMenuProps) {
  const fetcher = useFetcher<ActionResult>();
  const { alert } = useAlert();
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const [detail, setDetail] = useState("");
  const [pending, setPending] = useState<"report" | "cancel" | "block" | null>(null);
  // 신고·취소 성공 시 화면을 다시 불러오지 않아도 버튼이 바로 바뀌도록 직접 들고 있는다
  const [reported, setReported] = useState(isReported);
  useEffect(() => setReported(isReported), [isReported]);
  const isBusy = fetcher.state !== "idle";

  useEffect(() => {
    if (fetcher.state !== "idle" || !fetcher.data || !pending) return;
    const done = pending;
    setPending(null);
    if (!fetcher.data.success) {
      if (done === "block") onBlockFailed?.(authorId);
      alert({ title: "처리하지 못했어요", message: fetcher.data.error ?? "다시 시도해 주세요.", primaryButton: { label: "확인" } });
      return;
    }
    if (done === "cancel") {
      setReported(false);
      alert({ title: "신고를 취소했어요", primaryButton: { label: "확인" } });
    } else if (done === "report") {
      setReported(true);
      setReportOpen(false);
      setReason(null);
      setDetail("");
      alert({
        title: fetcher.data.alreadyReported ? "이미 신고한 리뷰예요" : "신고가 접수됐어요",
        message: "운영자가 확인한 뒤 운영 정책에 따라 조치할게요.",
        primaryButton: { label: "확인" },
      });
    } else {
      alert({
        title: "차단했어요",
        message: `${authorName}님의 리뷰가 더 이상 보이지 않아요. 마이페이지 > 차단한 사용자에서 해제할 수 있어요.`,
        primaryButton: { label: "확인" },
      });
    }
  }, [fetcher.state, fetcher.data]);

  const submitReport = () => {
    if (!reason) return;
    setPending("report");
    fetcher.submit(
      { intent: "report", reviewId, reason, detail },
      { method: "post", action: "/myPage/reviews/action" }
    );
  };

  const confirmCancelReport = () => {
    setMenuOpen(false);
    alert({
      title: "신고를 취소할까요?",
      message: "운영자가 아직 확인하지 않은 신고만 취소할 수 있어요.",
      primaryButton: {
        label: "신고 취소",
        onClick: () => {
          setPending("cancel");
          fetcher.submit(
            { intent: "cancel_report", reviewId },
            { method: "post", action: "/myPage/reviews/action" }
          );
        },
      },
      secondaryButton: { label: "닫기" },
    });
  };

  const confirmBlock = () => {
    setMenuOpen(false);
    alert({
      title: `${authorName}님을 차단할까요?`,
      message: "차단하면 이 회원이 쓴 리뷰가 보이지 않아요.",
      primaryButton: {
        label: "차단",
        onClick: () => {
          onBlock?.(authorId);
          setPending("block");
          fetcher.submit(
            { intent: "block", userId: authorId },
            { method: "post", action: "/myPage/reviews/action" }
          );
        },
      },
      secondaryButton: { label: "취소" },
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setMenuOpen(true)}
        className="flex size-8 items-center justify-center rounded-full text-muted/60 focus-visible:outline-2 focus-visible:outline-primary"
        aria-label="리뷰 더보기"
      >
        <MoreHorizontal className="size-4" />
      </button>

      <BottomSheet open={menuOpen} setOpen={setMenuOpen} title="리뷰 더보기">
        <div className="flex w-full flex-col pt-3">
          {reported ? (
            <button type="button" className="py-3.5 text-left text-sm" onClick={confirmCancelReport}>
              신고 취소
            </button>
          ) : (
            <button
              type="button"
              className="py-3.5 text-left text-sm"
              onClick={() => {
                setMenuOpen(false);
                setReportOpen(true);
              }}
            >
              신고하기
            </button>
          )}
          <button type="button" className="py-3.5 text-left text-sm text-red-500" onClick={confirmBlock}>
            이 사용자 차단하기
          </button>
        </div>
      </BottomSheet>

      <BottomSheet open={reportOpen} setOpen={setReportOpen} title="리뷰 신고">
        <div className="flex w-full flex-col gap-3 pt-3">
          <span className="text-base font-bold">리뷰 신고</span>
          <span className="text-xs text-muted">신고 사유를 선택해 주세요. 여러 회원이 신고하면 바로 숨겨지고, 운영자가 확인해요.</span>
          <div className="flex flex-col" role="radiogroup" aria-label="신고 사유">
            {REPORT_REASONS.map((item) => (
              <button
                key={item.value}
                type="button"
                role="radio"
                aria-checked={reason === item.value}
                onClick={() => setReason(item.value)}
                className={cn(
                  "flex items-center justify-between py-3 text-left text-sm border-b border-muted/10",
                  reason === item.value && "font-bold text-primary"
                )}
              >
                {item.label}
                <span
                  className={cn(
                    "size-4 rounded-full border",
                    reason === item.value ? "border-primary bg-primary" : "border-muted/40"
                  )}
                />
              </button>
            ))}
          </div>
          {reason === "OTHER" && (
            <textarea
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
              maxLength={500}
              rows={3}
              placeholder="신고 내용을 적어 주세요 (선택)"
              className="w-full rounded-md border border-input px-3 py-2 text-sm outline-none resize-none focus-visible:border-ring"
            />
          )}
          <Button variant="secondary" className="w-full" disabled={!reason || isBusy} onClick={submitReport}>
            {isBusy ? "접수 중..." : "신고하기"}
          </Button>
        </div>
      </BottomSheet>
    </>
  );
}
