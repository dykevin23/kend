import { DateTime } from "luxon";

/**
 * 약관 본문 그리기 — 간단한 텍스트 규칙 (kend-seller 작성 화면 미리보기와 같은 규칙)
 *   "# 제목"  → 장 제목
 *   "## 제목" → 조 제목
 *   그 외      → 본문 (빈 줄로 단락 구분, 줄바꿈 유지)
 */
type Block = { kind: "chapter" | "article" | "text"; text: string };

export const parseLegalContent = (content: string): Block[] => {
  const blocks: Block[] = [];
  let buffer: string[] = [];
  const flush = () => {
    const text = buffer.join("\n").trim();
    if (text) blocks.push({ kind: "text", text });
    buffer = [];
  };
  for (const line of content.split("\n")) {
    if (line.startsWith("## ")) {
      flush();
      blocks.push({ kind: "article", text: line.slice(3).trim() });
    } else if (line.startsWith("# ")) {
      flush();
      blocks.push({ kind: "chapter", text: line.slice(2).trim() });
    } else {
      buffer.push(line);
    }
  }
  flush();
  return blocks;
};

export default function LegalDocumentView({
  title,
  version,
  effectiveAt,
  content,
}: {
  title: string;
  version: number;
  effectiveAt: string;
  content: string;
}) {
  const blocks = parseLegalContent(content);
  return (
    <article className="flex flex-col w-full px-4 py-5 gap-4">
      <header className="flex flex-col gap-1">
        <h1 className="text-lg font-bold leading-6">{title}</h1>
        <span className="text-xs text-muted">
          v{version} · 시행일 {DateTime.fromISO(effectiveAt).setZone("Asia/Seoul").toFormat("yyyy년 M월 d일")}
        </span>
      </header>
      <div className="flex flex-col gap-3">
        {blocks.map((block, index) =>
          block.kind === "chapter" ? (
            <h2 key={index} className="pt-2 text-base font-bold text-gray-900">
              {block.text}
            </h2>
          ) : block.kind === "article" ? (
            <h3 key={index} className="pt-1 text-sm font-bold leading-5">
              {block.text}
            </h3>
          ) : (
            <p key={index} className="text-sm text-muted leading-5 whitespace-pre-line break-keep">
              {block.text}
            </p>
          )
        )}
      </div>
    </article>
  );
}
