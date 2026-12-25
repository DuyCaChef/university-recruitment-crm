import type { ReactElement } from "react";
import {
  AlertCircle,
  Briefcase,
  Building2,
  Check,
  Clock,
  FileSignature,
  GraduationCap,
  Home,
  Laptop,
  Shuffle,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/shared/lib/cn";
import type { EmploymentType, WorkMode } from "../types";

interface EmploymentChoiceMeta {
  value: EmploymentType;
  label: string;
  hint: string;
  icon: LucideIcon;
  iconToneClass: string;
}

const EMPLOYMENT_CHOICES: readonly EmploymentChoiceMeta[] = [
  {
    value: "INTERNSHIP",
    label: "Thực tập",
    hint: "Phù hợp sinh viên năm 3, năm 4 AGU",
    icon: GraduationCap,
    iconToneClass: "bg-sand-100 text-sand-ink",
  },
  {
    value: "FULL_TIME",
    label: "Toàn thời gian",
    hint: "Nhân sự chính thức hoặc mới tốt nghiệp",
    icon: Briefcase,
    iconToneClass: "bg-brand-100 text-brand-700",
  },
  {
    value: "PART_TIME",
    label: "Bán thời gian",
    hint: "Linh hoạt theo lịch học tại trường",
    icon: Clock,
    iconToneClass: "bg-mist-100 text-mist-ink",
  },
  {
    value: "CONTRACT",
    label: "Hợp đồng / Dự án",
    hint: "Cộng tác viên hoặc hợp đồng thời hạn",
    icon: FileSignature,
    iconToneClass: "bg-mauve-100 text-mauve-ink",
  },
];

export interface EmploymentTypeSelectorProps {
  id: string;
  value: "" | EmploymentType;
  onChange: (next: EmploymentType) => void;
  onBlur?: () => void;
  disabled?: boolean;
  error?: string;
}

/**
 * Bộ chọn Loại hình tuyển dụng dạng lưới 2x2 rộng rãi, không cắt chữ và truy cập được bằng bàn phím.
 */
export function EmploymentTypeSelector({
  id,
  value,
  onChange,
  onBlur,
  disabled = false,
  error,
}: EmploymentTypeSelectorProps): ReactElement {
  const errorId = error ? `${id}-error` : undefined;

  return (
    <fieldset
      className="flex flex-col gap-2"
      disabled={disabled}
      aria-invalid={Boolean(error)}
      aria-describedby={errorId}
    >
      <legend className="text-small font-medium text-ink">
        Loại hình tuyển dụng <span className="text-danger-ink">*</span>
      </legend>

      <div
        role="radiogroup"
        aria-label="Chọn loại hình tuyển dụng"
        className="grid grid-cols-1 gap-2.5 md:grid-cols-2"
      >
        {EMPLOYMENT_CHOICES.map((option) => {
          const Icon = option.icon;
          const selected = value === option.value;
          const optionId = `${id}-${option.value.toLowerCase()}`;

          return (
            <label
              key={option.value}
              htmlFor={optionId}
              className={cn(
                "relative flex min-h-[72px] cursor-pointer items-center gap-3 rounded-card border-2 px-4 py-3 transition-colors duration-150 focus-within:ring-4 focus-within:ring-brand-100",
                disabled && "cursor-not-allowed opacity-60",
                selected
                  ? "border-brand-600 bg-brand-50 text-brand-800 shadow-sm"
                  : error
                    ? "border-line-strong bg-surface text-ink hover:border-brand-400"
                    : "border-line bg-surface text-ink hover:border-brand-400 hover:bg-brand-50",
              )}
            >
              <input
                id={optionId}
                type="radio"
                name={id}
                value={option.value}
                checked={selected}
                disabled={disabled}
                onChange={() => onChange(option.value)}
                onBlur={onBlur}
                className="sr-only"
              />
              <span
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-input transition-colors",
                  selected ? "bg-brand-600 text-white" : option.iconToneClass,
                )}
              >
                <Icon className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-small font-semibold text-ink">
                  {option.label}
                </span>
                <span className="mt-0.5 block text-caption text-ink-2">
                  {option.hint}
                </span>
              </span>
              {selected && (
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-pill bg-brand-600 text-white">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              )}
            </label>
          );
        })}
      </div>

      {error && (
        <p
          id={errorId}
          role="alert"
          className="flex items-start gap-1.5 text-small text-danger-ink"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0"
            aria-hidden="true"
          />
          <span>{error}</span>
        </p>
      )}
    </fieldset>
  );
}

interface WorkModeChoiceMeta {
  value: "" | WorkMode;
  label: string;
  icon: LucideIcon;
}

const WORK_MODE_CHOICES: readonly WorkModeChoiceMeta[] = [
  { value: "", label: "Không chỉ định", icon: Laptop },
  { value: "ONSITE", label: "Tại văn phòng", icon: Building2 },
  { value: "HYBRID", label: "Linh hoạt (Hybrid)", icon: Shuffle },
  { value: "REMOTE", label: "Từ xa (Remote)", icon: Home },
];

export interface WorkModeSelectorProps {
  id: string;
  value: "" | WorkMode;
  onChange: (next: "" | WorkMode) => void;
  disabled?: boolean;
  error?: string;
}

/**
 * Bộ chọn Hình thức làm việc (tùy chọn — không đặt giá trị mặc định ONSITE theo schema Module 06).
 */
export function WorkModeSelector({
  id,
  value,
  onChange,
  disabled = false,
  error,
}: WorkModeSelectorProps): ReactElement {
  return (
    <div className="flex flex-col gap-2">
      <span id={`${id}-label`} className="text-small font-medium text-ink">
        Hình thức làm việc{" "}
        <span className="text-caption font-normal text-ink-3">(tùy chọn)</span>
      </span>

      <div
        role="radiogroup"
        aria-labelledby={`${id}-label`}
        className="flex flex-wrap gap-2"
      >
        {WORK_MODE_CHOICES.map((option) => {
          const Icon = option.icon;
          const selected = value === option.value;

          return (
            <button
              key={option.value || "none"}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={disabled}
              onClick={() => onChange(option.value)}
              className={cn(
                "inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-pill border px-3.5 text-small font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-60",
                selected
                  ? "border-brand-600 bg-brand-600 text-white shadow-sm"
                  : "border-line-strong bg-surface text-ink-2 hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700",
              )}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>

      <p className="text-caption text-ink-3">
        Để trống nếu doanh nghiệp chưa cố định hình thức làm việc.
      </p>

      {error && (
        <p
          role="alert"
          className="flex items-start gap-1.5 text-small text-danger-ink"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0"
            aria-hidden="true"
          />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
