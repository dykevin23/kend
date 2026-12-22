import type { ClientLoaderFunctionArgs } from "react-router";

type CachedClientLoader<T> = ((
  args: ClientLoaderFunctionArgs
) => Promise<T>) & { hydrate: true; invalidate: (key?: string) => void };

/**
 * iOS swipe back 등 POP 네비게이션 시 loader 재실행을 막기 위한 캐시된 clientLoader.
 *
 * 사용:
 *   export const loader = async ({ request }: Route.LoaderArgs) => { ... };
 *   export const clientLoader = makeCachedClientLoader<Awaited<ReturnType<typeof loader>>>();
 *
 * - URL(pathname + search) 단위로 클라이언트에 캐시
 * - 첫 hydration에도 적용 (hydrate = true 자동 설정)
 * - mutation 후에는 `clientLoader.invalidate(pathname + search)`(또는 인자 없이 전체 삭제) 호출 후
 *   `useRevalidator().revalidate()`로 재검증할 것 — 안 하면 캐시된 stale 데이터가 계속 보임
 *
 * destructure export(`export const { loader, clientLoader } = ...`)는
 * React Router framework mode에서 막혀있어 별도 함수로 제공.
 */
// 모든 캐시 장부 — 당겨서 새로고침이 "지금 화면" 캐시를 비울 수 있게 (어느 route의 캐시인지 몰라도 됨)
const allCaches = new Set<Map<string, unknown>>();

/**
 * 주소(pathname + search) 하나의 캐시를 모든 route에서 비운다 — 당겨서 새로고침 전에 호출 (2026-12)
 * 안 비우면 revalidate()가 clientLoader의 캐시를 그대로 돌려줘서 새 데이터를 못 가져온다
 */
export function invalidateClientCacheFor(key: string) {
  for (const cache of allCaches) cache.delete(key);
}

export function makeCachedClientLoader<T>(): CachedClientLoader<T> {
  const cache = new Map<string, T>();
  allCaches.add(cache as Map<string, unknown>);
  const fn = (async ({
    request,
    serverLoader,
  }: ClientLoaderFunctionArgs) => {
    const url = new URL(request.url);
    const key = url.pathname + url.search;
    if (cache.has(key)) return cache.get(key) as T;
    const data = (await serverLoader()) as T;
    cache.set(key, data);
    return data;
  }) as CachedClientLoader<T>;
  fn.hydrate = true;
  fn.invalidate = (key?: string) => {
    if (key) cache.delete(key);
    else cache.clear();
  };
  return fn;
}
