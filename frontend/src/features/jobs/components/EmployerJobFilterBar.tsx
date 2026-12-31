import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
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
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/shared/lib/cn";
import {
  EMPLOYER_JOB_SORT_OPTIONS,
  EMPLOYMENT_TYPE_OPTIONS,
  JOB_STATUS_FILTER_OPTIONS,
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
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const baseId = useId();
  const listboxId = `${baseId}-listbox`;

  const menuItems = useMemo(
    () => [
      ...(allowClear
        ? [{ value: undefined as T | undefined, label: "Tất cả", dotClass: undefined }]
        : []),
      ...options.map((opt) => ({
        value: opt.value as T | undefined,
        label: opt.label,
        dotClass: opt.dotClass,
      })),
    ],
    [allowClear, options],
  );

  const selectedIndex = Math.max(
    menuItems.findIndex((item) => item.value === value),
    0,
  );
  const selectedOption = options.find((opt) => opt.value === value);
  const isHighlighted = allowClear ? Boolean(selectedOption) : false;

  const closeMenu = (restoreFocus = false): void => {
    setOpen(false);
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  };

  const openMenu = (initialIndex?: number): void => {
    setActiveIndex(initialIndex ?? selectedIndex);
    setOpen(true);
  };

  const commitOption = (itemValue: T | undefined): void => {
    if (itemValue === undefined) {
      onChange(undefined);
    } else if (allowClear && itemValue === value) {
      onChange(undefined);
    } else {
      onChange(itemValue);
    }
    closeMenu(true);
  };

  const handleKeyDown = (
    event: ReactKeyboardEvent<HTMLDivElement>,
  ): void => {
    if (!open) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        openMenu(selectedIndex);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        openMenu(selectedIndex);
      }
      return;
    }

    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        setActiveIndex((prev) => (prev + 1) % menuItems.length);
        break;
      case "ArrowUp":
        event.preventDefault();
        setActiveIndex((prev) => (prev - 1 + menuItems.length) % menuItems.length);
        break;
      case "Home":
        event.preventDefault();
        setActiveIndex(0);
        break;
      case "End":
        event.preventDefault();
        setActiveIndex(menuItems.length - 1);
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        commitOption(menuItems[activeIndex]?.value);
        break;
      case "Escape":
        event.preventDefault();
        event.stopPropagation();
        closeMenu(true);
        break;
      default:
        break;
    }
  };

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
    document.addEventListener("mousedown", handleOutside);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
    };
  }, [open]);

  const activeOptionId =
    open && activeIndex >= 0 && menuItems[activeIndex]
      ? `${baseId}-opt-${activeIndex}`
      : undefined;

  return (
    <div
      ref={containerRef}
      className="relative"
      onKeyDown={handleKeyDown}
      onBlur={(event) => {
        if (
          open &&
          !containerRef.current?.contains(event.relatedTarget as Node | null)
        ) {
          setOpen(false);
        }
      }}
    >
      <div
        className={cn(
          "inline-flex h-11 w-full items-center justify-between rounded-input border text-small transition-colors",
          isHighlighted || open
            ? "border-brand-500 bg-brand-50 text-brand-text ring-2 ring-brand-100"
            : "border-line-strong bg-surface text-ink-2 hover:border-brand-400 hover:bg-brand-50",
        )}
      >
        <button
          ref={triggerRef}
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listboxId : undefined}
          aria-activedescendant={activeOptionId}
          onClick={() => (open ? closeMenu(false) : openMenu())}
          className={cn(
            "inline-flex h-full min-w-0 flex-1 items-center justify-between gap-2 rounded-l-input pl-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
            isHighlighted && allowClear ? "pr-1" : "rounded-r-input pr-3",
          )}
        >
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <span className="shrink-0 text-ink-2" aria-hidden="true">
              {icon}
            </span>
            {/* Ẩn tiền tố khi đã có giá trị lọc để tránh cắt chữ ở màn hình desktop phổ thông */}
            <span
              className={cn(
                "shrink-0 text-ink-2",
                selectedOption && allowClear && "sr-only",
              )}
            >
              {label}:
            </span>
            {selectedOption ? (
              <span className="inline-flex min-w-0 items-center gap-1.5 whitespace-nowrap font-semibold text-brand-text">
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
              <span className="whitespace-nowrap font-medium text-ink">
                Tất cả
              </span>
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
              closeMenu(true);
            }}
            aria-label={`Bỏ lọc ${label}`}
            className="mr-0 flex h-11 w-11 shrink-0 items-center justify-center rounded-xs text-brand-text transition-colors hover:bg-brand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus desktop:mr-1.5 desktop:h-7 desktop:w-7"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {open && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label={`Chọn ${label}`}
          className={cn(
            "absolute top-[calc(100%+6px)] z-30 min-w-[220px] rounded-card border border-line bg-surface p-1.5 shadow-lg",
            align === "right" ? "right-0" : "left-0",
          )}
        >
          {menuItems.map((item, idx) => {
            const selected = item.value === value;
            const isActive = idx === activeIndex;
            return (
              <li key={item.value ?? "__all__"} role="none">
                <button
                  id={`${baseId}-opt-${idx}`}
                  type="button"
                  role="option"
                  tabIndex={-1}
                  aria-selected={selected}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => commitOption(item.value)}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-button px-3 py-2 text-left text-small transition-colors",
                    selected
                      ? "bg-brand-100 font-semibold text-brand-text"
                      : isActive
                        ? "bg-brand-50 text-brand-text"
                        : "text-ink hover:bg-brand-50 hover:text-brand-text",
                    isActive && "ring-2 ring-inset ring-focus",
                  )}
                >
                  <span className="inline-flex items-center gap-2">
                    {item.dotClass && (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "h-2 w-2 shrink-0 rounded-pill",
                          item.dotClass,
                        )}
                      />
                    )}
                    <span>{item.label}</span>
                  </span>
                  {selected && (
                    <Check
                      className="h-4 w-4 shrink-0 text-brand-text"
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
  status: JobStatus | undefined;
  employmentType: EmploymentType | undefined;
  workMode: WorkMode | undefined;
  sortBy: EmployerJobSortBy;
  sortOrder: SortOrder;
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
  status,
  employmentType,
  workMode,
  sortBy,
  sortOrder,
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
      className="rounded-card border border-line bg-surface shadow-sm"
    >
      {/* Hàng 1: Tìm kiếm + Loại hình + Hình thức + Sắp xếp (phẳng, linh hoạt độ rộng) */}
      <div className="flex flex-col gap-2.5 p-3.5 md:flex-row md:flex-wrap md:items-center md:px-4">
        <div className="relative w-full md:min-w-[240px] md:flex-1">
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
            className="h-11 w-full rounded-input border border-line-strong bg-surface pl-10 pr-12 text-body text-ink placeholder:text-ink-3 transition-colors hover:border-brand-400 focus:border-brand-600 focus:outline-none focus:ring-4 focus:ring-brand-100 desktop:pr-10 [&::-webkit-search-cancel-button]:appearance-none"
          />
          {searchInput && (
            <button
              type="button"
              onClick={onClearSearch}
              aria-label="Xóa từ khóa tìm kiếm"
              className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xs text-ink-3 transition-colors hover:bg-brand-50 hover:text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus desktop:right-2 desktop:h-7 desktop:w-7"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 md:flex md:flex-wrap md:items-center">
          <div className="md:min-w-[168px]">
            <FilterSelectDropdown
              label="Loại hình"
              icon={<Briefcase className="h-3.5 w-3.5" aria-hidden="true" />}
              value={employmentType}
              options={EMPLOYMENT_TYPE_OPTIONS}
              onChange={onEmploymentTypeChange}
            />
          </div>

          <div className="md:min-w-[172px]">
            <FilterSelectDropdown
              label="Hình thức"
              icon={<Laptop className="h-3.5 w-3.5" aria-hidden="true" />}
              value={workMode}
              options={WORK_MODE_OPTIONS}
              onChange={onWorkModeChange}
            />
          </div>

          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1 md:min-w-[192px]">
              <FilterSelectDropdown
                label="Sắp xếp"
                icon={
                  <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                }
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
              className="h-11 shrink-0 gap-1.5 rounded-input border-line-strong bg-surface px-3 text-small font-semibold text-ink-2 shadow-sm hover:border-brand-400 hover:bg-brand-50 hover:text-brand-text"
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
              {sortOrder === "asc" ? (
                <ArrowUp className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <ArrowDown className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span className="hidden whitespace-nowrap md:inline">
                {sortOrder === "asc" ? "Tăng dần" : "Giảm dần"}
              </span>
            </Button>
          </div>
        </div>
      </div>

      {/* Hàng 2: Chip lọc nhanh theo trạng thái + nút Đặt lại gọn (không nhảy chiều cao) */}
      <div className="flex flex-wrap items-center gap-2 rounded-b-card border-t border-line bg-canvas px-3.5 py-2.5 md:px-4">
        <span className="mr-0.5 text-caption font-semibold text-ink-2">
          Trạng thái:
        </span>

        <button
          type="button"
          aria-pressed={status === undefined}
          onClick={() => onStatusChange(undefined)}
          className={cn(
            "inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-pill border px-3 py-1 text-caption font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus desktop:min-h-[36px]",
            status === undefined
              ? "border-brand-600 bg-brand-600 text-white shadow-sm"
              : "border-line-strong bg-surface text-ink-2 hover:border-brand-400 hover:bg-brand-50 hover:text-brand-text",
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
              onClick={() => onStatusChange(active ? undefined : item.value)}
              className={cn(
                "inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-pill border px-3 py-1 text-caption font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus desktop:min-h-[36px]",
                active
                  ? "border-brand-600 bg-brand-600 text-white shadow-sm"
                  : "border-line-strong bg-surface text-ink-2 hover:border-brand-400 hover:bg-brand-50 hover:text-brand-text",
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

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onResetAllFilters}
            className="ml-auto inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-button px-2.5 py-1 text-caption font-semibold text-danger-ink transition-colors hover:bg-danger-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus desktop:min-h-[36px]"
          >
            <FilterX className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Đặt lại bộ lọc</span>
          </button>
        )}
      </div>
    </section>
  );
}
