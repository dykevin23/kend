import { trackServer } from "~/lib/analytics.server";
import { useEffect, useState } from "react";
import { redirect, useFetcher, useLoaderData } from "react-router";
import { ChevronRight, Plus, Trash2, X } from "lucide-react";
import { useAlert } from "~/hooks/useAlert";
import Content from "~/common/components/content";
import DatePicker from "~/common/components/date-picker";
import { Button } from "~/common/components/ui/button";
import { Input } from "~/common/components/ui/input";
import { Label } from "~/common/components/ui/label";
import { makeSSRClient } from "~/supa-client";
import { actionErrorResponse } from "~/lib/error-handler";
import { getChildByCode, getGrowthRecords } from "../queries";
import {
  createGrowthRecord,
  deleteGrowthValue,
  updateGrowthValue,
} from "../mutations";
import type { Route } from "./+types/growth-detail-page";
import { cn } from "~/lib/utils";
import { format } from "date-fns";
import { ko } from "date-fns/locale";

export const loader = async ({ request, params }: Route.LoaderArgs) => {
  const { client } = makeSSRClient(request);
  const {
    data: { user },
  } = await client.auth.getUser();

  if (!user) {
    return redirect("/auth/login");
  }

  const { childId } = params;
  const childCode = parseInt(childId, 10);

  if (isNaN(childCode)) {
    throw new Response("잘못된 요청입니다.", { status: 400 });
  }

  const child = await getChildByCode(client, user.id, childCode);

  if (!child) {
    throw new Response("자녀를 찾을 수 없습니다.", { status: 404 });
  }

  const growthRecords = await getGrowthRecords(client, child.id);

  return { child, growthRecords };
};

export const action = async ({ request, params }: Route.ActionArgs) => {
  const formData = await request.formData();
  const { client } = makeSSRClient(request);
  const {
    data: { user },
  } = await client.auth.getUser();

  if (!user) {
    return { error: "로그인이 필요합니다." };
  }

  const intent = formData.get("intent") as string;

  if (intent === "addSingleGrowth") {
    const childId = formData.get("childId") as string;
    const measuredAt = formData.get("measuredAt") as string;
    const type = formData.get("type") as string;
    const value = formData.get("value") as string;

    if (!value) {
      return { error: "측정값을 입력해주세요." };
    }

    try {
      const recordData: {
        childId: string;
        measuredAt: string;
        height?: number;
        weight?: number;
        footSize?: number;
        headCircumference?: number;
      } = {
        childId,
        measuredAt,
      };

      // 타입에 따라 해당 필드만 설정
      if (type === "height") recordData.height = parseFloat(value);
      else if (type === "weight") recordData.weight = parseFloat(value);
      else if (type === "footSize") recordData.footSize = parseFloat(value);
      else if (type === "headCircumference")
        recordData.headCircumference = parseFloat(value);

      await createGrowthRecord(client, recordData);
      trackServer(request, user.id, "growth_record_added", { measure: type });

      return { success: true };
    } catch (error) {
      return actionErrorResponse(error);
    }
  }

  if (intent === "updateSingleGrowth" || intent === "deleteSingleGrowth") {
    const child = await getChildByCode(client, user.id, parseInt(params.childId, 10));
    if (!child) return { error: "자녀를 찾을 수 없습니다." };

    const recordId = formData.get("recordId")?.toString() ?? "";
    const type = formData.get("type")?.toString() as GrowthType;
    if (!recordId || !(type in GROWTH_LABELS)) {
      return { error: "잘못된 요청입니다." };
    }

    try {
      if (intent === "deleteSingleGrowth") {
        await deleteGrowthValue(client, { childId: child.id, recordId, field: type });
        trackServer(request, user.id, "growth_record_deleted", { measure: type });
        return { success: true };
      }

      const value = parseFloat(formData.get("value")?.toString() ?? "");
      const measuredAt = formData.get("measuredAt")?.toString() ?? "";
      if (!Number.isFinite(value) || value <= 0) {
        return { error: "측정값을 확인해주세요." };
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(measuredAt)) {
        return { error: "측정일을 확인해주세요." };
      }

      await updateGrowthValue(client, {
        childId: child.id,
        recordId,
        field: type,
        value,
        measuredAt,
      });
      trackServer(request, user.id, "growth_record_updated", { measure: type });
      return { success: true };
    } catch (error) {
      return actionErrorResponse(error);
    }
  }

  return { error: "잘못된 요청입니다." };
};

type GrowthType = "height" | "weight" | "footSize" | "headCircumference";

const GROWTH_LABELS: Record<
  GrowthType,
  { label: string; unit: string; placeholder: string }
> = {
  height: { label: "신장", unit: "cm", placeholder: "100.0" },
  weight: { label: "체중", unit: "kg", placeholder: "15.0" },
  footSize: { label: "발사이즈", unit: "mm", placeholder: "150" },
  headCircumference: { label: "머리둘레", unit: "cm", placeholder: "48.0" },
};

type EditingRecord = { recordId: string; value: number; measuredAt: string };

const todayString = () => format(new Date(), "yyyy-MM-dd");

/**
 * 측정값 입력 폼 — 추가·수정 공용.
 * 수정 모드(editing)면 기존 값·날짜로 채우고 삭제 버튼을 보여준다.
 */
function RecordForm({
  type,
  childId,
  editing,
  onClose,
}: {
  type: GrowthType;
  childId: string;
  editing: EditingRecord | null;
  onClose: () => void;
}) {
  // fetcher로 제출 — 성공일 때만 닫고, 실패면 폼에 문구를 보여준다
  const fetcher = useFetcher<{ success?: boolean; error?: string }>();
  const isSubmitting = fetcher.state !== "idle";
  const [error, setError] = useState<string | null>(null);
  const { confirm } = useAlert();

  useEffect(() => {
    if (fetcher.state !== "idle" || !fetcher.data) return;
    if (fetcher.data.success) onClose();
    else if (fetcher.data.error) setError(fetcher.data.error);
  }, [fetcher.state, fetcher.data, onClose]);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    const value = new FormData(e.currentTarget).get("value");
    if (!String(value ?? "").trim()) {
      e.preventDefault();
      setError("측정값을 입력해주세요.");
      return;
    }
    setError(null);
  };
  const [measuredAt, setMeasuredAt] = useState<string>(
    editing?.measuredAt ?? todayString()
  );
  const isToday = measuredAt === todayString();
  const { label, unit, placeholder } = GROWTH_LABELS[type];

  const handleDelete = () => {
    if (!editing) return;
    confirm({
      title: `${label} 기록 삭제`,
      message: "이 기록을 삭제할까요? 삭제하면 되돌릴 수 없어요.",
      primaryButton: {
        label: "삭제",
        onClick: () => {
          const formData = new FormData();
          formData.set("intent", "deleteSingleGrowth");
          formData.set("recordId", editing.recordId);
          formData.set("type", type);
          fetcher.submit(formData, { method: "post" });
        },
      },
      secondaryButton: { label: "취소" },
    });
  };

  return (
    <div className="p-4 bg-white rounded-xl border border-primary">
      <div className="flex items-center justify-between mb-4">
        <h4 className="font-medium">
          {label} {editing ? "수정" : "추가"}
        </h4>
        <Button type="button" variant="ghost" size="icon-sm" onClick={onClose}>
          <X size={20} />
        </Button>
      </div>

      <fetcher.Form method="post" onSubmit={handleSubmit}>
        <input
          type="hidden"
          name="intent"
          value={editing ? "updateSingleGrowth" : "addSingleGrowth"}
        />
        <input type="hidden" name="childId" value={childId} />
        {editing && (
          <input type="hidden" name="recordId" value={editing.recordId} />
        )}
        <input type="hidden" name="type" value={type} />
        <input type="hidden" name="measuredAt" value={measuredAt} />

        {/* 측정일 */}
        <div className="mb-4">
          <Label className="text-muted-foreground mb-2 block">측정일</Label>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant={isToday ? "default" : "ghost"}
              size="sm"
              onClick={() => setMeasuredAt(todayString())}
              className="rounded-full"
            >
              오늘
            </Button>
            <div className="flex-1">
              <DatePicker
                value={measuredAt}
                onChange={setMeasuredAt}
                placeholder="다른 날짜"
                maxDate={new Date()}
              />
            </div>
          </div>
        </div>

        {/* 측정값 */}
        <div className="mb-4">
          <Label className="text-muted-foreground mb-2 block">{label}</Label>
          <div className="relative">
            <Input
              type="number"
              name="value"
              step="0.1"
              inputMode="decimal"
              defaultValue={editing?.value}
              placeholder={placeholder}
              className={cn(
                "h-12 pr-12 rounded-xl text-right",
                "border-muted/30",
                "focus-visible:border-primary focus-visible:ring-0"
              )}
              autoFocus
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
              {unit}
            </span>
          </div>
        </div>

        {error && (
          <p role="alert" className="text-sm text-red-500 mb-3">
            {error}
          </p>
        )}

        <Button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-5 rounded-full"
        >
          {isSubmitting ? "저장 중..." : "저장하기"}
        </Button>

        {editing && (
          <Button
            type="button"
            variant="ghost"
            disabled={isSubmitting}
            onClick={handleDelete}
            className="w-full mt-2 py-5 rounded-full text-red-500 hover:bg-red-50"
          >
            <Trash2 size={16} />
            삭제하기
          </Button>
        )}
      </fetcher.Form>
    </div>
  );
}

export default function GrowthDetailPage() {
  const { child, growthRecords } = useLoaderData<typeof loader>();
  const [selectedType, setSelectedType] = useState<GrowthType>("height");
  const [isAddingRecord, setIsAddingRecord] = useState(false);
  const [editing, setEditing] = useState<EditingRecord | null>(null);

  // 각 타입별 최신 값 추출
  const latestValues: Record<GrowthType, number | null> = {
    height: null,
    weight: null,
    footSize: null,
    headCircumference: null,
  };

  for (const record of growthRecords) {
    if (latestValues.height === null && record.height !== null) {
      latestValues.height = record.height;
    }
    if (latestValues.weight === null && record.weight !== null) {
      latestValues.weight = record.weight;
    }
    if (latestValues.footSize === null && record.footSize !== null) {
      latestValues.footSize = record.footSize;
    }
    if (
      latestValues.headCircumference === null &&
      record.headCircumference !== null
    ) {
      latestValues.headCircumference = record.headCircumference;
    }
  }

  // 선택된 타입의 히스토리
  const historyRecords = growthRecords
    .filter((record) => record[selectedType] !== null)
    .map((record) => ({
      id: record.id,
      measuredAt: record.measuredAt,
      value: record[selectedType] as number,
    }));

  const closeForms = () => {
    setIsAddingRecord(false);
    setEditing(null);
  };

  // 탭 변경 시 입력 폼 닫기
  const handleTabChange = (type: GrowthType) => {
    setSelectedType(type);
    closeForms();
  };

  // 추가와 수정은 동시에 열지 않는다
  const handleAddClick = () => {
    setEditing(null);
    setIsAddingRecord(true);
  };

  const handleRecordClick = (record: (typeof historyRecords)[number]) => {
    setIsAddingRecord(false);
    setEditing({
      recordId: record.id,
      value: record.value,
      measuredAt: record.measuredAt,
    });
  };

  return (
    <Content
      headerPorps={{ title: `${child.nickname}의 성장 데이터`, useRight: false }}
    >
      <div className="flex flex-col h-full">
        {/* 성장 데이터 타입 선택 탭 */}
        <div className="flex px-4 py-3 gap-2 border-b border-muted/20">
          {(Object.keys(GROWTH_LABELS) as GrowthType[]).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => handleTabChange(type)}
              className={cn(
                "flex-1 py-2 px-3 rounded-full text-sm font-medium transition-colors",
                selectedType === type
                  ? "bg-primary text-white"
                  : "bg-muted/10 text-muted-foreground"
              )}
            >
              {GROWTH_LABELS[type].label}
            </button>
          ))}
        </div>

        {/* 현재 값 표시 */}
        <div className="p-4">
          <div className="bg-white rounded-2xl p-6 border border-muted/20">
            <div className="text-center">
              <p className="text-sm text-muted-foreground mb-2">
                {GROWTH_LABELS[selectedType].label}
              </p>
              <p className="text-4xl font-bold">
                {latestValues[selectedType] !== null
                  ? `${latestValues[selectedType]}${GROWTH_LABELS[selectedType].unit}`
                  : "-"}
              </p>
              {historyRecords.length > 0 && (
                <p className="text-xs text-muted-foreground mt-2">
                  마지막 측정:{" "}
                  {format(
                    new Date(historyRecords[0].measuredAt),
                    "yyyy년 M월 d일",
                    { locale: ko }
                  )}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* 히스토리 목록 */}
        <div className="flex-1 px-4 pb-8 overflow-y-auto">
          <div className="flex items-baseline justify-between mb-3">
            <h3 className="text-sm font-medium text-muted-foreground">
              측정 기록
            </h3>
            {historyRecords.length > 0 && (
              <p className="text-xs text-muted-foreground">
                기록을 누르면 수정할 수 있어요
              </p>
            )}
          </div>

          {historyRecords.length === 0 && !isAddingRecord ? (
            <div className="text-center py-8 text-muted-foreground">
              <p>아직 기록이 없습니다.</p>
              <p className="text-sm mt-1">
                아래 버튼을 눌러 데이터를 추가해보세요.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {historyRecords.map((record, index) => {
                if (editing?.recordId === record.id) {
                  return (
                    <RecordForm
                      key={`edit-${record.id}`}
                      type={selectedType}
                      childId={child.id}
                      editing={editing}
                      onClose={closeForms}
                    />
                  );
                }

                const prevRecord = historyRecords[index + 1];
                const diff = prevRecord
                  ? record.value - prevRecord.value
                  : null;

                return (
                  <button
                    key={record.id}
                    type="button"
                    onClick={() => handleRecordClick(record)}
                    className="w-full flex items-center justify-between p-4 bg-white rounded-xl border border-muted/20 text-left active:bg-muted/5"
                  >
                    <div>
                      <p className="text-sm text-muted-foreground">
                        {format(new Date(record.measuredAt), "yyyy. M. d", {
                          locale: ko,
                        })}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {diff !== null && diff !== 0 && (
                        <span
                          className={cn(
                            "text-xs px-2 py-0.5 rounded-full",
                            diff > 0
                              ? "bg-green-100 text-green-600"
                              : "bg-red-100 text-red-600"
                          )}
                        >
                          {diff > 0 ? "+" : ""}
                          {diff.toFixed(1)}
                        </span>
                      )}
                      <span className="text-lg font-medium">
                        {record.value}
                        {GROWTH_LABELS[selectedType].unit}
                      </span>
                      <ChevronRight size={16} className="text-muted-foreground" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* 추가하기 입력 폼 */}
          {isAddingRecord && (
            <div className="mt-4">
              <RecordForm
                key={`add-${selectedType}`}
                type={selectedType}
                childId={child.id}
                editing={null}
                onClose={closeForms}
              />
            </div>
          )}

          {/* 추가하기 버튼 */}
          {!isAddingRecord && (
            <button
              type="button"
              onClick={handleAddClick}
              className={cn(
                "w-full mt-4 py-3 rounded-xl",
                "border border-dashed border-muted-foreground/30",
                "text-muted-foreground",
                "flex items-center justify-center gap-2",
                "hover:border-primary hover:text-primary transition-colors"
              )}
            >
              <Plus size={18} />
              <span>{GROWTH_LABELS[selectedType].label} 추가하기</span>
            </button>
          )}
        </div>
      </div>
    </Content>
  );
}
