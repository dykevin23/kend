/**
 * 운영 알림 남기기·자동 해결 (서버 전용 — secret 키, 2026-12 #9)
 * 배경: app/features/ops/schema.ts · app/sql/functions/ops_alerts.sql
 * 알림을 남기다 실패해도 본 처리(환불·결제)는 막지 않는다 — 로그만
 */
import { makeAdminClient } from "~/lib/supa-admin.server";

export type OpsAlertKind = "refund_failed" | "return_refund_failed" | "void_failed" | "tracking_failed";

export async function raiseOpsAlert(alert: {
  kind: OpsAlertKind;
  targetId: string;
  title: string;
  detail?: string | null;
  orderNumber?: string | null;
}): Promise<void> {
  try {
    const { error } = await makeAdminClient().rpc("raise_ops_alert", {
      p_kind: alert.kind,
      p_target_id: alert.targetId,
      p_title: alert.title,
      p_detail: alert.detail ?? undefined,
      p_order_number: alert.orderNumber ?? undefined,
    });
    if (error) console.error("[ops-alert] raise failed:", alert.kind, alert.targetId, error.message);
  } catch (e) {
    console.error("[ops-alert] raise failed:", alert.kind, alert.targetId, e);
  }
}

/** 재시도 성공 → 열린 알림 자동 해결 (없으면 아무 일 없음) */
export async function resolveOpsAlert(kind: OpsAlertKind, targetId: string): Promise<void> {
  try {
    const { error } = await makeAdminClient().rpc("resolve_ops_alert", { p_kind: kind, p_target_id: targetId });
    if (error) console.error("[ops-alert] resolve failed:", kind, targetId, error.message);
  } catch (e) {
    console.error("[ops-alert] resolve failed:", kind, targetId, e);
  }
}
