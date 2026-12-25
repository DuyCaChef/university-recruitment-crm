import { useEffect, useRef, useState, type ReactElement } from "react";
import {
  Controller,
  useWatch,
  type FieldErrors,
  type UseFormReturn,
} from "react-hook-form";
import {
  AlertCircle,
  Award,
  BadgeCheck,
  Banknote,
  Briefcase,
  CalendarClock,
  Check,
  CheckCircle2,
  Circle,
  FileText,
  GraduationCap,
  Info,
  Laptop,
  Lock,
  MapPin,
  Save,
  ShieldAlert,
  Wand2,
  X,
} from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import type { MyCompanyProfile } from "@/features/companies/types";
import { getCompanyInitials } from "@/features/companies/utils/verificationDisplay";
import { cn } from "@/shared/lib/cn";
import { formatCurrency } from "@/shared/lib/formatCurrency";
import {
  EMPLOYMENT_TYPE_LABELS,
  formatDateOnlyVi,
  formatJobSalaryRange,
  getTodayVnDateString,
  WORK_MODE_LABELS,
} from "../constants/jobDisplay";
import {
  addDaysToDateOnly,
  AGU_STANDARD_DESCRIPTION_TEMPLATE,
  JOB_DEADLINE_PRESET_DAYS,
  JOB_LOCATION_PRESETS,
  JOB_SALARY_PRESETS,
  MAX_JOB_LOCATION_LENGTH,
  MAX_JOB_TITLE_LENGTH,
  parseSalaryInput,
  type EmployerJobFormValues,
} from "../schemas/jobForm.schema";
import type { JobStatus } from "../types";
import {
  EmploymentTypeSelector,
  WorkModeSelector,
} from "./JobChoiceFields";
import { JobSkillsEditor } from "./JobSkillsEditor";
import { JobStatusHeroBadge } from "./JobStatusIndicator";

interface ErrorSummaryEntry {
  key: string;
  targetId: string;
  label: string;
  message: string;
}

const FIELD_SUMMARY_META: Record<
  string,
  { targetId: string; label: string }
> = {
  title: { targetId: "job-title", label: "Tiêu đề tin tuyển dụng" },
  employmentType: {
    targetId: "job-employment-type-internship",
    label: "Loại hình tuyển dụng",
  },
  description: { targetId: "job-description", label: "Mô tả công việc" },
  location: { targetId: "job-location", label: "Địa điểm làm việc" },
  workMode: { targetId: "job-work-mode-label", label: "Hình thức làm việc" },
  salaryMin: { targetId: "job-salary-min", label: "Mức lương tối thiểu" },
  salaryMax: { targetId: "job-salary-max", label: "Mức lương tối đa" },
  deadline: { targetId: "job-deadline", label: "Hạn nộp hồ sơ" },
  skills: { targetId: "job-skill-name-input", label: "Kỹ năng yêu cầu" },
};

function collectErrorEntries(
  errors: FieldErrors<EmployerJobFormValues>,
): ErrorSummaryEntry[] {
  const entries: ErrorSummaryEntry[] = [];

  (
    [
      "title",
      "employmentType",
      "description",
      "location",
      "workMode",
      "salaryMin",
      "salaryMax",
      "deadline",
    ] as const
  ).forEach((field) => {
    const err = errors[field];
    if (err && typeof err.message === "string") {
      const meta = FIELD_SUMMARY_META[field];
      entries.push({
        key: field,
        targetId: meta.targetId,
        label: meta.label,
        message: err.message,
      });
    }
  });

  if (errors.skills) {
    const rootMsg =
      typeof errors.skills.message === "string"
        ? errors.skills.message
        : typeof errors.skills.root?.message === "string"
          ? errors.skills.root.message
          : null;
    if (rootMsg) {
      entries.push({
        key: "skills-root",
        targetId: "job-skill-name-input",
        label: "Kỹ năng yêu cầu",
        message: rootMsg,
      });
    } else if (Array.isArray(errors.skills)) {
      errors.skills.forEach((item, idx) => {
        const msg = item?.skillName?.message ?? item?.requiredLevel?.message;
        if (typeof msg === "string") {
          entries.push({
            key: `skills-${idx}`,
            targetId: "job-skill-name-input",
            label: `Kỹ năng #${idx + 1}`,
            message: msg,
          });
        }
      });
    }
  }

  return entries;
}

const DESCRIPTION_SNIPPETS = [
  { label: "Nhiệm vụ chính", text: "Nhiệm vụ chính:\n- \n- " },
  { label: "Yêu cầu ứng viên", text: "Yêu cầu ứng viên:\n- \n- " },
  { label: "Quyền lợi", text: "Quyền lợi:\n- \n- " },
] as const;

function scrollAndFocusElement(elementId: string): void {
  const target = document.getElementById(elementId);
  if (!target) return;
  target.scrollIntoView({ behavior: "smooth", block: "center" });
  target.focus({ preventScroll: true });
}

export interface EmployerJobFormProps {
  form: UseFormReturn<EmployerJobFormValues>;
  company?: MyCompanyProfile;
  formId?: string;
  submitLabel?: string;
  currentStatus?: JobStatus;
  descriptionOnly?: boolean;
  rejectionReason?: string | null;
  modeNotice?: ReactElement | null;
  footerNote?: string;
  isSubmitting: boolean;
  disabled?: boolean;
  lockedNotice?: string | null;
  serverError?: string | null;
  serverErrorAction?: ReactElement | null;
  onSubmit: (values: EmployerJobFormValues) => void;
  onCancel: () => void;
}

/**
 * Biểu mẫu Tạo/Chỉnh sửa tin tuyển dụng theo định vị Academic Recruitment CRM (AGU):
 * - Hỗ trợ đầy đủ tạo mới (DRAFT), sửa toàn bộ (DRAFT / REJECTED) và chỉ sửa mô tả (PUBLISHED).
 * - Presets thông minh cho Mô tả chuẩn AGU, Địa điểm khu vực, Lương VNĐ và Hạn nộp UTC+7.
 * - Cột phải gọn trong 1 màn hình: Live Student Card Preview + Tiến độ hoàn thiện click-to-focus.
 */
export function EmployerJobForm({
  form,
  company,
  formId = "employer-job-create-form",
  submitLabel = "Lưu bản nháp",
  currentStatus = "DRAFT",
  descriptionOnly = false,
  rejectionReason = null,
  modeNotice = null,
  footerNote,
  isSubmitting,
  disabled = false,
  lockedNotice = null,
  serverError = null,
  serverErrorAction = null,
  onSubmit,
  onCancel,
}: EmployerJobFormProps): ReactElement {
  const {
    register,
    control,
    handleSubmit,
    setValue,
    getValues,
    trigger,
    formState: { errors, submitCount, isSubmitted },
  } = form;

  const errorSummaryRef = useRef<HTMLDivElement>(null);
  const [failedSubmitTick, setFailedSubmitTick] = useState(0);

  const watchedTitle = useWatch({ control, name: "title" }) ?? "";
  const watchedDescription = useWatch({ control, name: "description" }) ?? "";
  const watchedLocation = useWatch({ control, name: "location" }) ?? "";
  const watchedEmploymentType =
    useWatch({ control, name: "employmentType" }) ?? "";
  const watchedWorkMode = useWatch({ control, name: "workMode" }) ?? "";
  const watchedSalaryMin = useWatch({ control, name: "salaryMin" }) ?? "";
  const watchedSalaryMax = useWatch({ control, name: "salaryMax" }) ?? "";
  const watchedDeadline = useWatch({ control, name: "deadline" }) ?? "";
  const watchedSkills = useWatch({ control, name: "skills" }) ?? [];

  const todayVn = getTodayVnDateString();
  const minParsed = parseSalaryInput(watchedSalaryMin);
  const maxParsed = parseSalaryInput(watchedSalaryMax);
  const hasSalaryRangeConflict =
    minParsed.valid &&
    maxParsed.valid &&
    minParsed.value !== null &&
    maxParsed.value !== null &&
    maxParsed.value < minParsed.value;

  const errorEntries = collectErrorEntries(errors);
  const showSummary = isSubmitted && errorEntries.length > 0;

  useEffect(() => {
    if (failedSubmitTick > 0 && errorSummaryRef.current) {
      errorSummaryRef.current.focus();
    }
  }, [failedSubmitTick]);

  const handleInvalidSubmit = (): void => {
    setFailedSubmitTick((prev) => prev + 1);
  };

  const handleApplyStandardTemplate = (): void => {
    const current = getValues("description").trim();
    const next = current
      ? `${current}\n\n${AGU_STANDARD_DESCRIPTION_TEMPLATE}`
      : AGU_STANDARD_DESCRIPTION_TEMPLATE;
    setValue("description", next, {
      shouldDirty: true,
      shouldValidate: isSubmitted,
    });
  };

  const handleAppendDescriptionSnippet = (snippetText: string): void => {
    const current = getValues("description");
    const next = current.trim()
      ? `${current.trimEnd()}\n\n${snippetText}`
      : snippetText;
    setValue("description", next, {
      shouldDirty: true,
      shouldValidate: isSubmitted,
    });
  };

  const handleApplySalaryPreset = (min: string, max: string): void => {
    setValue("salaryMin", min, { shouldDirty: true, shouldValidate: true });
    setValue("salaryMax", max, { shouldDirty: true, shouldValidate: true });
  };

  const handleApplyDeadlinePreset = (days: number | null): void => {
    const nextValue = days === null ? "" : addDaysToDateOnly(todayVn, days);
    setValue("deadline", nextValue, {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  const isTitleValid =
    watchedTitle.trim().length > 0 &&
    watchedTitle.trim().length <= MAX_JOB_TITLE_LENGTH;
  const isTypeValid = watchedEmploymentType !== "";
  const isDescriptionValid = watchedDescription.trim().length > 0;
  const isSalaryValid =
    minParsed.valid && maxParsed.valid && !hasSalaryRangeConflict;
  const isDeadlineValid =
    watchedDeadline.trim() === "" ||
    (!errors.deadline && watchedDeadline.trim() >= todayVn);

  const checklist = [
    {
      id: "title",
      targetId: "job-title",
      label: "Tiêu đề vị trí (1–200 ký tự)",
      ok: isTitleValid,
    },
    {
      id: "type",
      targetId: "job-employment-type-internship",
      label: "Loại hình tuyển dụng",
      ok: isTypeValid,
    },
    {
      id: "desc",
      targetId: "job-description",
      label: "Mô tả công việc chi tiết",
      ok: isDescriptionValid,
    },
    {
      id: "salary",
      targetId: "job-salary-min",
      label: "Mức lương hợp lệ / Thỏa thuận",
      ok: isSalaryValid,
    },
    {
      id: "deadline",
      targetId: "job-deadline",
      label:
        watchedDeadline.trim() === ""
          ? "Tuyển liên tục (không giới hạn)"
          : `Hạn nộp ${formatDateOnlyVi(watchedDeadline.trim())}`,
      ok: isDeadlineValid,
    },
  ];

  const completedCount = checklist.filter((item) => item.ok).length;
  const progressPercent = Math.round((completedCount / checklist.length) * 100);

  const sectionAnchors = [
    {
      id: "job-section-basic",
      label: "1. Thông tin vị trí",
      done: isTitleValid && isTypeValid && isDescriptionValid,
      dotClass: "bg-brand-600",
    },
    {
      id: "job-section-location",
      label: "2. Hình thức & Địa điểm",
      done: Boolean(watchedWorkMode || watchedLocation.trim()),
      dotClass: "bg-mist-ink",
    },
    {
      id: "job-section-compensation",
      label: "3. Lương & Hạn nộp",
      done: isSalaryValid && isDeadlineValid,
      dotClass: "bg-clay-600",
    },
    {
      id: "job-section-skills",
      label: `4. Kỹ năng (${watchedSkills.length})`,
      done: watchedSkills.length > 0,
      dotClass: "bg-mauve-ink",
    },
  ];

  const isFieldsetDisabled = disabled || isSubmitting;
  const isOtherFieldsLocked = isFieldsetDisabled || descriptionOnly;

  const previewSalary = isSalaryValid
    ? formatJobSalaryRange(minParsed.value, maxParsed.value)
    : "Chưa hợp lệ";

  const companyName = company?.name?.trim() || "Doanh nghiệp đối tác AGU";
  const isCompanyVerified = company?.verificationStatus === "APPROVED";

  return (
    <form
      id={formId}
      noValidate
      onSubmit={handleSubmit(onSubmit, handleInvalidSubmit)}
      className="grid grid-cols-1 gap-6 desktop:grid-cols-12"
    >
      {/* Cột chính: thanh nhảy mục + 4 nhóm nội dung */}
      <div className="min-w-0 space-y-5 desktop:col-span-8">
        {/* Thanh nhảy nhanh giữa các mục */}
        <nav
          aria-label="Điều hướng nhanh các phần của biểu mẫu"
          className="flex flex-wrap items-center gap-2 rounded-card border border-line bg-surface px-3.5 py-2.5 shadow-sm"
        >
          {sectionAnchors.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => scrollAndFocusElement(sec.id)}
              className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-pill border border-line bg-canvas px-3 text-caption font-semibold text-ink-2 transition-colors hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              {sec.done ? (
                <Check
                  className="h-3.5 w-3.5 shrink-0 text-success-ink"
                  aria-hidden="true"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className={cn("h-2 w-2 shrink-0 rounded-pill", sec.dotClass)}
                />
              )}
              <span>{sec.label}</span>
            </button>
          ))}
        </nav>

        {lockedNotice && (
          <Alert variant="warning" title="Biểu mẫu tạm khóa">
            {lockedNotice}
          </Alert>
        )}

        {modeNotice}

        {rejectionReason && (
          <Alert
            variant="danger"
            title="Lý do từ chối từ Career Center AGU (cần khắc phục trước khi gửi lại)"
          >
            <div className="flex items-start gap-2">
              <ShieldAlert
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <p className="whitespace-pre-line font-medium">
                {rejectionReason}
              </p>
            </div>
          </Alert>
        )}

        {/* Lỗi trả về từ máy chủ (400 / 403 / mạng) */}
        {serverError && (
          <Alert variant="danger" title="Không thể lưu tin tuyển dụng">
            <div className="space-y-2.5">
              <p>{serverError}</p>
              {serverErrorAction && <div>{serverErrorAction}</div>}
            </div>
          </Alert>
        )}

        {/* Focusable Error Summary sau khi submit không hợp lệ */}
        {showSummary && (
          <div
            ref={errorSummaryRef}
            tabIndex={-1}
            role="alert"
            aria-labelledby="job-form-error-summary-title"
            className="rounded-card border border-danger-border bg-danger-bg p-4 text-danger-ink focus:outline-none focus:ring-4 focus:ring-danger-bg"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle
                className="mt-0.5 h-5 w-5 shrink-0"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1 space-y-2">
                <h2
                  id="job-form-error-summary-title"
                  className="text-body font-bold"
                >
                  Vui lòng kiểm tra lại {errorEntries.length} mục chưa hợp lệ
                </h2>
                <ul className="list-disc space-y-1 pl-5 text-small">
                  {errorEntries.map((entry) => (
                    <li key={`${submitCount}-${entry.key}`}>
                      <a
                        href={`#${entry.targetId}`}
                        onClick={(event) => {
                          event.preventDefault();
                          scrollAndFocusElement(entry.targetId);
                        }}
                        className="font-medium underline underline-offset-2 hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                      >
                        <strong>{entry.label}:</strong> {entry.message}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        <fieldset disabled={isFieldsetDisabled} className="min-w-0 space-y-5">
          {/* Nhóm 1: Thông tin vị trí — Điểm nhấn Brand Teal */}
          <section
            id="job-section-basic"
            tabIndex={-1}
            aria-labelledby="job-section-basic-heading"
            className="overflow-hidden rounded-panel border border-line bg-surface shadow-sm focus:outline-none"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-200/70 bg-brand-50/75 px-5 py-4 md:px-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-input bg-brand-600 text-white shadow-sm">
                  <FileText className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <div>
                  <h2 id="job-section-basic-heading" className="text-h3 text-ink">
                    Thông tin vị trí tuyển dụng
                  </h2>
                  <p className="text-caption text-ink-2">
                    Các nội dung cốt lõi giúp sinh viên AGU nhanh chóng nhận
                    diện cơ hội phù hợp.
                  </p>
                </div>
              </div>
              <span className="rounded-pill border border-brand-200 bg-surface px-2.5 py-0.5 text-caption font-semibold text-brand-700">
                01 • Bắt buộc
              </span>
            </div>

            <div className="space-y-4 p-5 md:p-6">

            <div className="space-y-1">
              <Input
                id="job-title"
                label="Tiêu đề tin tuyển dụng *"
                placeholder="VD: Thực tập sinh Backend NestJS / Chuyên viên Kinh doanh"
                maxLength={MAX_JOB_TITLE_LENGTH}
                required
                disabled={isOtherFieldsLocked}
                error={errors.title?.message}
                helperText={
                  descriptionOnly
                    ? "Đã khóa chỉnh sửa khi tin đang công khai (Đang tuyển)."
                    : "Ngắn gọn, nêu rõ vị trí và cấp bậc hoặc lĩnh vực chính."
                }
                {...register("title")}
              />
              <div className="flex justify-end">
                <span className="text-caption tabular-nums text-ink-3">
                  {watchedTitle.length} / {MAX_JOB_TITLE_LENGTH}
                </span>
              </div>
            </div>

            <Controller
              control={control}
              name="employmentType"
              render={({ field }) => (
                <EmploymentTypeSelector
                  id="job-employment-type"
                  value={field.value}
                  disabled={isOtherFieldsLocked}
                  error={errors.employmentType?.message}
                  onChange={(next) => field.onChange(next)}
                  onBlur={field.onBlur}
                />
              )}
            />

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-line bg-canvas px-3 py-2">
                <button
                  type="button"
                  disabled={isFieldsetDisabled}
                  onClick={handleApplyStandardTemplate}
                  className="inline-flex min-h-[30px] items-center gap-1.5 rounded-pill border border-brand-200 bg-brand-50 px-3 text-caption font-semibold text-brand-700 transition-colors hover:border-brand-500 hover:bg-brand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Wand2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Dùng mẫu chuẩn AGU</span>
                </button>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-caption text-ink-3">Chèn mục:</span>
                  {DESCRIPTION_SNIPPETS.map((snippet) => (
                    <button
                      key={snippet.label}
                      type="button"
                      disabled={isFieldsetDisabled}
                      onClick={() =>
                        handleAppendDescriptionSnippet(snippet.text)
                      }
                      className="inline-flex min-h-[28px] items-center rounded-pill border border-line bg-surface px-2.5 text-caption font-medium text-ink-2 transition-colors hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      + {snippet.label}
                    </button>
                  ))}
                </div>
              </div>

              <Textarea
                id="job-description"
                label="Mô tả công việc *"
                rows={7}
                required
                disabled={isFieldsetDisabled}
                placeholder="Trình bày nhiệm vụ chính, yêu cầu dành cho sinh viên, lộ trình hướng dẫn và quyền lợi..."
                error={errors.description?.message}
                helperText="Sau khi tin được duyệt và công khai, bạn vẫn có thể cập nhật trực tiếp phần mô tả này."
                {...register("description")}
              />
              <div className="flex justify-end">
                <span className="text-caption tabular-nums text-ink-3">
                  {watchedDescription.length.toLocaleString("vi-VN")} ký tự
                </span>
              </div>
            </div>
            </div>
          </section>

          {/* Nhóm 2: Hình thức & Địa điểm làm việc — Điểm nhấn Mist */}
          <section
            id="job-section-location"
            tabIndex={-1}
            aria-labelledby="job-section-location-heading"
            className="overflow-hidden rounded-panel border border-line bg-surface shadow-sm focus:outline-none"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-info-border/50 bg-mist-100/60 px-5 py-4 md:px-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-input bg-mist-ink text-surface shadow-sm">
                  <MapPin className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <div>
                  <h2
                    id="job-section-location-heading"
                    className="text-h3 text-ink"
                  >
                    Hình thức &amp; Địa điểm làm việc
                  </h2>
                  <p className="text-caption text-ink-2">
                    Hỗ trợ sinh viên lọc cơ hội theo khu vực An Giang, ĐBSCL
                    hoặc làm việc từ xa.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-pill border border-info-border/60 bg-surface px-2.5 py-0.5 text-caption font-semibold text-mist-ink">
                {descriptionOnly && (
                  <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                )}
                <span>{descriptionOnly ? "Đã khóa khi đang tuyển" : "02 • Môi trường"}</span>
              </span>
            </div>

            <fieldset
              disabled={isOtherFieldsLocked}
              className="space-y-4 p-5 disabled:opacity-75 md:p-6"
            >

            <Controller
              control={control}
              name="workMode"
              render={({ field }) => (
                <WorkModeSelector
                  id="job-work-mode"
                  value={field.value}
                  disabled={isFieldsetDisabled}
                  error={errors.workMode?.message}
                  onChange={field.onChange}
                />
              )}
            />

            <div className="space-y-2">
              <Input
                id="job-location"
                label="Địa điểm làm việc (tùy chọn)"
                placeholder="VD: Long Xuyên, An Giang"
                maxLength={MAX_JOB_LOCATION_LENGTH}
                disabled={isFieldsetDisabled}
                error={errors.location?.message}
                helperText="Chọn nhanh khu vực phổ biến bên dưới hoặc nhập địa chỉ cụ thể."
                {...register("location")}
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-caption text-ink-3">Chọn nhanh:</span>
                  {JOB_LOCATION_PRESETS.map((preset) => {
                    const selected =
                      watchedLocation.trim().toLowerCase() ===
                      preset.toLowerCase();
                    return (
                      <button
                        key={preset}
                        type="button"
                        disabled={isFieldsetDisabled}
                        aria-pressed={selected}
                        onClick={() =>
                          setValue("location", selected ? "" : preset, {
                            shouldDirty: true,
                            shouldValidate: isSubmitted,
                          })
                        }
                        className={cn(
                          "inline-flex min-h-[28px] items-center whitespace-nowrap rounded-pill border px-2.5 text-caption font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-50",
                          selected
                            ? "border-brand-500 bg-brand-100 text-brand-800"
                            : "border-line bg-subtle text-ink-2 hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700",
                        )}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>

                <span className="text-caption tabular-nums text-ink-3">
                  {watchedLocation.length} / {MAX_JOB_LOCATION_LENGTH}
                </span>
              </div>
            </div>
            </fieldset>
          </section>

          {/* Nhóm 3: Mức lương & Hạn nộp hồ sơ — Điểm nhấn Sand / Clay */}
          <section
            id="job-section-compensation"
            tabIndex={-1}
            aria-labelledby="job-section-compensation-heading"
            className="overflow-hidden rounded-panel border border-line bg-surface shadow-sm focus:outline-none"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-warning-border/50 bg-sand-100/65 px-5 py-4 md:px-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-input bg-clay-600 text-white shadow-sm">
                  <Banknote className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <div>
                  <h2
                    id="job-section-compensation-heading"
                    className="text-h3 text-ink"
                  >
                    Mức lương &amp; Hạn nộp hồ sơ
                  </h2>
                  <p className="text-caption text-ink-2">
                    Lương tính bằng VNĐ (không âm, tối đa ≥ tối thiểu). Có thể
                    chọn nhanh khung tham khảo.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-pill border border-warning-border/70 bg-surface px-2.5 py-0.5 text-caption font-semibold text-clay-ink">
                {descriptionOnly && (
                  <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {descriptionOnly
                    ? "Đã khóa khi đang tuyển"
                    : "03 • Quyền lợi & Thời hạn"}
                </span>
              </span>
            </div>

            <fieldset
              disabled={isOtherFieldsLocked}
              className="space-y-5 p-5 disabled:opacity-75 md:p-6"
            >

            {/* Chọn nhanh khung lương sinh viên / fresher */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-caption font-medium text-ink-3">
                Khung tham khảo:
              </span>
              {JOB_SALARY_PRESETS.map((preset) => {
                const isSelected =
                  (preset.min === "" &&
                    preset.max === "" &&
                    watchedSalaryMin.trim() === "" &&
                    watchedSalaryMax.trim() === "") ||
                  (preset.min !== "" &&
                    minParsed.valid &&
                    maxParsed.valid &&
                    minParsed.value === Number(preset.min) &&
                    maxParsed.value === Number(preset.max));
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={isFieldsetDisabled}
                    aria-pressed={isSelected}
                    onClick={() =>
                      handleApplySalaryPreset(preset.min, preset.max)
                    }
                    className={cn(
                      "inline-flex min-h-[30px] items-center whitespace-nowrap rounded-pill border px-3 text-caption font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-50",
                      isSelected
                        ? "border-brand-600 bg-brand-600 text-white shadow-sm"
                        : "border-line bg-subtle text-ink-2 hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700",
                    )}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <Input
                  id="job-salary-min"
                  type="text"
                  inputMode="decimal"
                  label="Mức lương tối thiểu (tùy chọn)"
                  placeholder="VD: 5.000.000"
                  disabled={isFieldsetDisabled}
                  error={errors.salaryMin?.message}
                  rightElement={
                    <span className="rounded-xs bg-subtle px-2 py-1 text-caption font-semibold text-ink-2">
                      VNĐ
                    </span>
                  }
                  helperText="Chấp nhận 5000000 hoặc 5.000.000."
                  {...register("salaryMin", {
                    onChange: () => {
                      if (watchedSalaryMax.trim() !== "" || isSubmitted) {
                        void trigger(["salaryMin", "salaryMax"]);
                      }
                    },
                  })}
                />
                {minParsed.valid && minParsed.value !== null && (
                  <p className="text-caption font-semibold tabular-nums text-success-ink">
                    = {formatCurrency(minParsed.value)}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Input
                  id="job-salary-max"
                  type="text"
                  inputMode="decimal"
                  label="Mức lương tối đa (tùy chọn)"
                  placeholder="VD: 8.000.000"
                  disabled={isFieldsetDisabled}
                  error={errors.salaryMax?.message}
                  rightElement={
                    <span className="rounded-xs bg-subtle px-2 py-1 text-caption font-semibold text-ink-2">
                      VNĐ
                    </span>
                  }
                  helperText="Để trống cả hai ô nếu hiển thị “Thỏa thuận”."
                  {...register("salaryMax", {
                    onChange: () => {
                      if (watchedSalaryMin.trim() !== "" || isSubmitted) {
                        void trigger(["salaryMin", "salaryMax"]);
                      }
                    },
                  })}
                />
                {maxParsed.valid && maxParsed.value !== null && (
                  <p className="text-caption font-semibold tabular-nums text-success-ink">
                    = {formatCurrency(maxParsed.value)}
                  </p>
                )}
              </div>
            </div>

            {/* Hạn nộp hồ sơ (OQ-JOB-08, UTC+7) + Chọn nhanh */}
            <div className="space-y-3 border-t border-line pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-caption font-medium text-ink-3">
                    Đặt nhanh hạn nộp:
                  </span>
                  {JOB_DEADLINE_PRESET_DAYS.map((days) => {
                    const targetDate = addDaysToDateOnly(todayVn, days);
                    const active = watchedDeadline.trim() === targetDate;
                    return (
                      <button
                        key={days}
                        type="button"
                        disabled={isFieldsetDisabled}
                        aria-pressed={active}
                        onClick={() => handleApplyDeadlinePreset(days)}
                        className={cn(
                          "inline-flex min-h-[28px] items-center whitespace-nowrap rounded-pill border px-2.5 text-caption font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-50",
                          active
                            ? "border-brand-600 bg-brand-600 text-white"
                            : "border-line bg-subtle text-ink-2 hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700",
                        )}
                      >
                        +{days} ngày
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    disabled={isFieldsetDisabled}
                    aria-pressed={watchedDeadline.trim() === ""}
                    onClick={() => handleApplyDeadlinePreset(null)}
                    className={cn(
                      "inline-flex min-h-[28px] items-center gap-1 whitespace-nowrap rounded-pill border px-2.5 text-caption font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-50",
                      watchedDeadline.trim() === ""
                        ? "border-brand-600 bg-brand-600 text-white"
                        : "border-line bg-subtle text-ink-2 hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700",
                    )}
                  >
                    <span>Tuyển liên tục</span>
                  </button>
                </div>

                <span className="inline-flex items-center gap-1.5 rounded-pill border border-line bg-canvas px-2.5 py-0.5 text-caption font-medium tabular-nums text-ink-2">
                  <CalendarClock
                    className="h-3.5 w-3.5 shrink-0 text-brand-600"
                    aria-hidden="true"
                  />
                  <span>Hôm nay: {formatDateOnlyVi(todayVn)} (UTC+7)</span>
                </span>
              </div>

              <div className="max-w-sm">
                <Input
                  id="job-deadline"
                  type="date"
                  min={todayVn}
                  label="Hạn nộp hồ sơ (tùy chọn)"
                  disabled={isFieldsetDisabled}
                  error={errors.deadline?.message}
                  rightElement={
                    watchedDeadline ? (
                      <button
                        type="button"
                        disabled={isFieldsetDisabled}
                        onClick={() => handleApplyDeadlinePreset(null)}
                        aria-label="Xóa hạn nộp hồ sơ"
                        className="flex h-7 w-7 items-center justify-center rounded-xs text-ink-3 transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    ) : undefined
                  }
                  helperText="Để trống nếu tuyển dụng liên tục (không giới hạn hạn nộp). Tin có hạn nộp sẽ tự động đóng sau 23:59:59 giờ Việt Nam (UTC+7) của ngày đã chọn."
                  {...register("deadline")}
                />
              </div>
            </div>
            </fieldset>
          </section>

          {/* Nhóm 4: Kỹ năng yêu cầu — Điểm nhấn Mauve + Icon Award */}
          <section
            id="job-section-skills"
            tabIndex={-1}
            aria-labelledby="job-section-skills-heading"
            className="overflow-hidden rounded-panel border border-line bg-surface shadow-sm focus:outline-none"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-mauve-100/65 px-5 py-4 md:px-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-input bg-mauve-ink text-surface shadow-sm">
                  <Award className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <div>
                  <h2
                    id="job-section-skills-heading"
                    className="text-h3 text-ink"
                  >
                    Kỹ năng yêu cầu{" "}
                    <span className="text-caption font-normal text-ink-2">
                      (tùy chọn)
                    </span>
                  </h2>
                  <p className="text-caption text-ink-2">
                    Giúp sinh viên các khoa của AGU lọc và tự đánh giá độ phù
                    hợp.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-pill border border-line bg-surface px-2.5 py-0.5 text-caption font-semibold text-mauve-ink">
                {descriptionOnly && (
                  <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                )}
                <span>{descriptionOnly ? "Đã khóa khi đang tuyển" : "04 • Năng lực"}</span>
              </span>
            </div>

            <div className={cn("p-5 md:p-6", descriptionOnly && "opacity-75")}>
              <JobSkillsEditor
                control={control}
                errors={errors}
                disabled={isOtherFieldsLocked}
              />
            </div>
          </section>
        </fieldset>

        {/* Thanh hành động cuối biểu mẫu */}
        <div className="flex flex-col-reverse gap-3 rounded-panel border border-line bg-surface p-4 shadow-sm md:flex-row md:items-center md:justify-between md:px-6">
          <div className="flex items-center gap-2 text-caption text-ink-2">
            <Info
              className="h-4 w-4 shrink-0 text-brand-600"
              aria-hidden="true"
            />
            <span>
              {footerNote ?? (
                <>
                  Tin mới được lưu ở trạng thái{" "}
                  <strong className="font-semibold text-ink">Bản nháp</strong>{" "}
                  — chỉ hiện với sinh viên sau khi Career Center AGU phê duyệt.
                </>
              )}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 md:flex md:shrink-0 md:items-center">
            <Button
              type="button"
              variant="outline"
              size="md"
              disabled={isSubmitting}
              onClick={onCancel}
            >
              <span>Hủy</span>
            </Button>

            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={disabled || isSubmitting}
              isLoading={isSubmitting}
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>{submitLabel}</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Cột phụ Desktop: gọn trong 1 màn hình (Live Student Card Preview + Tiến độ hoàn thiện) */}
      <aside
        aria-label="Xem trước thẻ việc làm sinh viên và tiến độ hoàn thiện"
        className="space-y-4 desktop:col-span-4 desktop:sticky desktop:top-20 desktop:self-start"
      >
        {/* Card 1: Góc nhìn sinh viên AGU — viền nhấn trên Brand Teal */}
        <section className="overflow-hidden rounded-panel border border-line border-t-4 border-t-brand-600 bg-surface shadow-sm">
          <div className="flex items-center justify-between gap-2 border-b border-line bg-brand-50/55 px-4 py-3">
            <span className="inline-flex items-center gap-1.5 text-caption font-bold uppercase tracking-wider text-brand-700">
              <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Góc nhìn sinh viên AGU</span>
            </span>
            <JobStatusHeroBadge status={currentStatus} />
          </div>

          <div className="p-4">
            <div className="space-y-3 rounded-card border border-line bg-canvas p-4">
              {/* Nhận diện doanh nghiệp đối tác */}
              <div className="flex items-center gap-2.5">
                {company?.logoUrl ? (
                  <img
                    src={company.logoUrl}
                    alt={`Logo ${companyName}`}
                    className="h-9 w-9 shrink-0 rounded-input border border-line bg-surface object-cover"
                  />
                ) : (
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-input border border-brand-200 bg-mist-100 text-caption font-bold text-mist-ink">
                    {getCompanyInitials(companyName)}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-caption font-semibold text-ink">
                    {companyName}
                  </p>
                  {isCompanyVerified && (
                    <p className="inline-flex items-center gap-1 text-caption font-medium text-success-ink">
                      <BadgeCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>Đối tác xác thực AGU</span>
                    </p>
                  )}
                </div>
              </div>

              {/* Tiêu đề & nhãn loại hình */}
              <div className="space-y-2">
                <p className="line-clamp-2 text-body-lg font-bold text-ink">
                  {watchedTitle.trim() || "Tiêu đề vị trí tuyển dụng"}
                </p>

                <div className="flex flex-wrap items-center gap-1.5 text-caption">
                  {watchedEmploymentType ? (
                    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-pill border border-brand-200 bg-brand-50 px-2.5 py-0.5 font-semibold text-brand-700">
                      <Briefcase className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>{EMPLOYMENT_TYPE_LABELS[watchedEmploymentType]}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-pill border border-dashed border-line-strong bg-surface px-2.5 py-0.5 font-medium text-ink-3">
                      <span>Chưa chọn loại hình</span>
                    </span>
                  )}

                  {watchedWorkMode && (
                    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-pill border border-info-border/60 bg-mist-100 px-2 py-0.5 font-medium text-mist-ink">
                      <Laptop className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>{WORK_MODE_LABELS[watchedWorkMode]}</span>
                    </span>
                  )}

                  {watchedLocation.trim() && (
                    <span className="inline-flex min-w-0 items-center gap-1 text-caption text-ink-2">
                      <MapPin className="h-3 w-3 shrink-0 text-mist-ink" aria-hidden="true" />
                      <span className="truncate">{watchedLocation.trim()}</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Mức lương nổi bật (Clay) & Hạn nộp */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5">
                <span className="inline-flex items-center rounded-pill bg-clay-100 px-2.5 py-0.5 text-caption font-bold tabular-nums text-clay-ink">
                  {previewSalary}
                </span>
                <span className="inline-flex items-center gap-1 text-caption tabular-nums text-ink-2">
                  <CalendarClock className="h-3.5 w-3.5 shrink-0 text-sand-ink" aria-hidden="true" />
                  <span>
                    {watchedDeadline.trim()
                      ? `Hạn ${formatDateOnlyVi(watchedDeadline.trim())}`
                      : "Tuyển liên tục"}
                  </span>
                </span>
              </div>

              {/* Tag kỹ năng (Mauve) */}
              {watchedSkills.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {watchedSkills.slice(0, 4).map((skill) => (
                    <span
                      key={skill.skillName.trim().toLowerCase()}
                      className="inline-flex max-w-[130px] items-center truncate whitespace-nowrap rounded-xs border border-line bg-mauve-100/70 px-2 py-0.5 text-caption font-medium text-mauve-ink"
                    >
                      {skill.skillName}
                    </span>
                  ))}
                  {watchedSkills.length > 4 && (
                    <span className="inline-flex items-center rounded-xs border border-line bg-subtle px-1.5 py-0.5 text-caption font-semibold tabular-nums text-ink-2">
                      +{watchedSkills.length - 4}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Card 2: Tiến độ hoàn thiện & Checklist click-to-focus — viền nhấn Sand/Sage */}
        <section
          className={cn(
            "space-y-3 rounded-panel border border-line border-t-4 bg-surface p-4 shadow-sm",
            completedCount === checklist.length
              ? "border-t-sage"
              : "border-t-sand",
          )}
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-small font-bold text-ink">
                Mức độ hoàn thiện bản nháp
              </h3>
              <span
                className={cn(
                  "rounded-pill px-2 py-0.5 text-caption font-bold tabular-nums",
                  completedCount === checklist.length
                    ? "bg-success-bg text-success-ink"
                    : "bg-sand-100 text-sand-ink",
                )}
              >
                {completedCount}/{checklist.length} ({progressPercent}%)
              </span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Tiến độ hoàn thiện bản nháp tin tuyển dụng"
              className="h-2 w-full overflow-hidden rounded-pill bg-subtle"
            >
              <div
                className={cn(
                  "h-full rounded-pill transition-all duration-200",
                  completedCount === checklist.length
                    ? "bg-sage"
                    : "bg-clay-600",
                )}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          <ul className="space-y-1 text-caption">
            {checklist.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => scrollAndFocusElement(item.targetId)}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-input px-2.5 py-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                    item.ok
                      ? "bg-success-bg/50 text-success-ink hover:bg-success-bg"
                      : "bg-canvas text-ink-2 hover:bg-sand-100/70 hover:text-ink",
                  )}
                >
                  <span className="inline-flex min-w-0 items-center gap-2">
                    {item.ok ? (
                      <CheckCircle2
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle
                        className="h-3.5 w-3.5 shrink-0 text-sand-ink"
                        aria-hidden="true"
                      />
                    )}
                    <span className="truncate font-medium">{item.label}</span>
                  </span>
                  {!item.ok && (
                    <span className="shrink-0 text-caption font-semibold text-clay-ink">
                      Điền ngay
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </section>
      </aside>
    </form>
  );
}
