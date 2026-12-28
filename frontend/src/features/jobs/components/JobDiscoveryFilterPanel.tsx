import {
  useEffect,
  useRef,
  useState,
  type ReactElement,
  type SyntheticEvent,
} from "react";
import {
  Briefcase,
  CalendarClock,
  ChevronDown,
  FilterX,
  Info,
  Laptop,
  SlidersHorizontal,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";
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
  getTodayVnDateString,
  WORK_MODE_OPTIONS,
} from "../constants/jobDisplay";
import {
  addDaysToDateOnly,
  countActivePublicJobFilters,
  DEADLINE_PRESETS,
  INDUSTRY_FILTER_SUGGESTIONS,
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

const MILLION = 1_000_000;

function formatVndToMillionsDraft(vnd: number | undefined): string {
  if (vnd === undefined || !Number.isFinite(vnd)) return "";
  const millions = vnd / MILLION;
  return Number.isInteger(millions)
    ? String(millions)
    : String(Number(millions.toFixed(2)));
}

interface FilterInfoTipProps {
  text: string;
}

function FilterInfoTip({ text }: FilterInfoTipProps): ReactElement {
  return (
    <span
      title={text}
      aria-label={text}
      tabIndex={0}
      className="group/info relative inline-flex cursor-help items-center text-ink-3 transition-colors hover:text-brand-600 focus-visible:text-brand-600 focus-visible:outline-none"
    >
      <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-[calc(100%+6px)] right-0 z-40 hidden w-56 rounded-button border border-line bg-ink px-2.5 py-1.5 text-caption font-normal leading-snug text-surface shadow-lg group-hover/info:block group-focus-visible/info:block"
      >
        {text}
      </span>
    </span>
  );
}

interface FilterGroupSummaryProps {
  icon: ReactElement;
  label: string;
  activeCount: number;
}

type FilterSectionKey = "industry" | "salary" | "skills" | "deadline";
type FilterSectionState = Record<FilterSectionKey, boolean>;

function FilterGroupSummary({
  icon,
  label,
  activeCount,
}: FilterGroupSummaryProps): ReactElement {
  return (
    <summary
      aria-label={
        activeCount > 0
          ? `${label}, ${activeCount} bộ lọc đang bật`
          : label
      }
      className="group flex cursor-pointer list-none items-center gap-2 text-small font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus [&::-webkit-details-marker]:hidden"
    >
      {icon}
      <span>{label}</span>
      {activeCount > 0 && (
        <span
          aria-hidden="true"
          className="inline-flex h-5 min-w-5 items-center justify-center rounded-pill bg-brand-100 px-1.5 text-caption font-bold tabular-nums text-brand-800"
        >
          {activeCount}
        </span>
      )}
      <ChevronDown
        className="ml-auto h-4 w-4 shrink-0 text-ink-3 transition-transform duration-150 group-open:rotate-180"
        aria-hidden="true"
      />
    </summary>
  );
}

export interface JobDiscoveryFilterPanelProps {
  params: QueryPublicJobsParams;
  selectedCompanyName?: string;
  onPatch: (patch: Partial<QueryPublicJobsParams>) => void;
  onSelectCompany: (company: PublicCompanyItem | undefined) => void;
  onResetAll: () => void;
  /** Ẩn Loại hình & Hình thức trên sidebar desktop vì đã có thanh chip lọc nhanh ở Hero */
  showTypeAndModeFilters?: boolean;
  idPrefix?: string;
  className?: string;
}

/**
 * JobDiscoveryFilterPanel — Bộ lọc nâng cao gọn nhẹ cho trang Tìm kiếm việc làm (/student/jobs).
 * - Gợi ý ngành nghề & kỹ năng cân bằng đa ngành AGU.
 * - Nhập mức lương theo đơn vị triệu VNĐ (step 0.5) tránh nhầm số 0.
 * - Preset hạn nộp hồ sơ nhanh + date range mở rộng khi cần.
 * - Ghi chú edge-case thu gọn thành tooltip (i) để sidebar vừa gọn 1 màn hình laptop.
 */
export function JobDiscoveryFilterPanel({
  params,
  selectedCompanyName,
  onPatch,
  onSelectCompany,
  onResetAll,
  showTypeAndModeFilters = false,
  idPrefix = "job-filter",
  className,
}: JobDiscoveryFilterPanelProps): ReactElement {
  const activeFilterCount = countActivePublicJobFilters(params);
  const todayVn = getTodayVnDateString();

  const externalIndustry = params.industry ?? "";
  const externalSalaryMinM = formatVndToMillionsDraft(params.salaryMin);
  const externalSalaryMaxM = formatVndToMillionsDraft(params.salaryMax);

  const [industryState, setIndustryState] = useState<{
    synced: string;
    value: string;
  }>({ synced: externalIndustry, value: externalIndustry });
  const [salaryMinState, setSalaryMinState] = useState<{
    synced: string;
    value: string;
  }>({ synced: externalSalaryMinM, value: externalSalaryMinM });
  const [salaryMaxState, setSalaryMaxState] = useState<{
    synced: string;
    value: string;
  }>({ synced: externalSalaryMaxM, value: externalSalaryMaxM });
  const [showCustomDates, setShowCustomDates] = useState(
    Boolean(params.deadlineFrom || params.deadlineTo),
  );
  const [openSections, setOpenSections] = useState<FilterSectionState>(() => ({
    industry: Boolean(params.industry),
    salary: params.salaryMin !== undefined || params.salaryMax !== undefined,
    skills: Boolean(params.skills?.length),
    deadline: Boolean(params.deadlineFrom || params.deadlineTo),
  }));

  const industryDraft =
    industryState.synced === externalIndustry
      ? industryState.value
      : externalIndustry;
  const salaryMinDraft =
    salaryMinState.synced === externalSalaryMinM
      ? salaryMinState.value
      : externalSalaryMinM;
  const salaryMaxDraft =
    salaryMaxState.synced === externalSalaryMaxM
      ? salaryMaxState.value
      : externalSalaryMaxM;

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

  const applyIndustryChip = (chip: string): void => {
    if (industryTimerRef.current !== null) {
      window.clearTimeout(industryTimerRef.current);
      industryTimerRef.current = null;
    }
    const isSame = params.industry?.toLowerCase() === chip.toLowerCase();
    const nextValue = isSame ? "" : chip;
    setIndustryState({ synced: nextValue, value: nextValue });
    onPatch({ industry: nextValue || undefined });
  };

  const clearIndustry = (): void => {
    if (industryTimerRef.current !== null) {
      window.clearTimeout(industryTimerRef.current);
      industryTimerRef.current = null;
    }
    setIndustryState({ synced: "", value: "" });
    onPatch({ industry: undefined });
  };

  const parsedMinM = salaryMinDraft.trim() ? Number(salaryMinDraft) : undefined;
  const parsedMaxM = salaryMaxDraft.trim() ? Number(salaryMaxDraft) : undefined;
  const isSalaryMinNegative =
    parsedMinM !== undefined && (!Number.isFinite(parsedMinM) || parsedMinM < 0);
  const isSalaryMaxNegative =
    parsedMaxM !== undefined && (!Number.isFinite(parsedMaxM) || parsedMaxM < 0);
  const isSalaryRangeInvalid =
    parsedMinM !== undefined &&
    parsedMaxM !== undefined &&
    Number.isFinite(parsedMinM) &&
    Number.isFinite(parsedMaxM) &&
    parsedMinM >= 0 &&
    parsedMaxM >= 0 &&
    parsedMinM > parsedMaxM;

  const isDeadlineRangeInvalid = Boolean(
    params.deadlineFrom &&
      params.deadlineTo &&
      params.deadlineFrom > params.deadlineTo,
  );

  const applySalaryMillions = (
    nextMinRaw: string,
    nextMaxRaw: string,
  ): void => {
    const minM = nextMinRaw.trim() ? Number(nextMinRaw) : undefined;
    const maxM = nextMaxRaw.trim() ? Number(nextMaxRaw) : undefined;

    const isValidRange = !(
      (minM !== undefined && (!Number.isFinite(minM) || minM < 0)) ||
      (maxM !== undefined && (!Number.isFinite(maxM) || maxM < 0)) ||
      (minM !== undefined && maxM !== undefined && minM > maxM)
    );

    const minVnd =
      isValidRange && minM !== undefined ? Math.round(minM * MILLION) : undefined;
    const maxVnd =
      isValidRange && maxM !== undefined ? Math.round(maxM * MILLION) : undefined;

    const nextSyncedMin = isValidRange
      ? formatVndToMillionsDraft(minVnd)
      : externalSalaryMinM;
    const nextSyncedMax = isValidRange
      ? formatVndToMillionsDraft(maxVnd)
      : externalSalaryMaxM;

    setSalaryMinState({ synced: nextSyncedMin, value: nextMinRaw });
    setSalaryMaxState({ synced: nextSyncedMax, value: nextMaxRaw });

    if (!isValidRange) return;
    onPatch({ salaryMin: minVnd, salaryMax: maxVnd });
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

  const handleSectionToggle = (
    section: FilterSectionKey,
    event: SyntheticEvent<HTMLDetailsElement>,
  ): void => {
    const isOpen = event.currentTarget.open;
    setOpenSections((current) =>
      current[section] === isOpen
        ? current
        : { ...current, [section]: isOpen },
    );
  };

  return (
    <div className={cn("space-y-4", className)}>
      {/* Header panel */}
      <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
        <div className="flex items-center gap-2">
          <SlidersHorizontal
            className="h-4 w-4 shrink-0 text-brand-600"
            aria-hidden="true"
          />
          <h2 className="text-h4 font-semibold text-ink">Bộ lọc chi tiết</h2>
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
            className="inline-flex items-center gap-1 rounded-button px-2 py-1 text-caption font-semibold text-danger-ink transition-colors hover:bg-danger-bg hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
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

      {/* Ngành nghề / lĩnh vực + gợi ý đa ngành */}
      <details
        className="group border-t border-line pt-3.5"
        open={openSections.industry}
        onToggle={(event) => handleSectionToggle("industry", event)}
      >
        <FilterGroupSummary
          icon={
            <Briefcase
              className="h-4 w-4 shrink-0 text-brand-600"
              aria-hidden="true"
            />
          }
          label="Ngành nghề / lĩnh vực"
          activeCount={params.industry ? 1 : 0}
        />
        <div className="mt-3 flex flex-col gap-1.5">
          <label
            htmlFor={`${idPrefix}-industry`}
            className="text-caption font-medium text-ink-2"
          >
            Lĩnh vực doanh nghiệp
          </label>
          <div className="relative">
            <input
              id={`${idPrefix}-industry`}
              type="text"
              value={industryDraft}
              onChange={(event) => handleIndustryChange(event.target.value)}
              placeholder="VD: Nông nghiệp, CNTT, Kế toán..."
              className={cn(
                FIELD_BASE_CLASS,
                FIELD_BORDER_DEFAULT,
                "h-10 pr-9 text-small",
              )}
            />
            {industryDraft && (
              <button
                type="button"
                onClick={clearIndustry}
                aria-label="Xóa bộ lọc ngành nghề"
                className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-button text-ink-3 transition-colors hover:bg-subtle hover:text-ink"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {INDUSTRY_FILTER_SUGGESTIONS.map((chip) => {
              const active =
                params.industry?.toLowerCase() === chip.toLowerCase();
              return (
                <button
                  key={chip}
                  type="button"
                  aria-pressed={active}
                  onClick={() => applyIndustryChip(chip)}
                  className={cn(
                    "rounded-pill border px-2 py-0.5 text-caption font-medium transition-colors",
                    active
                      ? "border-brand-600 bg-brand-600 text-white"
                      : "border-line bg-subtle text-ink-2 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800",
                  )}
                >
                  {chip}
                </button>
              );
            })}
          </div>
        </div>
      </details>

      {/* Loại hình & Hình thức (chỉ hiển thị trong Drawer mobile/tablet để tránh trùng Hero trên desktop) */}
      {showTypeAndModeFilters && (
        <>
          <fieldset className="space-y-2 border-t border-line pt-3.5">
            <legend className="flex items-center gap-1.5 text-small font-medium text-ink">
              <Briefcase
                className="h-4 w-4 shrink-0 text-brand-600"
                aria-hidden="true"
              />
              <span>Loại hình công việc</span>
            </legend>
            <div className="flex flex-wrap gap-1.5">
              {EMPLOYMENT_TYPE_OPTIONS.map((opt) => {
                const active = params.employmentType === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleEmploymentType(opt.value)}
                    className={cn(
                      "rounded-pill border px-2.5 py-1 text-caption font-semibold transition-colors",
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

          <fieldset className="space-y-2 border-t border-line pt-3.5">
            <legend className="flex items-center justify-between gap-2 text-small font-medium text-ink">
              <span className="flex items-center gap-1.5">
                <Laptop
                  className="h-4 w-4 shrink-0 text-brand-600"
                  aria-hidden="true"
                />
                <span>Hình thức làm việc</span>
              </span>
              <FilterInfoTip text="Tin chưa khai báo hình thức làm việc sẽ tạm ẩn khi bật bộ lọc này." />
            </legend>
            <div className="flex flex-wrap gap-1.5">
              {WORK_MODE_OPTIONS.map((opt) => {
                const active = params.workMode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleWorkMode(opt.value)}
                    className={cn(
                      "rounded-pill border px-2.5 py-1 text-caption font-semibold transition-colors",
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
        </>
      )}

      {/* Mức lương theo đơn vị triệu VNĐ */}
      <details
        className="group border-t border-line pt-3.5"
        open={openSections.salary}
        onToggle={(event) => handleSectionToggle("salary", event)}
      >
        <FilterGroupSummary
          icon={
            <Wallet
              className="h-4 w-4 shrink-0 text-brand-600"
              aria-hidden="true"
            />
          }
          label="Mức lương"
          activeCount={
            params.salaryMin !== undefined || params.salaryMax !== undefined
              ? 1
              : 0
          }
        />
        <div className="mt-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-caption font-medium text-ink-2">
              Khoảng lương (triệu/tháng)
            </span>
            <span className="flex items-center gap-2">
              <FilterInfoTip text="Tin ghi “Lương thỏa thuận” sẽ tạm ẩn khi lọc theo mức lương." />
              {(params.salaryMin !== undefined ||
                params.salaryMax !== undefined) && (
                <button
                  type="button"
                  onClick={() => applySalaryMillions("", "")}
                  className="text-caption font-semibold text-danger-ink transition-colors hover:underline"
                >
                  Xóa
                </button>
              )}
            </span>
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
                      ? applySalaryMillions("", "")
                      : applySalaryMillions(
                          formatVndToMillionsDraft(preset.min),
                          formatVndToMillionsDraft(preset.max),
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
            <div className="relative">
              <input
                id={`${idPrefix}-salary-min`}
                type="number"
                min={0}
                step={0.5}
                inputMode="decimal"
                value={salaryMinDraft}
                onChange={(event) =>
                  applySalaryMillions(event.target.value, salaryMaxDraft)
                }
                aria-label="Mức lương tối thiểu (triệu đồng)"
                placeholder="Từ"
                className={cn(
                  FIELD_BASE_CLASS,
                  isSalaryMinNegative || isSalaryRangeInvalid
                    ? FIELD_BORDER_ERROR
                    : FIELD_BORDER_DEFAULT,
                  "h-10 pl-2.5 pr-8 text-small tabular-nums",
                )}
              />
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-caption text-ink-3">
                tr
              </span>
            </div>

            <div className="relative">
              <input
                id={`${idPrefix}-salary-max`}
                type="number"
                min={0}
                step={0.5}
                inputMode="decimal"
                value={salaryMaxDraft}
                onChange={(event) =>
                  applySalaryMillions(salaryMinDraft, event.target.value)
                }
                aria-label="Mức lương tối đa (triệu đồng)"
                placeholder="Đến"
                className={cn(
                  FIELD_BASE_CLASS,
                  isSalaryMaxNegative || isSalaryRangeInvalid
                    ? FIELD_BORDER_ERROR
                    : FIELD_BORDER_DEFAULT,
                  "h-10 pl-2.5 pr-8 text-small tabular-nums",
                )}
              />
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-caption text-ink-3">
                tr
              </span>
            </div>
          </div>

          {isSalaryMinNegative || isSalaryMaxNegative ? (
            <p role="alert" className="text-caption text-danger-ink">
              Mức lương không được là số âm.
            </p>
          ) : (
            isSalaryRangeInvalid && (
              <p role="alert" className="text-caption text-danger-ink">
                Lương tối thiểu không được lớn hơn tối đa.
              </p>
            )
          )}
        </div>
      </details>

      {/* Kỹ năng yêu cầu (đa ngành AGU, OR logic) */}
      <details
        className="group border-t border-line pt-3.5"
        open={openSections.skills}
        onToggle={(event) => handleSectionToggle("skills", event)}
      >
        <FilterGroupSummary
          icon={
            <Sparkles
              className="h-4 w-4 shrink-0 text-brand-600"
              aria-hidden="true"
            />
          }
          label="Kỹ năng yêu cầu"
          activeCount={params.skills?.length ?? 0}
        />
        <div className="mt-3 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-caption text-ink-2">
              Tin sẽ hiện nếu khớp ít nhất một kỹ năng.
            </span>
            <FilterInfoTip
              text={`Bạn có thể chọn tối đa ${MAX_PUBLIC_JOB_SKILL_FILTERS} kỹ năng. Kết quả sẽ hiển thị các tin tuyển dụng yêu cầu ít nhất một kỹ năng bạn đã chọn.`}
            />
          </div>
          <TagInput
            id={`${idPrefix}-skills`}
            label=""
            value={skillsValue}
            onChange={handleSkillsChange}
            placeholder="Nhập kỹ năng, nhấn Enter..."
            maxTotalLength={2000}
            suggestions={SKILL_FILTER_SUGGESTIONS}
          />
        </div>
      </details>

      {/* Hạn nộp hồ sơ: preset nhanh + tùy chọn khoảng ngày */}
      <details
        className="group border-t border-line pt-3.5"
        open={openSections.deadline}
        onToggle={(event) => handleSectionToggle("deadline", event)}
      >
        <FilterGroupSummary
          icon={
            <CalendarClock
              className="h-4 w-4 shrink-0 text-brand-600"
              aria-hidden="true"
            />
          }
          label="Hạn nộp hồ sơ"
          activeCount={params.deadlineFrom || params.deadlineTo ? 1 : 0}
        />
        <div className="mt-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-caption text-ink-2">
              Chọn khoảng thời gian nộp hồ sơ
            </span>
            <span className="flex items-center gap-2">
              <FilterInfoTip text="Tin không giới hạn thời gian nộp sẽ tạm ẩn khi chọn mốc hạn nộp." />
              {(params.deadlineFrom || params.deadlineTo) && (
                <button
                  type="button"
                  onClick={() =>
                    onPatch({ deadlineFrom: undefined, deadlineTo: undefined })
                  }
                  className="text-caption font-semibold text-danger-ink transition-colors hover:underline"
                >
                  Xóa
                </button>
              )}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {DEADLINE_PRESETS.map((preset) => {
              const presetTo = addDaysToDateOnly(todayVn, preset.daysAhead);
              const active =
                params.deadlineFrom === todayVn &&
                params.deadlineTo === presetTo;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    active
                      ? onPatch({
                          deadlineFrom: undefined,
                          deadlineTo: undefined,
                        })
                      : onPatch({ deadlineFrom: todayVn, deadlineTo: presetTo })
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

          <button
            type="button"
            aria-expanded={showCustomDates}
            onClick={() => setShowCustomDates((prev) => !prev)}
            className="inline-flex items-center gap-1 text-caption font-semibold text-brand-700 transition-colors hover:text-brand-800"
          >
            <span>Chọn khoảng ngày cụ thể</span>
            <ChevronDown
              className={cn(
                "h-3.5 w-3.5 transition-transform duration-150",
                showCustomDates && "rotate-180",
              )}
              aria-hidden="true"
            />
          </button>

          {showCustomDates && (
            <div className="grid grid-cols-1 gap-2 pt-0.5">
              <input
                id={`${idPrefix}-deadline-from`}
                type="date"
                aria-label="Hạn nộp từ ngày"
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
                  "h-9 px-2.5 text-small",
                )}
              />
              <input
                id={`${idPrefix}-deadline-to`}
                type="date"
                aria-label="Hạn nộp đến ngày"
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
                  "h-9 px-2.5 text-small",
                )}
              />
            </div>
          )}

          {isDeadlineRangeInvalid && (
            <p role="alert" className="text-caption text-danger-ink">
              Ngày bắt đầu không được lớn hơn ngày kết thúc.
            </p>
          )}
        </div>
      </details>
    </div>
  );
}
