import { useEffect, useId, useRef, useState, type ReactElement } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  GraduationCap,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { Button, Input } from "@/components/ui";
import { cn } from "@/shared/lib/cn";
import type { CareerProfileFilterDraft } from "../types";

interface FilterOption<T extends string = string> {
  value: T;
  label: string;
}

interface FilterSelectDropdownProps<T extends string> {
  label: string;
  value: T;
  options: readonly FilterOption<T>[];
  onChange: (value: T) => void;
}

function FilterSelectDropdown<T extends string>({
  label,
  value,
  options,
  onChange,
}: FilterSelectDropdownProps<T>): ReactElement {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();
  const selectedOption = options.find((option) => option.value === value);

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
    <div ref={containerRef} className="relative">
      <span className="mb-1.5 block text-small font-semibold text-ink">
        {label}
      </span>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={`${label}: ${selectedOption?.label ?? value}`}
        onClick={() => setOpen((previous) => !previous)}
        className={cn(
          "inline-flex h-11 w-full items-center justify-between gap-2 rounded-input border bg-surface px-3 text-left text-small transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
          open
            ? "border-brand-500 bg-brand-50 text-brand-800 ring-2 ring-brand-100"
            : "border-line-strong text-ink hover:border-brand-400",
        )}
      >
        <span className="truncate">
          {selectedOption?.label ??
            (label === "Số kết quả" ? `${value} hồ sơ / trang` : value)}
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
  activeFilterCount: number;
  validationError?: string;
  onDraftChange: <K extends keyof CareerProfileFilterDraft>(
    key: K,
    value: CareerProfileFilterDraft[K],
  ) => void;
  onSubmit: () => void;
  onReset: () => void;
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
  { value: "10", label: "10 hồ sơ / trang" },
  { value: "20", label: "20 hồ sơ / trang" },
  { value: "50", label: "50 hồ sơ / trang" },
];

export function CareerProfileFilterBar({
  draft,
  isFetching,
  activeFilterCount,
  validationError,
  onDraftChange,
  onSubmit,
  onReset,
}: CareerProfileFilterBarProps): ReactElement {
  return (
    <section
      aria-label="Tìm kiếm và lọc hồ sơ ứng viên"
      className="rounded-panel border border-line bg-surface shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-subtle/60 px-4 py-3 md:px-5">
        <div className="flex items-center gap-2">
          <SlidersHorizontal
            className="h-4 w-4 text-brand-600"
            aria-hidden="true"
          />
          <h2 className="text-h3 text-ink">Tìm kiếm theo tiêu chí</h2>
        </div>
        <span className="text-caption text-ink-2">
          {activeFilterCount > 0
            ? `${activeFilterCount} tiêu chí đang áp dụng`
            : "Lọc hồ sơ công khai"}
        </span>
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
        className="space-y-4 p-4 md:p-5"
      >
        <div className="grid gap-3 md:grid-cols-2 desktop:grid-cols-4">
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
            label="Khoa"
            placeholder="Nhập tên khoa"
            value={draft.faculty}
            maxLength={150}
            onChange={(event) => onDraftChange("faculty", event.target.value)}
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
          <Input
            label="Kỹ năng"
            placeholder="React, SQL, Tiếng Anh"
            helperText="Phân tách nhiều kỹ năng bằng dấu phẩy; khớp theo OR."
            value={draft.skills}
            maxLength={500}
            onChange={(event) => onDraftChange("skills", event.target.value)}
          />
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
        </div>

        {validationError && (
          <p className="text-small text-danger-ink" role="alert">
            {validationError}
          </p>
        )}

        <div className="grid gap-3 border-t border-line pt-4 md:grid-cols-2 desktop:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto] desktop:items-end">
          <FilterSelectDropdown
            label="Sắp xếp theo"
            value={draft.sortBy}
            options={SORT_OPTIONS}
            onChange={(value) => onDraftChange("sortBy", value)}
          />
          <FilterSelectDropdown
            label="Số kết quả"
            value={String(draft.limit)}
            options={LIMIT_OPTIONS}
            onChange={(value) => onDraftChange("limit", Number(value))}
          />
          <Button
            type="button"
            variant="outline"
            size="md"
            className="w-full desktop:w-auto"
            onClick={onReset}
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Đặt lại</span>
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="md"
            className="w-full desktop:min-w-36 desktop:w-auto"
            isLoading={isFetching}
          >
            {!isFetching && (
              <Search className="h-4 w-4" aria-hidden="true" />
            )}
            <span>Tìm ứng viên</span>
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
          <span className="text-caption font-semibold text-ink-2">
            Thứ tự:
          </span>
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
          <span className="ml-auto inline-flex items-center gap-1.5 text-caption text-ink-2">
            <GraduationCap
              className="h-4 w-4 text-brand-600"
              aria-hidden="true"
            />
            Điểm GPA không thuộc dữ liệu hồ sơ công khai.
          </span>
          <span className="sr-only" aria-live="polite">
            {isFetching ? "Đang tìm hồ sơ ứng viên" : ""}
          </span>
        </div>
      </form>
    </section>
  );
}
