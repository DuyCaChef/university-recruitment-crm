import { useEffect, useId, useRef, useState, type ReactElement } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  Filter,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { Button, Input } from "@/components/ui";
import { cn } from "@/shared/lib/cn";
import type {
  CareerProfileActiveFilter,
  CareerProfileFilterDraft,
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
  const listboxId = useId();
  const selectedOption = options.find((option) => option.value === value);
  const selectedLabel =
    selectedOption?.label ??
    (label === "Số kết quả" ? `${value} hồ sơ / trang` : value);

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
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className={cn("relative", compact && "min-w-36")}>
      {!compact && (
        <span className="mb-1.5 block text-small font-semibold text-ink">
          {label}
        </span>
      )}
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={`${label}: ${selectedLabel}`}
        onClick={() => setOpen((previous) => !previous)}
        className={cn(
          "inline-flex h-11 w-full items-center justify-between gap-2 rounded-input border bg-surface px-3 text-left text-small transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
          open
            ? "border-brand-500 bg-brand-50 text-brand-800 ring-2 ring-brand-100"
            : "border-line-strong text-ink hover:border-brand-400",
          compact && "h-11 min-w-36",
        )}
      >
        <span className="truncate">
          {compact ? `${label}: ${selectedLabel}` : selectedLabel}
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
          {options.map((option) => {
            const selected = option.value === value;
            return (
              <li key={option.value}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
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

export interface CareerProfileFilterBarProps {
  draft: CareerProfileFilterDraft;
  isFetching: boolean;
  activeFilters: CareerProfileActiveFilter[];
  advancedFilterCount: number;
  validationError?: string;
  onDraftChange: <K extends keyof CareerProfileFilterDraft>(
    key: K,
    value: CareerProfileFilterDraft[K],
  ) => void;
  onSubmit: () => void;
  onReset: () => void;
  onRemoveActiveFilter: (key: CareerProfileActiveFilter["key"]) => void;
}

const EXPERIENCE_OPTIONS: FilterOption<
  CareerProfileFilterDraft["hasExperience"]
>[] = [
  { value: "any", label: "Không giới hạn" },
  { value: "true", label: "Có kinh nghiệm" },
  { value: "false", label: "Chưa có kinh nghiệm" },
];

const PROJECT_OPTIONS: FilterOption<CareerProfileFilterDraft["hasProject"]>[] = [
  { value: "any", label: "Không giới hạn" },
  { value: "true", label: "Có dự án" },
  { value: "false", label: "Chưa có dự án" },
];

const SORT_OPTIONS: FilterOption<CareerProfileFilterDraft["sortBy"]>[] = [
  { value: "updatedAt", label: "Hồ sơ cập nhật gần đây" },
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

  return (
    <section
      aria-label="Tìm kiếm và lọc hồ sơ ứng viên"
      className="rounded-panel border border-line bg-surface shadow-sm"
    >
      <div className="flex items-center justify-between gap-3 px-4 pt-4 pb-2 md:px-5 md:pt-5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-input bg-brand-50 text-brand-600">
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          </span>
          <h2 className="truncate text-body-lg font-semibold text-ink">
            Tiêu chí tìm kiếm
          </h2>
        </div>
        {activeFilters.length > 0 && (
          <span className="shrink-0 rounded-pill border border-warning-border bg-sand-100 px-2.5 py-1 text-caption font-semibold text-sand-ink">
            {activeFilters.length} đang áp dụng
          </span>
        )}
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
        className="space-y-3 px-4 pb-4 md:px-5 md:pb-5"
      >
        <div className="grid gap-3 md:grid-cols-2 desktop:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
          <Input
            label="Từ khóa"
            placeholder="Tên, ngành, kỹ năng..."
            value={draft.keyword}
            maxLength={200}
            onChange={(event) => onDraftChange("keyword", event.target.value)}
          />
          <Input
            label="Ngành đào tạo"
            placeholder="Ví dụ: Công nghệ thông tin"
            value={draft.major}
            maxLength={150}
            onChange={(event) => onDraftChange("major", event.target.value)}
          />
          <Input
            label="Kỹ năng"
            placeholder="React, SQL, Tiếng Anh"
            helperText="Phân tách bằng dấu phẩy; khớp bất kỳ."
            value={draft.skills}
            maxLength={500}
            onChange={(event) => onDraftChange("skills", event.target.value)}
          />
          <div className="desktop:pt-7">
            <Button
              type="submit"
              variant="primary"
              size="md"
              className="w-full desktop:min-w-36 desktop:w-auto"
              isLoading={isFetching}
            >
              {!isFetching && <Search className="h-4 w-4" aria-hidden="true" />}
              <span>Tìm ứng viên</span>
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-input bg-subtle/60 px-2 py-2">
          <Button
            type="button"
            variant="ghost"
            size="md"
            className={cn(
              "group h-11 border-0 bg-transparent px-2.5 text-clay-ink shadow-none transition-colors hover:bg-transparent hover:text-clay-600 hover:shadow-none hover:translate-y-0 active:bg-transparent active:translate-y-0 active:shadow-none focus-visible:bg-transparent",
              advancedOpen && "text-clay-600",
            )}
            aria-expanded={advancedOpen}
            aria-controls={advancedPanelId}
            onClick={() => setAdvancedOpen((previous) => !previous)}
          >
            <Filter className="h-4 w-4" aria-hidden="true" />
            <span
              className={cn(
                "underline-offset-4 decoration-1",
                advancedOpen
                  ? "underline"
                  : "group-hover:underline group-focus-visible:underline",
              )}
            >
              {advancedOpen ? "Ẩn bộ lọc nâng cao" : "Bộ lọc nâng cao"}
            </span>
            {advancedFilterCount > 0 && (
              <span className="text-caption font-bold text-clay-ink">
                {advancedFilterCount}
              </span>
            )}
            <ChevronDown
              className={cn(
                "h-4 w-4 transition-transform duration-200",
                advancedOpen && "rotate-180",
              )}
              aria-hidden="true"
            />
          </Button>

          <div className="flex flex-wrap items-center gap-2">
            <FilterSelectDropdown
              label="Sắp xếp"
              value={draft.sortBy}
              options={SORT_OPTIONS}
              onChange={(value) => onDraftChange("sortBy", value)}
              compact
            />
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

        {advancedOpen && (
          <div
            id={advancedPanelId}
            className="grid gap-4 border-t border-line pt-4 md:grid-cols-2 desktop:grid-cols-3"
          >
            <section className="space-y-3 border-l-2 border-warning-border pl-3">
              <h3 className="text-small font-semibold text-sand-ink">
                Học thuật
              </h3>
              <Input
                label="Khoa"
                placeholder="Nhập tên khoa"
                value={draft.faculty}
                maxLength={150}
                onChange={(event) =>
                  onDraftChange("faculty", event.target.value)
                }
              />
              <Input
                label="Khóa tuyển sinh"
                type="number"
                min={1}
                max={9999}
                step={1}
                inputMode="numeric"
                placeholder="Ví dụ: 23 hoặc 2023"
                value={draft.academicYear}
                onChange={(event) =>
                  onDraftChange("academicYear", event.target.value)
                }
              />
            </section>
            <section className="space-y-3 border-l-2 border-success-border pl-3">
              <h3 className="text-small font-semibold text-success-ink">
                Kinh nghiệm
              </h3>
              <FilterSelectDropdown
                label="Kinh nghiệm"
                value={draft.hasExperience}
                options={EXPERIENCE_OPTIONS}
                onChange={(value) => onDraftChange("hasExperience", value)}
              />
              <Input
                label="Từ khóa kinh nghiệm"
                placeholder="Công ty hoặc vị trí"
                value={draft.experienceKeyword}
                maxLength={150}
                onChange={(event) =>
                  onDraftChange("experienceKeyword", event.target.value)
                }
              />
            </section>
            <section className="space-y-3 border-l-2 border-info-border pl-3">
              <h3 className="text-small font-semibold text-info-ink">Dự án</h3>
              <FilterSelectDropdown
                label="Dự án"
                value={draft.hasProject}
                options={PROJECT_OPTIONS}
                onChange={(value) => onDraftChange("hasProject", value)}
              />
              <Input
                label="Từ khóa dự án"
                placeholder="Tên, vai trò hoặc công nghệ"
                value={draft.projectKeyword}
                maxLength={150}
                onChange={(event) =>
                  onDraftChange("projectKeyword", event.target.value)
                }
              />
            </section>
          </div>
        )}

        {validationError && (
          <p className="text-small text-danger-ink" role="alert">
            {validationError}
          </p>
        )}

        {activeFilters.length > 0 && (
          <div
            aria-label="Tiêu chí đang áp dụng"
            className="flex flex-wrap items-center gap-2 border-t border-line pt-3"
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
                  "inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-pill border px-3 py-1 text-caption font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                  getActiveFilterClassName(filter.key),
                )}
              >
                <span className="max-w-[min(55vw,320px)] truncate">
                  {filter.label}
                </span>
                <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </button>
            ))}
          </div>
        )}

        <span className="sr-only" aria-live="polite">
          {isFetching ? "Đang tìm hồ sơ ứng viên" : ""}
        </span>
      </form>
    </section>
  );
}
