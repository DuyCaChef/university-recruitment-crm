import { useEffect, useRef, useState, type ReactElement } from "react";
import {
  Briefcase,
  CalendarClock,
  FilterX,
  Laptop,
  SlidersHorizontal,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { TagInput } from "@/components/ui/TagInput";
import {
  FIELD_BASE_CLASS,
  FIELD_BORDER_DEFAULT,
  FIELD_BORDER_ERROR,
} from "@/components/ui/fieldStyles";
import { cn } from "@/shared/lib/cn";
import { parseCommaTokens } from "@/shared/lib/format";
import {
  EMPLOYMENT_TYPE_OPTIONS,
  WORK_MODE_OPTIONS,
} from "../constants/jobDisplay";
import {
  countActivePublicJobFilters,
  MAX_PUBLIC_JOB_SKILL_FILTERS,
  SALARY_PRESETS,
  SKILL_FILTER_SUGGESTIONS,
} from "../constants/jobDiscoveryDisplay";
import type {
  EmploymentType,
  PublicCompanyItem,
  QueryPublicJobsParams,
  WorkMode,
} from "../types";
import { JobCompanySelect } from "./JobCompanySelect";

export interface JobDiscoveryFilterPanelProps {
  params: QueryPublicJobsParams;
  selectedCompanyName?: string;
  onPatch: (patch: Partial<QueryPublicJobsParams>) => void;
  onSelectCompany: (company: PublicCompanyItem | undefined) => void;
  onResetAll: () => void;
  idPrefix?: string;
  className?: string;
}

/**
 * JobDiscoveryFilterPanel — Bộ lọc nâng cao cho trang Tìm kiếm việc làm (/student/jobs).
 * Dùng chung cho cột lọc sticky bên trái (desktop) và Drawer/Sheet lọc (mobile/tablet).
 */
export function JobDiscoveryFilterPanel({
  params,
  selectedCompanyName,
  onPatch,
  onSelectCompany,
  onResetAll,
  idPrefix = "job-filter",
  className,
}: JobDiscoveryFilterPanelProps): ReactElement {
  const activeFilterCount = countActivePublicJobFilters(params);

  const externalIndustry = params.industry ?? "";
  const externalSalaryMin =
    params.salaryMin !== undefined ? String(params.salaryMin) : "";
  const externalSalaryMax =
    params.salaryMax !== undefined ? String(params.salaryMax) : "";

  // Theo dõi giá trị đã đồng bộ với URL để không cần gọi setState trong useEffect
  const [industryState, setIndustryState] = useState<{
    synced: string;
    value: string;
  }>({ synced: externalIndustry, value: externalIndustry });
  const [salaryMinState, setSalaryMinState] = useState<{
    synced: string;
    value: string;
  }>({ synced: externalSalaryMin, value: externalSalaryMin });
  const [salaryMaxState, setSalaryMaxState] = useState<{
    synced: string;
    value: string;
  }>({ synced: externalSalaryMax, value: externalSalaryMax });

  const industryDraft =
    industryState.synced === externalIndustry
      ? industryState.value
      : externalIndustry;
  const salaryMinDraft =
    salaryMinState.synced === externalSalaryMin
      ? salaryMinState.value
      : externalSalaryMin;
  const salaryMaxDraft =
    salaryMaxState.synced === externalSalaryMax
      ? salaryMaxState.value
      : externalSalaryMax;

  const industryTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (industryTimerRef.current !== null) {
        window.clearTimeout(industryTimerRef.current);
      }
    };
  }, []);

  const handleIndustryChange = (nextValue: string): void => {
    setIndustryState({ synced: externalIndustry, value: nextValue });
    if (industryTimerRef.current !== null) {
      window.clearTimeout(industryTimerRef.current);
    }
    industryTimerRef.current = window.setTimeout(() => {
      const normalized = nextValue.trim() || undefined;
      if (normalized !== params.industry) {
        onPatch({ industry: normalized });
      }
      industryTimerRef.current = null;
    }, 350);
  };

  const clearIndustry = (): void => {
    if (industryTimerRef.current !== null) {
      window.clearTimeout(industryTimerRef.current);
      industryTimerRef.current = null;
    }
    setIndustryState({ synced: "", value: "" });
    onPatch({ industry: undefined });
  };

  const parsedMin = salaryMinDraft.trim() ? Number(salaryMinDraft) : undefined;
  const parsedMax = salaryMaxDraft.trim() ? Number(salaryMaxDraft) : undefined;
  const isSalaryMinNegative =
    parsedMin !== undefined && (!Number.isFinite(parsedMin) || parsedMin < 0);
  const isSalaryMaxNegative =
    parsedMax !== undefined && (!Number.isFinite(parsedMax) || parsedMax < 0);
  const isSalaryRangeInvalid =
    parsedMin !== undefined &&
    parsedMax !== undefined &&
    Number.isFinite(parsedMin) &&
    Number.isFinite(parsedMax) &&
    parsedMin >= 0 &&
    parsedMax >= 0 &&
    parsedMin > parsedMax;

  const isDeadlineRangeInvalid = Boolean(
    params.deadlineFrom &&
      params.deadlineTo &&
      params.deadlineFrom > params.deadlineTo,
  );

  const applySalaryRange = (
    nextMinRaw: string,
    nextMaxRaw: string,
  ): void => {
    const minVal = nextMinRaw.trim() ? Number(nextMinRaw) : undefined;
    const maxVal = nextMaxRaw.trim() ? Number(nextMaxRaw) : undefined;

    const isValidRange = !(
      (minVal !== undefined && (!Number.isFinite(minVal) || minVal < 0)) ||
      (maxVal !== undefined && (!Number.isFinite(maxVal) || maxVal < 0)) ||
      (minVal !== undefined && maxVal !== undefined && minVal > maxVal)
    );

    const nextSyncedMin = isValidRange
      ? minVal !== undefined
        ? String(minVal)
        : ""
      : externalSalaryMin;
    const nextSyncedMax = isValidRange
      ? maxVal !== undefined
        ? String(maxVal)
        : ""
      : externalSalaryMax;

    setSalaryMinState({ synced: nextSyncedMin, value: nextMinRaw });
    setSalaryMaxState({ synced: nextSyncedMax, value: nextMaxRaw });

    if (!isValidRange) {
      return;
    }

    onPatch({ salaryMin: minVal, salaryMax: maxVal });
  };

  const toggleEmploymentType = (value: EmploymentType): void => {
    onPatch({
      employmentType: params.employmentType === value ? undefined : value,
    });
  };

  const toggleWorkMode = (value: WorkMode): void => {
    onPatch({
      workMode: params.workMode === value ? undefined : value,
    });
  };

  const skillsValue = params.skills?.join(", ") ?? "";
  const handleSkillsChange = (nextSerialized: string): void => {
    const tokens = parseCommaTokens(nextSerialized).slice(
      0,
      MAX_PUBLIC_JOB_SKILL_FILTERS,
    );
    onPatch({ skills: tokens.length > 0 ? tokens : undefined });
  };

  return (
    <div className={cn("space-y-5", className)}>
      {/* Header panel */}
      <div className="flex items-center justify-between gap-2 border-b border-line pb-3.5">
        <div className="flex items-center gap-2">
          <SlidersHorizontal
            className="h-4 w-4 shrink-0 text-brand-600"
            aria-hidden="true"
          />
          <h2 className="text-h4 font-semibold text-ink">Bộ lọc nâng cao</h2>
          {activeFilterCount > 0 && (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-pill bg-brand-600 px-1.5 text-caption font-bold tabular-nums text-white">
              {activeFilterCount}
            </span>
          )}
        </div>

        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={onResetAll}
            className="inline-flex items-center gap-1 rounded-button px-2 py-1 text-caption font-semibold text-brand-700 transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <FilterX className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Xóa hết</span>
          </button>
        )}
      </div>

      {/* Doanh nghiệp đối tác */}
      <JobCompanySelect
        value={params.companyId}
        selectedCompanyName={selectedCompanyName}
        onChange={onSelectCompany}
      />

      {/* Ngành nghề / lĩnh vực */}
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={`${idPrefix}-industry`}
          className="text-small font-medium text-ink"
        >
          Ngành nghề / Lĩnh vực
        </label>
        <div className="relative">
          <input
            id={`${idPrefix}-industry`}
            type="text"
            value={industryDraft}
            onChange={(event) => handleIndustryChange(event.target.value)}
            placeholder="VD: Phần mềm, Tài chính..."
            className={cn(
              FIELD_BASE_CLASS,
              FIELD_BORDER_DEFAULT,
              "h-11 pr-9 text-small",
            )}
          />
          {industryDraft && (
            <button
              type="button"
              onClick={clearIndustry}
              aria-label="Xóa bộ lọc ngành nghề"
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-button text-ink-3 transition-colors hover:bg-subtle hover:text-ink"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Loại hình công việc */}
      <fieldset className="space-y-2 border-t border-line pt-4">
        <legend className="flex items-center gap-1.5 text-small font-medium text-ink">
          <Briefcase
            className="h-4 w-4 shrink-0 text-brand-600"
            aria-hidden="true"
          />
          <span>Loại hình công việc</span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {EMPLOYMENT_TYPE_OPTIONS.map((opt) => {
            const active = params.employmentType === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => toggleEmploymentType(opt.value)}
                className={cn(
                  "rounded-pill border px-3 py-1.5 text-caption font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                  active
                    ? "border-brand-600 bg-brand-600 text-white"
                    : "border-line-strong bg-surface text-ink-2 hover:border-brand-400 hover:bg-brand-50 hover:text-brand-800",
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* Hình thức làm việc */}
      <fieldset className="space-y-2 border-t border-line pt-4">
        <legend className="flex items-center gap-1.5 text-small font-medium text-ink">
          <Laptop
            className="h-4 w-4 shrink-0 text-brand-600"
            aria-hidden="true"
          />
          <span>Hình thức làm việc</span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {WORK_MODE_OPTIONS.map((opt) => {
            const active = params.workMode === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => toggleWorkMode(opt.value)}
                className={cn(
                  "rounded-pill border px-3 py-1.5 text-caption font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                  active
                    ? "border-brand-600 bg-brand-600 text-white"
                    : "border-line-strong bg-surface text-ink-2 hover:border-brand-400 hover:bg-brand-50 hover:text-brand-800",
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
        <p className="text-caption text-ink-3">
          Tin chưa khai báo hình thức làm việc sẽ không khớp khi bật bộ lọc này.
        </p>
      </fieldset>

      {/* Kỹ năng yêu cầu (OR logic) */}
      <div className="space-y-1.5 border-t border-line pt-4">
        <div className="flex items-center gap-1.5 text-small font-medium text-ink">
          <Sparkles
            className="h-4 w-4 shrink-0 text-brand-600"
            aria-hidden="true"
          />
          <span>Kỹ năng yêu cầu</span>
        </div>
        <TagInput
          id={`${idPrefix}-skills`}
          label={`Tối đa ${MAX_PUBLIC_JOB_SKILL_FILTERS} kỹ năng (khớp ít nhất 1 — OR)`}
          value={skillsValue}
          onChange={handleSkillsChange}
          placeholder="Nhập kỹ năng rồi nhấn Enter..."
          maxTotalLength={2000}
          suggestions={SKILL_FILTER_SUGGESTIONS}
        />
      </div>

      {/* Khoảng lương (VNĐ) */}
      <div className="space-y-2.5 border-t border-line pt-4">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-small font-medium text-ink">
            <Wallet
              className="h-4 w-4 shrink-0 text-brand-600"
              aria-hidden="true"
            />
            <span>Mức lương (VNĐ)</span>
          </span>
          {(params.salaryMin !== undefined || params.salaryMax !== undefined) && (
            <button
              type="button"
              onClick={() => applySalaryRange("", "")}
              className="text-caption font-semibold text-brand-700 hover:underline"
            >
              Xóa lương
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {SALARY_PRESETS.map((preset) => {
            const active =
              params.salaryMin === preset.min &&
              params.salaryMax === preset.max;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  active
                    ? applySalaryRange("", "")
                    : applySalaryRange(
                        preset.min !== undefined ? String(preset.min) : "",
                        preset.max !== undefined ? String(preset.max) : "",
                      )
                }
                className={cn(
                  "rounded-pill border px-2.5 py-1 text-caption font-semibold transition-colors",
                  active
                    ? "border-brand-600 bg-brand-600 text-white"
                    : "border-line bg-subtle text-ink-2 hover:border-brand-400 hover:bg-brand-50 hover:text-brand-800",
                )}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col gap-1">
            <label
              htmlFor={`${idPrefix}-salary-min`}
              className="text-caption text-ink-2"
            >
              Từ (VNĐ)
            </label>
            <input
              id={`${idPrefix}-salary-min`}
              type="number"
              min={0}
              step={500000}
              inputMode="numeric"
              value={salaryMinDraft}
              onChange={(event) =>
                applySalaryRange(event.target.value, salaryMaxDraft)
              }
              placeholder="0"
              className={cn(
                FIELD_BASE_CLASS,
                isSalaryMinNegative || isSalaryRangeInvalid
                  ? FIELD_BORDER_ERROR
                  : FIELD_BORDER_DEFAULT,
                "h-10 px-2.5 text-small tabular-nums",
              )}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label
              htmlFor={`${idPrefix}-salary-max`}
              className="text-caption text-ink-2"
            >
              Đến (VNĐ)
            </label>
            <input
              id={`${idPrefix}-salary-max`}
              type="number"
              min={0}
              step={500000}
              inputMode="numeric"
              value={salaryMaxDraft}
              onChange={(event) =>
                applySalaryRange(salaryMinDraft, event.target.value)
              }
              placeholder="Tối đa"
              className={cn(
                FIELD_BASE_CLASS,
                isSalaryMaxNegative || isSalaryRangeInvalid
                  ? FIELD_BORDER_ERROR
                  : FIELD_BORDER_DEFAULT,
                "h-10 px-2.5 text-small tabular-nums",
              )}
            />
          </div>
        </div>

        {isSalaryMinNegative || isSalaryMaxNegative ? (
          <p role="alert" className="text-caption text-danger-ink">
            Mức lương không được là số âm.
          </p>
        ) : isSalaryRangeInvalid ? (
          <p role="alert" className="text-caption text-danger-ink">
            Lương tối thiểu không được lớn hơn lương tối đa.
          </p>
        ) : (
          <p className="text-caption text-ink-3">
            Tin ghi “Lương thỏa thuận” sẽ tạm ẩn khi lọc theo mức lương.
          </p>
        )}
      </div>

      {/* Hạn nộp hồ sơ */}
      <div className="space-y-2.5 border-t border-line pt-4">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-small font-medium text-ink">
            <CalendarClock
              className="h-4 w-4 shrink-0 text-brand-600"
              aria-hidden="true"
            />
            <span>Hạn nộp hồ sơ</span>
          </span>
          {(params.deadlineFrom || params.deadlineTo) && (
            <button
              type="button"
              onClick={() =>
                onPatch({ deadlineFrom: undefined, deadlineTo: undefined })
              }
              className="text-caption font-semibold text-brand-700 hover:underline"
            >
              Xóa hạn
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2">
          <div className="flex flex-col gap-1">
            <label
              htmlFor={`${idPrefix}-deadline-from`}
              className="text-caption text-ink-2"
            >
              Từ ngày
            </label>
            <input
              id={`${idPrefix}-deadline-from`}
              type="date"
              value={params.deadlineFrom ?? ""}
              onChange={(event) => {
                const nextFrom = event.target.value || undefined;
                if (
                  nextFrom &&
                  params.deadlineTo &&
                  nextFrom > params.deadlineTo
                ) {
                  onPatch({ deadlineFrom: nextFrom, deadlineTo: nextFrom });
                } else {
                  onPatch({ deadlineFrom: nextFrom });
                }
              }}
              className={cn(
                FIELD_BASE_CLASS,
                isDeadlineRangeInvalid
                  ? FIELD_BORDER_ERROR
                  : FIELD_BORDER_DEFAULT,
                "h-10 px-2.5 text-small",
              )}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label
              htmlFor={`${idPrefix}-deadline-to`}
              className="text-caption text-ink-2"
            >
              Đến ngày
            </label>
            <input
              id={`${idPrefix}-deadline-to`}
              type="date"
              min={params.deadlineFrom}
              value={params.deadlineTo ?? ""}
              onChange={(event) => {
                const nextTo = event.target.value || undefined;
                if (
                  nextTo &&
                  params.deadlineFrom &&
                  params.deadlineFrom > nextTo
                ) {
                  onPatch({ deadlineFrom: nextTo, deadlineTo: nextTo });
                } else {
                  onPatch({ deadlineTo: nextTo });
                }
              }}
              className={cn(
                FIELD_BASE_CLASS,
                isDeadlineRangeInvalid
                  ? FIELD_BORDER_ERROR
                  : FIELD_BORDER_DEFAULT,
                "h-10 px-2.5 text-small",
              )}
            />
          </div>
        </div>

        {isDeadlineRangeInvalid ? (
          <p role="alert" className="text-caption text-danger-ink">
            Ngày bắt đầu không được lớn hơn ngày kết thúc.
          </p>
        ) : (
          <p className="text-caption text-ink-3">
            Tin không giới hạn thời gian nộp sẽ tạm ẩn khi chọn khoảng ngày.
          </p>
        )}
      </div>

      {activeFilterCount > 0 && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onResetAll}
          className="w-full"
        >
          <FilterX className="h-4 w-4" aria-hidden="true" />
          <span>Xóa tất cả bộ lọc ({activeFilterCount})</span>
        </Button>
      )}
    </div>
  );
}
