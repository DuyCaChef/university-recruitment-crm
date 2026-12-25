import {
  useEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Briefcase,
  Check,
  ChevronDown,
  FilterX,
  Laptop,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/shared/lib/cn";
import {
  EMPLOYER_JOB_SORT_OPTIONS,
  EMPLOYMENT_TYPE_LABELS,
  EMPLOYMENT_TYPE_OPTIONS,
  JOB_STATUS_FILTER_OPTIONS,
  JOB_STATUS_META,
  WORK_MODE_LABELS,
  WORK_MODE_OPTIONS,
} from "../constants/jobDisplay";
import type {
  EmployerJobSortBy,
  EmploymentType,
  JobStatus,
  SortOrder,
  WorkMode,
} from "../types";

interface FilterSelectDropdownProps<T extends string> {
  label: string;
  icon: ReactNode;
  value: T | undefined;
  options: Array<{ value: T; label: string; dotClass?: string }>;
  onChange: (next: T | undefined) => void;
  allowClear?: boolean;
  align?: "left" | "right";
}

/**
 * Dropdown lọc / sắp xếp tùy biến đồng bộ Design System (Mục 6.2 — không dùng <select> gốc).
 */
function FilterSelectDropdown<T extends string>({
  label,
  icon,
  value,
  options,
  onChange,
  allowClear = true,
  align = "left",
}: FilterSelectDropdownProps<T>): ReactElement {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const selectedOption = options.find((opt) => opt.value === value);
  const isHighlighted = allowClear ? Boolean(selectedOption) : false;

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent): void => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <div
        className={cn(
          "inline-flex h-11 w-full items-center justify-between rounded-input border text-small transition-colors",
          isHighlighted || open
            ? "border-brand-500 bg-brand-50 text-brand-800 ring-2 ring-brand-100"
            : "border-line-strong bg-surface text-ink-2 hover:border-brand-400 hover:bg-brand-50",
        )}
      >
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
          className={cn(
            "inline-flex h-full min-w-0 flex-1 items-center justify-between gap-2 rounded-l-input pl-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
            isHighlighted && allowClear ? "pr-1.5" : "rounded-r-input pr-3",
          )}
        >
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <span className="shrink-0 text-ink-3" aria-hidden="true">
              {icon}
            </span>
            <span className="shrink-0 text-ink-3">{label}:</span>
            {selectedOption ? (
              <span className="inline-flex min-w-0 items-center gap-1.5 truncate font-semibold text-brand-700">
                {selectedOption.dotClass && (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "h-2 w-2 shrink-0 rounded-pill",
                      selectedOption.dotClass,
                    )}
                  />
                )}
                <span className="truncate">{selectedOption.label}</span>
              </span>
            ) : (
              <span className="truncate font-medium text-ink">Tất cả</span>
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

        {allowClear && selectedOption && (
          <button
            type="button"
            onClick={() => {
              onChange(undefined);
              setOpen(false);
            }}
            aria-label={`Bỏ lọc ${label}`}
            className="mr-1.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xs text-brand-600 transition-colors hover:bg-brand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {open && (
        <ul
          role="listbox"
          aria-label={`Chọn ${label}`}
          className={cn(
            "absolute top-[calc(100%+6px)] z-30 min-w-[220px] rounded-card border border-line bg-surface p-1.5 shadow-lg",
            align === "right" ? "right-0" : "left-0",
          )}
        >
          {allowClear && (
            <li>
              <button
                type="button"
                role="option"
                aria-selected={value === undefined}
                onClick={() => {
                  onChange(undefined);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-button px-3 py-2 text-left text-small transition-colors",
                  value === undefined
                    ? "bg-brand-100 font-semibold text-brand-800"
                    : "text-ink hover:bg-brand-200 hover:text-brand-800",
                )}
              >
                <span>Tất cả</span>
                {value === undefined && (
                  <Check
                    className="h-4 w-4 shrink-0 text-brand-600"
                    aria-hidden="true"
                  />
                )}
              </button>
            </li>
          )}

          {options.map((opt) => {
            const selected = value === opt.value;
            return (
              <li key={opt.value}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(allowClear && selected ? undefined : opt.value);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-button px-3 py-2 text-left text-small transition-colors",
                    selected
                      ? "bg-brand-100 font-semibold text-brand-800"
                      : "text-ink hover:bg-brand-200 hover:text-brand-800",
                  )}
                >
                  <span className="inline-flex items-center gap-2">
                    {opt.dotClass && (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "h-2 w-2 shrink-0 rounded-pill",
                          opt.dotClass,
                        )}
                      />
                    )}
                    <span>{opt.label}</span>
                  </span>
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

export interface EmployerJobFilterBarProps {
  searchInput: string;
  appliedSearch: string;
  status: JobStatus | undefined;
  employmentType: EmploymentType | undefined;
  workMode: WorkMode | undefined;
  sortBy: EmployerJobSortBy;
  sortOrder: SortOrder;
  totalCount: number | undefined;
  hasActiveFilters: boolean;
  onSearchInputChange: (value: string) => void;
  onClearSearch: () => void;
  onStatusChange: (next: JobStatus | undefined) => void;
  onEmploymentTypeChange: (next: EmploymentType | undefined) => void;
  onWorkModeChange: (next: WorkMode | undefined) => void;
  onSortByChange: (next: EmployerJobSortBy) => void;
  onToggleSortOrder: () => void;
  onResetAllFilters: () => void;
}

export function EmployerJobFilterBar({
  searchInput,
  appliedSearch,
  status,
  employmentType,
  workMode,
  sortBy,
  sortOrder,
  totalCount,
  hasActiveFilters,
  onSearchInputChange,
  onClearSearch,
  onStatusChange,
  onEmploymentTypeChange,
  onWorkModeChange,
  onSortByChange,
  onToggleSortOrder,
  onResetAllFilters,
}: EmployerJobFilterBarProps): ReactElement {
  return (
    <section
      aria-label="Tìm kiếm, lọc và sắp xếp tin tuyển dụng"
      className="rounded-panel border border-brand-200 bg-surface shadow-md"
    >
      {/* Thanh tiêu đề bộ lọc */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-panel border-b border-brand-200 bg-brand-50 px-4 py-3 md:px-5">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-xs border border-brand-200 bg-surface text-brand-700">
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <span className="text-caption font-bold uppercase tracking-wider text-brand-800">
            Tìm kiếm &amp; Bộ lọc tin tuyển dụng
          </span>
        </div>

        {totalCount !== undefined && (
          <span className="inline-flex items-center rounded-pill border border-brand-200 bg-surface px-2.5 py-1 text-caption font-semibold tabular-nums text-brand-800">
            {hasActiveFilters
              ? `${totalCount} tin phù hợp`
              : `Tổng cộng ${totalCount} tin`}
          </span>
        )}
      </div>

      {/* Hàng 1: Tìm kiếm tiêu đề + Loại hình + Hình thức + Sắp xếp */}
      <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-12 md:px-5">
        <div className="relative md:col-span-12 desktop:col-span-5">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchInput}
            maxLength={100}
            onChange={(event) => onSearchInputChange(event.target.value)}
            placeholder="Tìm theo tiêu đề tin tuyển dụng..."
            aria-label="Tìm kiếm tin tuyển dụng theo tiêu đề"
            className="h-11 w-full rounded-input border border-line-strong bg-surface pl-10 pr-10 text-body text-ink placeholder:text-ink-3 transition-colors hover:border-brand-400 focus:border-brand-600 focus:outline-none focus:ring-4 focus:ring-brand-100 [&::-webkit-search-cancel-button]:appearance-none"
          />
          {searchInput && (
            <button
              type="button"
              onClick={onClearSearch}
              aria-label="Xóa từ khóa tìm kiếm"
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-xs text-ink-3 transition-colors hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="md:col-span-4 desktop:col-span-2">
          <FilterSelectDropdown
            label="Loại hình"
            icon={<Briefcase className="h-3.5 w-3.5" aria-hidden="true" />}
            value={employmentType}
            options={EMPLOYMENT_TYPE_OPTIONS}
            onChange={onEmploymentTypeChange}
          />
        </div>

        <div className="md:col-span-4 desktop:col-span-2">
          <FilterSelectDropdown
            label="Hình thức"
            icon={<Laptop className="h-3.5 w-3.5" aria-hidden="true" />}
            value={workMode}
            options={WORK_MODE_OPTIONS}
            onChange={onWorkModeChange}
          />
        </div>

        <div className="flex items-center gap-2 md:col-span-4 desktop:col-span-3">
          <div className="min-w-0 flex-1">
            <FilterSelectDropdown
              label="Sắp xếp"
              icon={<ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />}
              value={sortBy}
              options={EMPLOYER_JOB_SORT_OPTIONS}
              allowClear={false}
              align="right"
              onChange={(next) => {
                if (next) onSortByChange(next);
              }}
            />
          </div>

          <Button
            type="button"
            variant="outline"
            size="md"
            className="group h-11 shrink-0 gap-2 rounded-pill border-line-strong bg-surface px-2.5 text-ink-2 shadow-sm hover:border-brand-400 hover:bg-brand-100 hover:text-brand-800"
            onClick={onToggleSortOrder}
            aria-pressed={sortOrder === "asc"}
            title={
              sortOrder === "asc"
                ? "Đang sắp xếp tăng dần — bấm để chuyển giảm dần"
                : "Đang sắp xếp giảm dần — bấm để chuyển tăng dần"
            }
            aria-label={
              sortOrder === "asc"
                ? "Thứ tự tăng dần, bấm để đổi sang giảm dần"
                : "Thứ tự giảm dần, bấm để đổi sang tăng dần"
            }
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-pill bg-brand-600 text-white shadow-sm transition-colors group-hover:bg-brand-700">
              {sortOrder === "asc" ? (
                <ArrowUp className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              )}
            </span>
            <span className="hidden text-caption font-semibold desktop:inline">
              {sortOrder === "asc" ? "Tăng dần" : "Giảm dần"}
            </span>
          </Button>
        </div>
      </div>

      {/* Hàng 2: Chip lọc nhanh theo 5 trạng thái vòng đời Job (DESIGN_SYSTEM.md 6.3) */}
      <div
        className={cn(
          "flex flex-wrap items-center gap-2 border-t border-line bg-canvas px-4 py-3 md:px-5",
          !hasActiveFilters && "rounded-b-panel",
        )}
      >
        <span className="mr-1 text-caption font-semibold text-ink-3">
          Trạng thái:
        </span>

        <button
          type="button"
          aria-pressed={status === undefined}
          onClick={() => onStatusChange(undefined)}
          className={cn(
            "inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-pill border px-3 py-1 text-caption font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
            status === undefined
              ? "border-brand-600 bg-brand-600 text-white shadow-sm"
              : "border-line-strong bg-surface text-ink-2 hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700",
          )}
        >
          <span>Tất cả</span>
        </button>

        {JOB_STATUS_FILTER_OPTIONS.map((item) => {
          const active = status === item.value;
          return (
            <button
              key={item.value}
              type="button"
              aria-pressed={active}
              onClick={() =>
                onStatusChange(active ? undefined : item.value)
              }
              className={cn(
                "inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-pill border px-3 py-1 text-caption font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                active
                  ? "border-brand-600 bg-brand-600 text-white shadow-sm"
                  : "border-line-strong bg-surface text-ink-2 hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "h-2 w-2 shrink-0 rounded-pill",
                  active ? "bg-white" : item.dotClass,
                )}
              />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Hàng 3 (hiển thị khi có bộ lọc): Active Filter Chips + Đặt lại */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-2 rounded-b-panel border-t border-line bg-brand-50 px-4 py-2.5 text-caption md:px-5">
          <span className="font-semibold text-ink-2">Đang lọc:</span>

          {appliedSearch && (
            <button
              type="button"
              onClick={onClearSearch}
              className="inline-flex items-center gap-1.5 rounded-pill border border-brand-200 bg-surface px-2.5 py-1 font-medium text-ink transition-colors hover:border-danger-border hover:bg-danger-bg hover:text-danger-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <span className="max-w-[200px] truncate">
                Từ khóa: “{appliedSearch}”
              </span>
              <X className="h-3 w-3 shrink-0" aria-hidden="true" />
            </button>
          )}

          {status && (
            <button
              type="button"
              onClick={() => onStatusChange(undefined)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-pill border border-brand-200 bg-surface px-2.5 py-1 font-medium text-ink transition-colors hover:border-danger-border hover:bg-danger-bg hover:text-danger-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "h-2 w-2 shrink-0 rounded-pill",
                  JOB_STATUS_META[status].dotClass,
                )}
              />
              <span>Trạng thái: {JOB_STATUS_META[status].label}</span>
              <X className="h-3 w-3 shrink-0" aria-hidden="true" />
            </button>
          )}

          {employmentType && (
            <button
              type="button"
              onClick={() => onEmploymentTypeChange(undefined)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-pill border border-brand-200 bg-surface px-2.5 py-1 font-medium text-ink transition-colors hover:border-danger-border hover:bg-danger-bg hover:text-danger-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <span>Loại hình: {EMPLOYMENT_TYPE_LABELS[employmentType]}</span>
              <X className="h-3 w-3 shrink-0" aria-hidden="true" />
            </button>
          )}

          {workMode && (
            <button
              type="button"
              onClick={() => onWorkModeChange(undefined)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-pill border border-brand-200 bg-surface px-2.5 py-1 font-medium text-ink transition-colors hover:border-danger-border hover:bg-danger-bg hover:text-danger-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <span>Hình thức: {WORK_MODE_LABELS[workMode]}</span>
              <X className="h-3 w-3 shrink-0" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={onResetAllFilters}
            className="ml-auto inline-flex min-h-[32px] items-center gap-1 rounded-button px-2.5 py-1 font-semibold text-danger-ink transition-colors hover:bg-danger-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <FilterX className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Đặt lại bộ lọc</span>
          </button>
        </div>
      )}
    </section>
  );
}
