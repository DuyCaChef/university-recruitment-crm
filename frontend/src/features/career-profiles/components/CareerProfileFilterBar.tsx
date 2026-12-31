import {
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent as ReactFocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactElement,
} from "react";
import {
  ArrowDown,
  ArrowUp,
  Briefcase,
  Check,
  ChevronDown,
  Filter,
  FolderGit2,
  GraduationCap,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Wrench,
  X,
} from "lucide-react";
import { Button } from "@/components/ui";
import { cn } from "@/shared/lib/cn";
import type {
  CareerProfileActiveFilter,
  CareerProfileFilterDraft,
  CareerProfileFilterValidationError,
} from "../types";

interface FilterOption<T extends string = string> {
  value: T;
  label: string;
}

interface FilterSelectDropdownProps<T extends string> {
  label: string;
  value: T;
  options: readonly FilterOption<T>[];
  onChange: (value: T) => void;
  compact?: boolean;
}

function FilterSelectDropdown<T extends string>({
  label,
  value,
  options,
  onChange,
  compact = false,
}: FilterSelectDropdownProps<T>): ReactElement {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const listboxId = useId();
  const selectedOption = options.find((option) => option.value === value);
  const selectedIndex = options.findIndex((option) => option.value === value);
  const [activeIndex, setActiveIndex] = useState(
    selectedIndex >= 0 ? selectedIndex : 0,
  );
  const selectedLabel =
    selectedOption?.label ??
    (label === "Số kết quả" ? `${value} hồ sơ / trang` : value);

  useEffect(() => {
    if (!open) return;

    optionRefs.current[activeIndex]?.focus();
  }, [activeIndex, open]);

  useEffect(() => {
    if (!open) return;

    const handleOutsideClick = (event: MouseEvent): void => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [open]);

  const handleOptionKeyDown = (
    event: ReactKeyboardEvent<HTMLButtonElement>,
    index: number,
  ): void => {
    let nextIndex: number | undefined;

    if (event.key === "ArrowDown") {
      nextIndex = (index + 1) % options.length;
    } else if (event.key === "ArrowUp") {
      nextIndex = (index - 1 + options.length) % options.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = options.length - 1;
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
      return;
    }

    if (nextIndex !== undefined) {
      event.preventDefault();
      setActiveIndex(nextIndex);
    }
  };

  return (
    <div
      ref={containerRef}
      className={cn("relative", compact && "min-w-36")}
      onBlur={(event: ReactFocusEvent<HTMLDivElement>) => {
        if (
          !event.currentTarget.contains(
            event.relatedTarget as Node | null,
          )
        ) {
          setOpen(false);
        }
      }}
    >
      {!compact && (
        <span className="mb-1.5 block text-small font-semibold text-ink">
          {label}
        </span>
      )}
      <button
        type="button"
        ref={triggerRef}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={`${label}: ${selectedLabel}`}
        onClick={() => {
          setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
          setOpen((previous) => !previous);
        }}
        onKeyDown={(event) => {
          if (
            !open &&
            ["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)
          ) {
            event.preventDefault();
            setActiveIndex(
              event.key === "Home"
                ? 0
                : event.key === "End"
                  ? options.length - 1
                  : selectedIndex >= 0
                    ? selectedIndex
                    : 0,
            );
            setOpen(true);
          }
        }}
        className={cn(
          "inline-flex h-11 w-full items-center justify-between gap-2 rounded-input border bg-surface px-3 text-left text-small transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
          open
            ? "border-brand-500 bg-brand-50 text-brand-800 ring-2 ring-brand-100"
            : "border-line-strong text-ink hover:border-brand-400",
          compact && "h-11 min-w-36 shadow-sm",
        )}
      >
        <span className="truncate">
          {compact ? (
            <>
              <span className="text-ink-3">{label}: </span>
              <span className="font-semibold text-ink">{selectedLabel}</span>
            </>
          ) : (
            selectedLabel
          )}
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-ink-3 transition-transform duration-200",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>

      {open && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label={label}
          className="absolute left-0 top-[calc(100%+6px)] z-30 max-h-64 w-full min-w-[220px] overflow-y-auto rounded-card border border-line bg-surface p-1.5 shadow-lg"
        >
          {options.map((option, index) => {
            const selected = option.value === value;
            return (
              <li key={option.value}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  tabIndex={activeIndex === index ? 0 : -1}
                  ref={(element) => {
                    optionRefs.current[index] = element;
                  }}
                  onFocus={() => setActiveIndex(index)}
                  onKeyDown={(event) => handleOptionKeyDown(event, index)}
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                    triggerRef.current?.focus();
                  }}
                  className={cn(
                    "flex min-h-10 w-full items-center justify-between gap-2 rounded-button px-3 py-2 text-left text-small transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                    selected
                      ? "bg-brand-100 font-semibold text-brand-800"
                      : "text-ink hover:bg-brand-200 hover:text-brand-800",
                  )}
                >
                  <span>{option.label}</span>
                  {selected && (
                    <Check
                      className="h-4 w-4 shrink-0 text-brand-600"
                      aria-hidden="true"
                    />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

interface SegmentedToggleProps<T extends string> {
  label: string;
  value: T;
  options: readonly FilterOption<T>[];
  activeClassName: string;
  onChange: (value: T) => void;
}

function SegmentedToggle<T extends string>({
  label,
  value,
  options,
  activeClassName,
  onChange,
}: SegmentedToggleProps<T>): ReactElement {
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  return (
    <div>
      <span className="mb-1.5 block text-caption font-semibold text-ink-2">
        {label}
      </span>
      <div
        role="radiogroup"
        aria-label={label}
        className="grid grid-cols-3 gap-1 rounded-input border border-line bg-canvas p-1"
      >
        {options.map((option, index) => {
          const active = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={active}
              tabIndex={active ? 0 : -1}
              ref={(element) => {
                optionRefs.current[index] = element;
              }}
              onKeyDown={(event) => {
                const nextIndex =
                  event.key === "ArrowRight" || event.key === "ArrowDown"
                    ? (index + 1) % options.length
                    : event.key === "ArrowLeft" || event.key === "ArrowUp"
                      ? (index - 1 + options.length) % options.length
                      : event.key === "Home"
                        ? 0
                        : event.key === "End"
                          ? options.length - 1
                          : undefined;

                if (nextIndex === undefined) return;
                event.preventDefault();
                onChange(options[nextIndex].value);
                optionRefs.current[nextIndex]?.focus();
              }}
              onClick={() => onChange(option.value)}
              className={cn(
                "inline-flex min-h-8 h-auto items-center justify-center whitespace-normal rounded-lg px-1 py-1 text-center text-caption leading-tight font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                active
                  ? cn("shadow-sm", activeClassName)
                  : "text-ink-2 hover:bg-surface hover:text-ink",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export interface CareerProfileFilterBarProps {
  draft: CareerProfileFilterDraft;
  isFetching: boolean;
  activeFilters: CareerProfileActiveFilter[];
  advancedFilterCount: number;
  validationError?: CareerProfileFilterValidationError;
  onDraftChange: <K extends keyof CareerProfileFilterDraft>(
    key: K,
    value: CareerProfileFilterDraft[K],
  ) => void;
  onSubmit: () => void;
  onReset: () => void;
  onRemoveActiveFilter: (key: CareerProfileActiveFilter["key"]) => void;
}

const EXPERIENCE_SEGMENT_OPTIONS: FilterOption<
  CareerProfileFilterDraft["hasExperience"]
>[] = [
  { value: "any", label: "Tất cả" },
  { value: "true", label: "Có kinh nghiệm" },
  { value: "false", label: "Chưa có" },
];

const PROJECT_SEGMENT_OPTIONS: FilterOption<
  CareerProfileFilterDraft["hasProject"]
>[] = [
  { value: "any", label: "Tất cả" },
  { value: "true", label: "Có dự án" },
  { value: "false", label: "Chưa có" },
];

const SORT_OPTIONS: FilterOption<CareerProfileFilterDraft["sortBy"]>[] = [
  { value: "updatedAt", label: "Cập nhật gần đây" },
  { value: "fullName", label: "Họ và tên" },
  { value: "academicYear", label: "Khóa tuyển sinh" },
];

const LIMIT_OPTIONS: FilterOption[] = [
  { value: "10", label: "10 / trang" },
  { value: "20", label: "20 / trang" },
  { value: "50", label: "50 / trang" },
];

function getActiveFilterClassName(
  key: CareerProfileActiveFilter["key"],
): string {
  if (key === "major" || key === "faculty" || key === "academicYear") {
    return "border-warning-border bg-sand-100 text-sand-ink hover:opacity-90";
  }
  if (key === "hasExperience" || key === "experienceKeyword") {
    return "border-success-border bg-sage-100 text-sage-ink hover:opacity-90";
  }
  if (key === "hasProject" || key === "projectKeyword") {
    return "border-info-border bg-mist-100 text-mist-ink hover:opacity-90";
  }
  return "border-brand-200 bg-brand-50 text-brand-800 hover:border-brand-400 hover:bg-brand-100";
}

export function CareerProfileFilterBar({
  draft,
  isFetching,
  activeFilters,
  advancedFilterCount,
  validationError,
  onDraftChange,
  onSubmit,
  onReset,
  onRemoveActiveFilter,
}: CareerProfileFilterBarProps): ReactElement {
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const advancedPanelId = useId();
  const advancedToggleRef = useRef<HTMLButtonElement>(null);
  const advancedPanelRef = useRef<HTMLDivElement>(null);
  const skillsInputRef = useRef<HTMLInputElement>(null);
  const academicYearInputRef = useRef<HTMLInputElement>(null);
  const validationErrorId = `${advancedPanelId}-validation-error`;

  useEffect(() => {
    if (
      !advancedOpen &&
      advancedPanelRef.current?.contains(document.activeElement)
    ) {
      advancedToggleRef.current?.focus();
    }
  }, [advancedOpen]);

  useEffect(() => {
    if (validationError?.field === "skills") {
      skillsInputRef.current?.focus();
    } else if (validationError?.field === "academicYear") {
      academicYearInputRef.current?.focus();
    }
  }, [validationError]);

  const academicDraftCount =
    Number(Boolean(draft.faculty.trim())) +
    Number(Boolean(draft.academicYear.trim()));
  const experienceDraftCount =
    Number(draft.hasExperience !== "any") +
    Number(Boolean(draft.experienceKeyword.trim()));
  const projectDraftCount =
    Number(draft.hasProject !== "any") +
    Number(Boolean(draft.projectKeyword.trim()));
  const totalAdvancedDraftCount =
    academicDraftCount + experienceDraftCount + projectDraftCount;

  const handleClearAdvanced = (): void => {
    onDraftChange("faculty", "");
    onDraftChange("academicYear", "");
    onDraftChange("hasExperience", "any");
    onDraftChange("experienceKeyword", "");
    onDraftChange("hasProject", "any");
    onDraftChange("projectKeyword", "");
  };

  return (
    <section
      aria-label="Tìm kiếm và lọc hồ sơ ứng viên"
      className="overflow-hidden rounded-panel border border-line bg-surface shadow-sm"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4 pb-3 md:px-5 md:pt-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-input bg-brand-50 text-brand-600">
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-body-lg font-bold text-ink">
              Tiêu chí tìm kiếm
            </h2>
            <p className="truncate text-caption text-ink-3">
              Lọc theo từ khóa, ngành học, kỹ năng và năng lực thực tiễn
            </p>
          </div>
        </div>

        {activeFilters.length > 0 && (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-pill border border-warning-border bg-sand-100 px-3 py-1 text-caption font-semibold text-sand-ink">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-pill bg-sand"
            />
            <span>{activeFilters.length} đang áp dụng</span>
          </span>
        )}
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        {/* Hàng tìm kiếm chính — Command Bar thống nhất */}
        <div className="px-4 pb-3.5 md:px-5">
          <div className="grid grid-cols-1 gap-2 rounded-card border border-line bg-canvas p-1.5 md:grid-cols-2 desktop:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
            {/* Từ khóa */}
            <label className="flex h-11 min-w-0 items-center gap-2 rounded-input border border-transparent bg-surface px-3 transition-all focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100">
              <Search
                className="h-4 w-4 shrink-0 text-ink-3"
                aria-hidden="true"
              />
              <input
                type="text"
                aria-label="Từ khóa"
                placeholder="Từ khóa (tên, ngành, kỹ năng...)"
                value={draft.keyword}
                maxLength={200}
                onChange={(event) =>
                  onDraftChange("keyword", event.target.value)
                }
                className="w-full min-w-0 bg-transparent text-small font-medium text-ink placeholder:font-normal placeholder:text-ink-3 focus:outline-none"
              />
              {draft.keyword && (
                <button
                  type="button"
                  aria-label="Xóa từ khóa"
                  onClick={() => onDraftChange("keyword", "")}
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-pill text-ink-3 transition-colors hover:bg-subtle hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </label>

            {/* Ngành đào tạo */}
            <label className="flex h-11 min-w-0 items-center gap-2 rounded-input border border-transparent bg-surface px-3 transition-all focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100">
              <GraduationCap
                className="h-4 w-4 shrink-0 text-ink-3"
                aria-hidden="true"
              />
              <input
                type="text"
                aria-label="Ngành đào tạo"
                placeholder="Ngành đào tạo (vd: CNTT)"
                value={draft.major}
                maxLength={150}
                onChange={(event) => onDraftChange("major", event.target.value)}
                className="w-full min-w-0 bg-transparent text-small font-medium text-ink placeholder:font-normal placeholder:text-ink-3 focus:outline-none"
              />
              {draft.major && (
                <button
                  type="button"
                  aria-label="Xóa ngành đào tạo"
                  onClick={() => onDraftChange("major", "")}
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-pill text-ink-3 transition-colors hover:bg-subtle hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </label>

            {/* Kỹ năng — icon Wrench phù hợp */}
            <label className="flex h-11 min-w-0 items-center gap-2 rounded-input border border-transparent bg-surface px-3 transition-all focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100">
              <Wrench
                className="h-4 w-4 shrink-0 text-ink-3"
                aria-hidden="true"
              />
              <input
                id={`${advancedPanelId}-skills`}
                ref={skillsInputRef}
                type="text"
                aria-label="Kỹ năng"
                aria-invalid={validationError?.field === "skills"}
                aria-describedby={
                  validationError?.field === "skills"
                    ? validationErrorId
                    : undefined
                }
                placeholder="Kỹ năng: React, SQL, Tiếng Anh"
                title="Phân tách bằng dấu phẩy; khớp bất kỳ kỹ năng nào."
                value={draft.skills}
                maxLength={500}
                onChange={(event) =>
                  onDraftChange("skills", event.target.value)
                }
                className="w-full min-w-0 bg-transparent text-small font-medium text-ink placeholder:font-normal placeholder:text-ink-3 focus:outline-none"
              />
              {draft.skills && (
                <button
                  type="button"
                  aria-label="Xóa kỹ năng"
                  onClick={() => onDraftChange("skills", "")}
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-pill text-ink-3 transition-colors hover:bg-subtle hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
              <span
                title="Phân tách bằng dấu phẩy; khớp bất kỳ kỹ năng nào."
                aria-label="Phân tách bằng dấu phẩy; khớp bất kỳ kỹ năng nào."
                className="inline-flex h-4 w-4 shrink-0 cursor-help items-center justify-center rounded-full bg-subtle text-[10px] font-bold text-ink-2"
              >
                ?
              </span>
            </label>

            {/* Nút tìm ứng viên */}
            <Button
              type="submit"
              variant="primary"
              size="md"
              className="h-11 w-full rounded-input shadow-sm desktop:w-auto desktop:min-w-36"
              isLoading={isFetching}
            >
              {!isFetching && <Search className="h-4 w-4" aria-hidden="true" />}
              <span>Tìm ứng viên</span>
            </Button>
          </div>
        </div>

        {/* Thanh điều khiển phụ */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-line bg-subtle px-4 py-2.5 md:px-5">
          <button
            type="button"
            ref={advancedToggleRef}
            aria-expanded={advancedOpen}
            aria-controls={advancedPanelId}
            onClick={() => setAdvancedOpen((previous) => !previous)}
            className={cn(
              "inline-flex h-10 items-center gap-2 rounded-pill border px-3.5 text-small font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
              advancedOpen || advancedFilterCount > 0
                ? "border-clay-600 bg-clay-100 text-clay-ink"
                : "border-warning-border bg-clay-100 text-clay-ink hover:border-clay-600",
            )}
          >
            <Filter className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {advancedOpen ? "Ẩn bộ lọc nâng cao" : "Bộ lọc nâng cao"}
            </span>
            {advancedFilterCount > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-pill bg-clay-600 px-1.5 text-caption font-bold tabular-nums text-white">
                {advancedFilterCount}
              </span>
            )}
            <ChevronDown
              className={cn(
                "h-4 w-4 shrink-0 transition-transform duration-200",
                advancedOpen && "rotate-180",
              )}
              aria-hidden="true"
            />
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <FilterSelectDropdown
              label="Sắp xếp"
              value={draft.sortBy}
              options={SORT_OPTIONS}
              onChange={(value) => onDraftChange("sortBy", value)}
              compact
            />

            {/* Giữ nguyên thiết kế nút Tăng/Giảm dần theo phiên bản cũ */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="group h-11 rounded-pill border-line-strong bg-surface px-2.5 text-ink-2 shadow-sm hover:border-brand-400 hover:bg-brand-100 hover:text-brand-800"
              aria-pressed={draft.sortOrder === "asc"}
              aria-label={
                draft.sortOrder === "asc"
                  ? "Đang sắp xếp tăng dần, bấm để chuyển sang giảm dần"
                  : "Đang sắp xếp giảm dần, bấm để chuyển sang tăng dần"
              }
              onClick={() =>
                onDraftChange(
                  "sortOrder",
                  draft.sortOrder === "asc" ? "desc" : "asc",
                )
              }
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-pill bg-brand-600 text-white transition-colors group-hover:bg-brand-700">
                {draft.sortOrder === "asc" ? (
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                )}
              </span>
              <span className="text-caption font-semibold">
                {draft.sortOrder === "asc" ? "Tăng dần" : "Giảm dần"}
              </span>
            </Button>

            <FilterSelectDropdown
              label="Số kết quả"
              value={String(draft.limit)}
              options={LIMIT_OPTIONS}
              onChange={(value) => onDraftChange("limit", Number(value))}
              compact
            />

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-11"
              onClick={onReset}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Đặt lại</span>
            </Button>
          </div>
        </div>

        {/* Panel Bộ lọc nâng cao — 3 thẻ con Tonal mở trượt mượt */}
        <div
          id={advancedPanelId}
          ref={advancedPanelRef}
          aria-hidden={!advancedOpen}
          inert={!advancedOpen}
          className={cn(
            "grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none",
            advancedOpen
              ? "grid-rows-[1fr] opacity-100"
              : "pointer-events-none grid-rows-[0fr] opacity-0",
          )}
        >
          <div className="overflow-hidden">
            <div className="space-y-4 border-t border-line bg-canvas px-4 py-4 pb-5 md:px-5">
              <div className="grid gap-3.5 md:grid-cols-2 desktop:grid-cols-3">
                {/* Thẻ 1: Học thuật (Sand) */}
                <section className="overflow-hidden rounded-card border-[1.5px] border-warning-border bg-surface shadow-sm">
                  <div className="flex items-center justify-between gap-2 border-b border-warning-border bg-sand-100 px-3.5 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-warning-border bg-surface text-sand-ink">
                        <GraduationCap
                          className="h-4 w-4"
                          aria-hidden="true"
                        />
                      </span>
                      <h3 className="text-small font-bold text-sand-ink">
                        Học thuật
                      </h3>
                    </div>
                    <span
                      className={cn(
                        "rounded-pill border px-2 py-0.5 text-caption font-semibold tabular-nums",
                        academicDraftCount > 0
                          ? "border-warning-border bg-sand text-ink"
                          : "border-warning-border bg-surface text-sand-ink",
                      )}
                    >
                      {academicDraftCount > 0
                        ? `${academicDraftCount} đang chọn`
                        : "2 trường"}
                    </span>
                  </div>

                  <div className="space-y-3 p-3.5">
                    <div>
                      <label
                        htmlFor={`${advancedPanelId}-faculty`}
                        className="mb-1.5 block text-caption font-semibold text-ink-2"
                      >
                        Khoa
                      </label>
                      <input
                        id={`${advancedPanelId}-faculty`}
                        type="text"
                        placeholder="Ví dụ: Công nghệ thông tin"
                        value={draft.faculty}
                        maxLength={150}
                        onChange={(event) =>
                          onDraftChange("faculty", event.target.value)
                        }
                        className="h-10 w-full rounded-input border border-line-strong bg-surface px-3 text-small text-ink placeholder:text-ink-3 transition-colors focus:border-warning-border focus:outline-none focus:ring-2 focus:ring-sand-100"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`${advancedPanelId}-year`}
                        className="mb-1.5 block text-caption font-semibold text-ink-2"
                      >
                        Khóa tuyển sinh
                      </label>
                      <input
                        id={`${advancedPanelId}-year`}
                        ref={academicYearInputRef}
                        type="number"
                        min={1}
                        max={9999}
                        step={1}
                        inputMode="numeric"
                        aria-invalid={
                          validationError?.field === "academicYear"
                        }
                        aria-describedby={
                          validationError?.field === "academicYear"
                            ? validationErrorId
                            : undefined
                        }
                        placeholder="Ví dụ: 23 hoặc 2023"
                        value={draft.academicYear}
                        onChange={(event) =>
                          onDraftChange("academicYear", event.target.value)
                        }
                        className="h-10 w-full rounded-input border border-line-strong bg-surface px-3 text-small tabular-nums text-ink placeholder:text-ink-3 transition-colors focus:border-warning-border focus:outline-none focus:ring-2 focus:ring-sand-100"
                      />
                    </div>
                  </div>
                </section>

                {/* Thẻ 2: Kinh nghiệm (Sage) */}
                <section className="overflow-hidden rounded-card border-[1.5px] border-success-border bg-surface shadow-sm">
                  <div className="flex items-center justify-between gap-2 border-b border-success-border bg-sage-100 px-3.5 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-success-border bg-surface text-sage-ink">
                        <Briefcase className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <h3 className="text-small font-bold text-sage-ink">
                        Kinh nghiệm
                      </h3>
                    </div>
                    <span
                      className={cn(
                        "rounded-pill border px-2 py-0.5 text-caption font-semibold tabular-nums",
                        experienceDraftCount > 0
                          ? "border-sage-600 bg-sage-600 text-white"
                          : "border-success-border bg-surface text-sage-ink",
                      )}
                    >
                      {experienceDraftCount > 0
                        ? `${experienceDraftCount} đang chọn`
                        : "2 trường"}
                    </span>
                  </div>

                  <div className="space-y-3 p-3.5">
                    <SegmentedToggle
                      label="Trạng thái kinh nghiệm"
                      value={draft.hasExperience}
                      options={EXPERIENCE_SEGMENT_OPTIONS}
                      activeClassName="bg-sage-600 text-white"
                      onChange={(value) =>
                        onDraftChange("hasExperience", value)
                      }
                    />

                    <div>
                      <label
                        htmlFor={`${advancedPanelId}-exp-kw`}
                        className="mb-1.5 block text-caption font-semibold text-ink-2"
                      >
                        Từ khóa kinh nghiệm
                      </label>
                      <input
                        id={`${advancedPanelId}-exp-kw`}
                        type="text"
                        placeholder="Công ty hoặc vị trí"
                        value={draft.experienceKeyword}
                        maxLength={150}
                        onChange={(event) =>
                          onDraftChange("experienceKeyword", event.target.value)
                        }
                        className="h-10 w-full rounded-input border border-line-strong bg-surface px-3 text-small text-ink placeholder:text-ink-3 transition-colors focus:border-success-border focus:outline-none focus:ring-2 focus:ring-sage-100"
                      />
                    </div>
                  </div>
                </section>

                {/* Thẻ 3: Dự án (Mist) */}
                <section className="overflow-hidden rounded-card border-[1.5px] border-info-border bg-surface shadow-sm md:col-span-2 desktop:col-span-1">
                  <div className="flex items-center justify-between gap-2 border-b border-info-border bg-mist-100 px-3.5 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-info-border bg-surface text-mist-ink">
                        <FolderGit2 className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <h3 className="text-small font-bold text-mist-ink">
                        Dự án
                      </h3>
                    </div>
                    <span
                      className={cn(
                        "rounded-pill border px-2 py-0.5 text-caption font-semibold tabular-nums",
                        projectDraftCount > 0
                          ? "border-brand-600 bg-brand-600 text-white"
                          : "border-info-border bg-surface text-mist-ink",
                      )}
                    >
                      {projectDraftCount > 0
                        ? `${projectDraftCount} đang chọn`
                        : "2 trường"}
                    </span>
                  </div>

                  <div className="space-y-3 p-3.5">
                    <SegmentedToggle
                      label="Trạng thái dự án"
                      value={draft.hasProject}
                      options={PROJECT_SEGMENT_OPTIONS}
                      activeClassName="bg-brand-600 text-white"
                      onChange={(value) => onDraftChange("hasProject", value)}
                    />

                    <div>
                      <label
                        htmlFor={`${advancedPanelId}-proj-kw`}
                        className="mb-1.5 block text-caption font-semibold text-ink-2"
                      >
                        Từ khóa dự án
                      </label>
                      <input
                        id={`${advancedPanelId}-proj-kw`}
                        type="text"
                        placeholder="Tên, vai trò hoặc công nghệ"
                        value={draft.projectKeyword}
                        maxLength={150}
                        onChange={(event) =>
                          onDraftChange("projectKeyword", event.target.value)
                        }
                        className="h-10 w-full rounded-input border border-line-strong bg-surface px-3 text-small text-ink placeholder:text-ink-3 transition-colors focus:border-info-border focus:outline-none focus:ring-2 focus:ring-mist-100"
                      />
                    </div>
                  </div>
                </section>
              </div>

              {/* Thanh hành động cuối panel nâng cao */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <p className="text-caption text-ink-2">
                  {totalAdvancedDraftCount > 0
                    ? `Đang chọn ${totalAdvancedDraftCount} tiêu chí nâng cao. Nhấn Áp dụng bộ lọc để cập nhật danh sách.`
                    : "Chọn nhanh trạng thái kinh nghiệm hoặc dự án để thu hẹp hồ sơ phù hợp."}
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={totalAdvancedDraftCount === 0}
                    onClick={handleClearAdvanced}
                    className="inline-flex h-9 items-center justify-center rounded-button px-3 text-caption font-semibold text-clay-ink transition-colors hover:bg-clay-100 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Xóa lọc nâng cao
                  </button>
                  <Button type="submit" variant="primary" size="sm">
                    Áp dụng bộ lọc
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Lỗi validate */}
        {validationError && (
          <p
            id={validationErrorId}
            className="border-t border-danger-border bg-danger-bg px-4 py-2 text-small text-danger-ink md:px-5"
            role="alert"
          >
            {validationError.message}
          </p>
        )}

        {/* Dải Active Filter Chips */}
        {activeFilters.length > 0 && (
          <div
            aria-label="Tiêu chí đang áp dụng"
            className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3 md:px-5"
          >
            <span className="text-caption font-semibold text-ink-2">
              Đang lọc:
            </span>
            {activeFilters.map((filter) => (
              <button
                key={filter.key}
                type="button"
                onClick={() => onRemoveActiveFilter(filter.key)}
                aria-label={`Bỏ bộ lọc ${filter.label}`}
                className={cn(
                  "inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-pill border px-3 py-1 text-caption font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                  getActiveFilterClassName(filter.key),
                )}
              >
                <span className="max-w-[min(55vw,320px)] truncate">
                  {filter.label}
                </span>
                <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </button>
            ))}
            <button
              type="button"
              onClick={onReset}
              className="ml-auto text-caption font-semibold text-danger-ink hover:underline"
            >
              Xóa tất cả
            </button>
          </div>
        )}

        <span className="sr-only" aria-live="polite">
          {isFetching ? "Đang tìm hồ sơ ứng viên" : ""}
        </span>
      </form>
    </section>
  );
}
