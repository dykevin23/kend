import { useCallback } from "react";
import { useLocation, useNavigate } from "react-router";
import { hasInAppHistory, parentPathOf } from "~/lib/go-back";

/**
 * 논리적 뒤로가기 (설명: app/lib/go-back.ts)
 * - 앱 안 기록이 있으면 한 칸 뒤로
 * - 없으면(결제·외부 화면 복귀, 알림으로 바로 진입) 상위 화면으로 replace — 다시 뒤로 가도 그 화면으로 안 돌아옴
 * @returns 처리했으면 true, 하단 탭 맨 위라 갈 곳이 없으면 false
 */
export function useGoBack() {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return useCallback((): boolean => {
    if (hasInAppHistory()) {
      navigate(-1);
      return true;
    }
    const parent = parentPathOf(pathname);
    if (!parent) return false;
    navigate(parent, { replace: true });
    return true;
  }, [navigate, pathname]);
}
