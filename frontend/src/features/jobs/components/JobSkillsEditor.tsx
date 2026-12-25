import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
} from "react";
import {
  useFieldArray,
  type Control,
  type FieldErrors,
} from "react-hook-form";
import {
  AlertCircle,
  Check,
  ChevronDown,
  Plus,
  Tags,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/shared/lib/cn";
import {
  JOB_SKILL_DOMAIN_GROUPS,
  JOB_SKILL_LEVEL_OPTIONS,
  MAX_JOB_SKILL_NAME_LENGTH,
  MAX_JOB_SKILLS,
  type EmployerJobFormValues,
  type JobSkillDomainGroup,
} from "../schemas/jobForm.schema";

interface LevelDropdownProps {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  ariaLabel: string;
  compact?: boolean;
}

/**
 * Dropdown chọn mức độ yêu cầu kỹ năng tùy biến (không dùng <select> gốc).
 */
function LevelDropdown({
  value,
  onChange,
  disabled = false,
  ariaLabel,
  compact = false,
}: LevelDropdownProps): ReactElement {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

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
    const handleKey = (event: globalThis.KeyboardEvent): void => {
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
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          "inline-flex items-center justify-between gap-1.5 border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-60",
          compact
            ? "rounded-pill border-brand-200 bg-surface px-2 py-0.5 text-caption font-medium text-brand-700 hover:border-brand-400"
            : "h-11 w-full rounded-input border-2 border-line-strong bg-surface px-3 text-small text-ink hover:border-brand-400",
        )}
      >
        <span className={cn("truncate", !value && "text-ink-3")}>
          {value || (compact ? "Thêm mức độ" : "Không chỉ định")}
        </span>
        <ChevronDown
          className={cn(
            "shrink-0 text-ink-3 transition-transform duration-150",
            compact ? "h-3 w-3" : "h-4 w-4",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={ariaLabel}
          className={cn(
            "absolute z-30 min-w-[180px] rounded-card border border-line bg-surface p-1.5 shadow-lg",
            compact
              ? "left-0 top-[calc(100%+4px)]"
              : "left-0 top-[calc(100%+6px)] w-full",
          )}
        >
          <li>
            <button
              type="button"
              role="option"
              aria-selected={value === ""}
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
              className={cn(
                "flex w-full items-center justify-between gap-2 rounded-button px-2.5 py-2 text-left text-small transition-colors",
                value === ""
                  ? "bg-brand-100 font-semibold text-brand-800"
                  : "text-ink hover:bg-brand-200 hover:text-brand-800",
              )}
            >
              <span>Không chỉ định</span>
              {value === "" && (
                <Check
                  className="h-3.5 w-3.5 shrink-0 text-brand-600"
                  aria-hidden="true"
                />
              )}
            </button>
          </li>

          {JOB_SKILL_LEVEL_OPTIONS.map((level) => {
            const selected = value === level;
            return (
              <li key={level}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(level);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-button px-2.5 py-2 text-left text-small transition-colors",
                    selected
                      ? "bg-brand-100 font-semibold text-brand-800"
                      : "text-ink hover:bg-brand-200 hover:text-brand-800",
                  )}
                >
                  <span>{level}</span>
                  {selected && (
                    <Check
                      className="h-3.5 w-3.5 shrink-0 text-brand-600"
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

export interface JobSkillsEditorProps {
  control: Control<EmployerJobFormValues>;
  errors: FieldErrors<EmployerJobFormValues>;
  disabled?: boolean;
}

/**
 * Trình quản lý danh sách kỹ năng yêu cầu của tin tuyển dụng (tối đa 30 kỹ năng,
 * kiểm tra trùng không phân biệt hoa/thường khớp uq_job_skills_name ở Backend),
 * kèm bộ gợi ý đa ngành theo các khối đào tạo tại AGU.
 */
export function JobSkillsEditor({
  control,
  errors,
  disabled = false,
}: JobSkillsEditorProps): ReactElement {
  const { fields, append, remove, update } = useFieldArray({
    control,
    name: "skills",
  });

  const [draftName, setDraftName] = useState("");
  const [draftLevel, setDraftLevel] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const [activeDomain, setActiveDomain] =
    useState<JobSkillDomainGroup["key"]>("tech");
  const nameInputRef = useRef<HTMLInputElement>(null);

  const isAtLimit = fields.length >= MAX_JOB_SKILLS;
  const currentGroup =
    JOB_SKILL_DOMAIN_GROUPS.find((g) => g.key === activeDomain) ??
    JOB_SKILL_DOMAIN_GROUPS[0];

  const hasDuplicateSkill = (candidate: string): boolean => {
    const normalized = candidate.trim().toLowerCase();
    return fields.some(
      (item) => item.skillName.trim().toLowerCase() === normalized,
    );
  };

  const handleAddSkill = (rawName = draftName, rawLevel = draftLevel): void => {
    const trimmedName = rawName.trim();
    if (!trimmedName) {
      setLocalError("Vui lòng nhập tên kỹ năng trước khi thêm.");
      nameInputRef.current?.focus();
      return;
    }

    if (trimmedName.length > MAX_JOB_SKILL_NAME_LENGTH) {
      setLocalError(
        `Tên kỹ năng không được vượt quá ${MAX_JOB_SKILL_NAME_LENGTH} ký tự.`,
      );
      return;
    }

    if (isAtLimit) {
      setLocalError(
        `Chỉ được khai báo tối đa ${MAX_JOB_SKILLS} kỹ năng cho một tin tuyển dụng.`,
      );
      return;
    }

    if (hasDuplicateSkill(trimmedName)) {
      setLocalError(
        `Kỹ năng "${trimmedName}" đã có trong danh sách (không phân biệt chữ hoa/thường).`,
      );
      return;
    }

    append({
      skillName: trimmedName,
      requiredLevel: rawLevel.trim(),
    });
    setDraftName("");
    setDraftLevel("");
    setLocalError(null);
    nameInputRef.current?.focus();
  };

  const handleToggleSuggestion = (skillName: string): void => {
    const existingIndex = fields.findIndex(
      (item) =>
        item.skillName.trim().toLowerCase() === skillName.toLowerCase(),
    );
    if (existingIndex >= 0) {
      remove(existingIndex);
      setLocalError(null);
      return;
    }
    handleAddSkill(skillName, "");
  };

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === "Enter") {
      event.preventDefault();
      handleAddSkill();
    }
  };

  const rootSkillsError =
    typeof errors.skills?.message === "string"
      ? errors.skills.message
      : typeof errors.skills?.root?.message === "string"
        ? errors.skills.root.message
        : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-small text-ink-2">
          Khai báo tối đa{" "}
          <strong className="font-semibold text-ink">{MAX_JOB_SKILLS}</strong>{" "}
          kỹ năng (không trùng hoa/thường) kèm mức độ mong muốn nếu có.
        </p>
        <span
          className={cn(
            "rounded-pill border px-2.5 py-0.5 text-caption font-semibold tabular-nums",
            isAtLimit
              ? "border-warning-border bg-warning-bg text-warning-ink"
              : "border-line bg-subtle text-ink-2",
          )}
        >
          {fields.length} / {MAX_JOB_SKILLS} kỹ năng
        </span>
      </div>

      {/* Hàng thêm nhanh kỹ năng */}
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12 md:items-end">
        <div className="flex flex-col gap-1.5 md:col-span-6">
          <label
            htmlFor="job-skill-name-input"
            className="text-small font-medium text-ink"
          >
            Tên kỹ năng
          </label>
          <input
            ref={nameInputRef}
            id="job-skill-name-input"
            type="text"
            value={draftName}
            maxLength={MAX_JOB_SKILL_NAME_LENGTH}
            disabled={disabled || isAtLimit}
            onChange={(event) => {
              setDraftName(event.target.value);
              if (localError) setLocalError(null);
            }}
            onKeyDown={handleInputKeyDown}
            placeholder="VD: TypeScript, Kế toán, VietGAP, Tiếng Anh..."
            aria-invalid={Boolean(localError)}
            aria-describedby={localError ? "job-skill-local-error" : undefined}
            className="h-11 w-full rounded-input border-2 border-line-strong bg-surface px-3.5 text-body text-ink placeholder:text-ink-3 transition-colors hover:border-brand-400 focus:border-brand-600 focus:outline-none focus:ring-4 focus:ring-brand-100 disabled:cursor-not-allowed disabled:bg-subtle disabled:text-ink-3"
          />
        </div>

        <div className="flex flex-col gap-1.5 md:col-span-3">
          <span className="text-small font-medium text-ink">
            Mức độ{" "}
            <span className="text-caption font-normal text-ink-3">
              (tùy chọn)
            </span>
          </span>
          <LevelDropdown
            value={draftLevel}
            onChange={setDraftLevel}
            disabled={disabled || isAtLimit}
            ariaLabel="Chọn mức độ yêu cầu cho kỹ năng mới"
          />
        </div>

        <div className="md:col-span-3">
          <Button
            type="button"
            variant="outline"
            size="md"
            fullWidth
            disabled={disabled || isAtLimit}
            onClick={() => handleAddSkill()}
            className="bg-surface"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Thêm kỹ năng</span>
          </Button>
        </div>
      </div>

      {localError && (
        <p
          id="job-skill-local-error"
          role="alert"
          className="flex items-start gap-1.5 text-small text-danger-ink"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0"
            aria-hidden="true"
          />
          <span>{localError}</span>
        </p>
      )}

      {rootSkillsError && (
        <p
          role="alert"
          className="flex items-start gap-1.5 text-small text-danger-ink"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0"
            aria-hidden="true"
          />
          <span>{rootSkillsError}</span>
        </p>
      )}

      {/* Khối gợi ý nhanh đa ngành AGU */}
      <div className="space-y-2.5 rounded-card border border-line bg-mauve-100/40 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-caption font-semibold text-mauve-ink">
            <Tags
              className="h-3.5 w-3.5 shrink-0"
              aria-hidden="true"
            />
            <span>Gợi ý kỹ năng theo khối ngành AGU</span>
          </span>

          <div
            role="tablist"
            aria-label="Chọn khối ngành gợi ý kỹ năng"
            className="flex flex-wrap gap-1"
          >
            {JOB_SKILL_DOMAIN_GROUPS.map((group) => {
              const isTabActive = group.key === activeDomain;
              return (
                <button
                  key={group.key}
                  type="button"
                  role="tab"
                  aria-selected={isTabActive}
                  disabled={disabled}
                  onClick={() => setActiveDomain(group.key)}
                  className={cn(
                    "min-h-[28px] whitespace-nowrap rounded-pill px-2.5 py-0.5 text-caption font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-50",
                    isTabActive
                      ? "bg-brand-600 text-white shadow-sm"
                      : "bg-surface text-ink-2 hover:bg-brand-50 hover:text-brand-700",
                  )}
                >
                  {group.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {currentGroup.skills.map((suggestion) => {
            const isSelected = fields.some(
              (item) =>
                item.skillName.trim().toLowerCase() ===
                suggestion.toLowerCase(),
            );
            return (
              <button
                key={suggestion}
                type="button"
                disabled={disabled || (!isSelected && isAtLimit)}
                aria-pressed={isSelected}
                onClick={() => handleToggleSuggestion(suggestion)}
                className={cn(
                  "inline-flex min-h-[30px] items-center gap-1 whitespace-nowrap rounded-pill border px-2.5 py-0.5 text-caption font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-50",
                  isSelected
                    ? "border-brand-500 bg-brand-100 text-brand-800"
                    : "border-line bg-surface text-ink-2 hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700",
                )}
              >
                <span>
                  {isSelected ? `✓ ${suggestion}` : `+ ${suggestion}`}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Danh sách kỹ năng đã thêm */}
      {fields.length === 0 ? (
        <div className="rounded-card border border-dashed border-line-strong bg-canvas px-4 py-5 text-center text-small text-ink-2">
          Chưa có kỹ năng nào được thêm. Chọn nhanh theo khối ngành ở trên hoặc
          nhập kỹ năng đặc thù của doanh nghiệp.
        </div>
      ) : (
        <ul
          aria-label="Danh sách kỹ năng yêu cầu đã thêm"
          className="flex flex-wrap gap-2"
        >
          {fields.map((field, index) => {
            const itemError = errors.skills?.[index]?.skillName?.message;
            return (
              <li
                key={field.id}
                className={cn(
                  "flex max-w-full flex-wrap items-center gap-2 rounded-card border bg-brand-50 px-3 py-2 text-small",
                  itemError ? "border-danger-border" : "border-brand-200",
                )}
              >
                <span className="min-w-0 max-w-[200px] truncate font-semibold text-ink">
                  {field.skillName}
                </span>

                <LevelDropdown
                  compact
                  value={field.requiredLevel}
                  disabled={disabled}
                  ariaLabel={`Chỉnh mức độ kỹ năng ${field.skillName}`}
                  onChange={(nextLevel) =>
                    update(index, {
                      skillName: field.skillName,
                      requiredLevel: nextLevel,
                    })
                  }
                />

                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => remove(index)}
                  aria-label={`Xóa kỹ năng ${field.skillName}`}
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-pill text-ink-3 transition-colors hover:bg-danger-bg hover:text-danger-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>

                {itemError && (
                  <p role="alert" className="w-full text-caption text-danger-ink">
                    {itemError}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
