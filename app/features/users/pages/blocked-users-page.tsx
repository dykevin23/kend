import { DateTime } from "luxon";
import { redirect, useFetcher, useLoaderData } from "react-router";
import Content from "~/common/components/content";
import { Button } from "~/common/components/ui/button";
import { getBlockedUsers } from "~/features/reviews/queries";
import { makeSSRClient } from "~/supa-client";
import type { Route } from "./+types/blocked-users-page";

/**
 * 차단한 사용자 (2026-12, Apple 1.2) — 차단한 회원의 리뷰는 상품 화면에서 보이지 않는다.
 * 해제는 리뷰 action(intent=unblock)으로 처리하고 목록은 재검증으로 갱신된다.
 */
export const loader = async ({ request }: Route.LoaderArgs) => {
  const { client, headers } = makeSSRClient(request);
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return redirect("/auth/login", { headers });

  const blockedUsers = await getBlockedUsers(client, user.id);
  return { blockedUsers };
};

export default function BlockedUsersPage() {
  const { blockedUsers } = useLoaderData<typeof loader>();

  return (
    <Content headerPorps={{ title: "차단한 사용자", useRight: false }}>
      {blockedUsers.length === 0 ? (
        <div className="flex w-full flex-col items-center gap-1 py-20">
          <span className="text-muted">차단한 사용자가 없어요</span>
          <span className="text-xs text-muted/60">리뷰의 ⋯ 메뉴에서 차단할 수 있어요</span>
        </div>
      ) : (
        <ul className="flex w-full flex-col">
          {blockedUsers.map((blocked) => (
            <BlockedUserRow key={blocked.userId} {...blocked} />
          ))}
        </ul>
      )}
    </Content>
  );
}

function BlockedUserRow({ userId, nickname, blockedAt }: { userId: string; nickname: string; blockedAt: string }) {
  const fetcher = useFetcher<{ success: boolean; error?: string }>();
  const isPending = fetcher.state !== "idle";

  return (
    <li className="flex items-center justify-between gap-3 px-4 py-4 border-b border-muted/20">
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-medium">{nickname}</span>
        <span className="text-xs text-muted/60">
          {DateTime.fromISO(blockedAt).toFormat("yy.MM.dd")} 차단
        </span>
      </div>
      <Button
        variant="outline"
        size="sm"
        className="text-xs shrink-0"
        disabled={isPending}
        onClick={() =>
          fetcher.submit(
            { intent: "unblock", userId },
            { method: "post", action: "/myPage/reviews/action" }
          )
        }
      >
        {isPending ? "해제 중..." : "차단 해제"}
      </Button>
      {fetcher.data?.success === false && (
        <span className="sr-only" role="alert">{fetcher.data.error}</span>
      )}
    </li>
  );
}
