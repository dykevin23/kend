import { DateTime } from "luxon";
import { Link, useLoaderData, useLocation } from "react-router";
import Content from "~/common/components/content";
import { makeSSRClient } from "~/supa-client";
import LegalDocumentView from "../components/legal-document-view";
import { getLegalDocument, getLegalDocumentVersions, type LegalDocumentType } from "../queries";
import type { Route } from "./+types/legal-document-page";

/**
 * 약관·처리방침 화면 (공개 /terms 등 + 마이페이지 /myPage/terms 등 공용, 2026-12)
 * 주소 끝으로 문서 종류를 정하고 DB의 지금 시행 중인 버전을 보여준다. ?version=N 이면 그 버전(이전 버전 보기).
 * 비로그인도 볼 수 있다 (legal_documents 공개 버전만 비로그인 조회 허용 — RLS).
 */
const TYPE_BY_SLUG: Record<string, { type: LegalDocumentType; title: string }> = {
  terms: { type: "TERMS", title: "이용 약관" },
  privacy: { type: "PRIVACY", title: "개인정보 처리 방침" },
  "refund-policy": { type: "REFUND", title: "교환·반품·환불 정책" },
  marketing: { type: "MARKETING", title: "마케팅 정보 수신 동의" },
};

export const loader = async ({ request }: Route.LoaderArgs) => {
  const url = new URL(request.url);
  const slug = url.pathname.split("/").filter(Boolean).at(-1) ?? "";
  const meta = TYPE_BY_SLUG[slug];
  if (!meta) throw new Response("문서를 찾을 수 없어요.", { status: 404 });

  const { client } = makeSSRClient(request);
  const versionParam = Number(url.searchParams.get("version"));
  const [document, versions] = await Promise.all([
    getLegalDocument(client, meta.type, Number.isInteger(versionParam) && versionParam > 0 ? versionParam : null),
    getLegalDocumentVersions(client, meta.type),
  ]);
  if (!document) throw new Response("문서를 찾을 수 없어요.", { status: 404 });

  return { title: meta.title, document, versions, currentVersion: versions[0]?.version ?? null };
};

export default function LegalDocumentPage() {
  const { title, document, versions, currentVersion } = useLoaderData<typeof loader>();
  const { pathname } = useLocation();
  const isOld = currentVersion !== null && document.version !== currentVersion;

  return (
    <Content headerPorps={{ title, useRight: false }}>
      {isOld && (
        <div className="mx-4 mt-4 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
          이전 버전(v{document.version})이에요.{" "}
          <Link to={pathname} replace className="underline">
            현재 버전 보기
          </Link>
        </div>
      )}
      <LegalDocumentView
        title={document.title}
        version={document.version}
        effectiveAt={document.effective_at}
        content={document.content}
      />
      {versions.length > 1 && (
        <nav aria-label="이전 버전" className="mx-4 mb-8 flex flex-col gap-1 border-t border-gray-100 pt-4">
          <span className="text-xs font-bold text-gray-900">버전 기록</span>
          {versions.map((v) => (
            <Link
              key={v.version}
              to={v.version === currentVersion ? pathname : `${pathname}?version=${v.version}`}
              replace
              className={
                v.version === document.version
                  ? "text-xs font-bold text-primary"
                  : "text-xs text-muted underline"
              }
            >
              v{v.version} · {DateTime.fromISO(v.effective_at).setZone("Asia/Seoul").toFormat("yyyy.MM.dd")} 시행
              {v.summary ? ` — ${v.summary}` : ""}
            </Link>
          ))}
        </nav>
      )}
    </Content>
  );
}
