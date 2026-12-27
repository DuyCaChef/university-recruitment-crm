import { useEffect, useState, type ReactElement, type ReactNode } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  ArrowRight,
  Banknote,
  Briefcase,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  Lightbulb,
  Loader2,
  Lock,
  X,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Textarea";
import { cn } from "@/shared/lib/cn";
import {
  EMPLOYMENT_TYPE_LABELS,
  formatDateOnlyVi,
  formatJobSalaryRange,
} from "../constants/jobDisplay";
import type { CareerCenterJobItem } from "../types";

export const MAX_REJECTION_REASON_LENGTH = 2000;
export const MAX_CLOSE_JOB_REASON_LENGTH = 500;

const QUICK_CLOSE_TEMPLATES = [
  {
    id: "company-suspended",
    label: "Công ty tạm ngưng",
    text: "Đóng tin do tài khoản doanh nghiệp hiện đang tạm ngưng hoạt động tuyển dụng trên hệ thống.",
  },
  {
    id: "deadline-expired",
    label: "Tin quá hạn nộp",
    text: "Đóng tin do đã quá hạn nộp hồ sơ theo giờ Việt Nam (UTC+7) và ngừng tiếp nhận đơn ứng tuyển.",
  },
  {
    id: "policy-violation",
    label: "Cần rà soát quy định",
    text: "Đóng tin do phát hiện nội dung đăng tuyển cần rà soát lại theo quy định của Trung tâm Hướng nghiệp AGU.",
  },
  {
    id: "fulfilled",
    label: "Kết thúc đợt tuyển",
    text: "Đóng tin theo phối hợp điều phối kết thúc đợt tuyển dụng với doanh nghiệp đối tác.",
  },
] as const;

const QUICK_REJECTION_TEMPLATES = [
  {
    id: "expired",
    label: "Hạn nộp đã qua",
    text: "Hạn nộp hồ sơ đã qua so với ngày hiện tại (giờ Việt Nam UTC+7). Vui lòng gia hạn ngày hoặc chuyển sang chế độ Tuyển liên tục rồi gửi duyệt lại.",
  },
  {
    id: "jd-missing",
    label: "Mô tả thiếu chi tiết",
    text: "Mô tả công việc còn thiếu thông tin quan trọng (nhiệm vụ chính, yêu cầu ứng viên hoặc quyền lợi). Vui lòng bổ sung chi tiết để sinh viên AGU dễ đối chiếu.",
  },
  {
    id: "salary-unclear",
    label: "Lương / đãi ngộ chưa rõ",
    text: "Thông tin mức lương hoặc chế độ hỗ trợ thực tập chưa rõ ràng hoặc chưa hợp lý. Vui lòng cập nhật lại trước khi gửi duyệt lại.",
  },
  {
    id: "company-suspended",
    label: "Công ty đang tạm ngưng",
    text: "Tài khoản doanh nghiệp hiện không ở trạng thái đủ điều kiện tuyển dụng (APPROVED). Vui lòng hoàn tất xác thực hoặc liên hệ Trung tâm Hướng nghiệp AGU.",
  },
] as const;

interface ReviewDialogShellProps {
  open: boolean;
  titleId: string;
  isBusy: boolean;
  onClose: () => void;
  header: ReactNode;
  children: ReactNode;
  footer: ReactNode;
}

function ReviewDialogShell({
  open,
  titleId,
  isBusy,
  onClose,
  header,
  children,
  footer,
}: ReviewDialogShellProps): ReactElement | null {
  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape" && !isBusy) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, isBusy, onClose]);

  if (!open) return null;

  return (
    <div
      className="animate-agu-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      onClick={() => {
        if (!isBusy) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-[560px] flex-col overflow-hidden rounded-panel border border-line bg-surface shadow-lg"
      >
        {header}

        <div className="no-scrollbar flex-1 space-y-4 overflow-y-auto px-5 py-5 md:px-6">
          {children}
        </div>

        <div className="shrink-0 border-t border-line bg-canvas px-5 py-4 md:px-6">
          {footer}
        </div>
      </div>
    </div>
  );
}

function ReviewJobMiniSummary({
  job,
}: {
  job: CareerCenterJobItem;
}): ReactElement {
  return (
    <div className="overflow-hidden rounded-card border border-line bg-surface shadow-sm">
      <div className="space-y-1.5 p-4">
        <div className="flex items-start justify-between gap-2">
          <p className="line-clamp-2 text-body-lg font-bold text-ink">
            {job.title}
          </p>
          <span className="shrink-0 rounded-xs border border-line bg-canvas px-2 py-0.5 font-mono text-caption text-ink-3">
            #{job.id.slice(0, 8)}
          </span>
        </div>

        <p className="inline-flex items-center gap-1.5 text-caption font-medium text-ink-2">
          <Building2 className="h-3.5 w-3.5 shrink-0 text-brand-600" aria-hidden="true" />
          <span className="truncate">{job.company.name}</span>
          {job.company.taxCode && (
            <span className="font-mono text-ink-3">• MST {job.company.taxCode}</span>
          )}
        </p>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-caption text-ink-2">
          <span className="inline-flex items-center gap-1">
            <Briefcase className="h-3.5 w-3.5 shrink-0 text-ink-3" aria-hidden="true" />
            <span>{EMPLOYMENT_TYPE_LABELS[job.employmentType]}</span>
          </span>
          <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-clay-ink">
            <Banknote className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{formatJobSalaryRange(job.salaryMin, job.salaryMax)}</span>
          </span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <CalendarClock className="h-3.5 w-3.5 shrink-0 text-ink-3" aria-hidden="true" />
            <span>Hạn {formatDateOnlyVi(job.deadline)}</span>
          </span>
        </div>
      </div>
    </div>
  );
}

export interface ApproveCareerCenterJobDialogProps {
  open: boolean;
  job: CareerCenterJobItem | null;
  isApproving: boolean;
  errorMessage?: string | null;
  onClose: () => void;
  onConfirm: () => void;
}

/**
 * Hộp thoại xác nhận Phê duyệt tin tuyển dụng (PENDING_APPROVAL -> PUBLISHED).
 * Tuyệt đối KHÔNG có ô ghi chú/input body để tuân thủ Backend EmptyBodyPipe.
 */
export function ApproveCareerCenterJobDialog({
  open,
  job,
  isApproving,
  errorMessage,
  onClose,
  onConfirm,
}: ApproveCareerCenterJobDialogProps): ReactElement | null {
  if (!job) return null;

  return (
    <ReviewDialogShell
      open={open}
      titleId="approve-cc-job-dialog-title"
      isBusy={isApproving}
      onClose={onClose}
      header={
        <div className="shrink-0 bg-[var(--c-sage-600)] px-5 py-5 text-white md:px-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-card border border-white/60 bg-surface text-sage-ink shadow-sm">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              </div>

              <div className="min-w-0">
                <p className="text-caption font-bold uppercase tracking-wider text-white/90">
                  Phê duyệt công khai • Career Center AGU
                </p>
                <h3
                  id="approve-cc-job-dialog-title"
                  className="mt-0.5 text-h3 text-white"
                >
                  Phê duyệt tin tuyển dụng này?
                </h3>
              </div>
            </div>

            <button
              type="button"
              disabled={isApproving}
              onClick={onClose}
              aria-label="Đóng hộp thoại phê duyệt"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-button border border-white/30 bg-white/15 text-white transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <p className="mt-3 text-small leading-relaxed text-white/90">
            Tin tuyển dụng sẽ chuyển thẳng sang trạng thái Đang tuyển và hiển
            thị ngay cho sinh viên AGU (không qua bước trung gian).
          </p>
        </div>
      }
      footer={
        <div className="grid grid-cols-2 gap-2.5 md:flex md:items-center md:justify-end">
          <Button
            type="button"
            variant="outline"
            size="md"
            disabled={isApproving}
            onClick={onClose}
            className="h-10 min-w-[92px] bg-surface px-4 text-small font-semibold"
          >
            Hủy
          </Button>
          <Button
            type="button"
            variant="outline"
            size="md"
            disabled={isApproving}
            onClick={onConfirm}
            className="h-10 border-[var(--c-sage-600)] bg-[var(--c-sage-600)] px-5 text-small font-semibold text-white shadow-sm hover:border-[var(--c-sage-700)] hover:bg-[var(--c-sage-700)]"
          >
            {isApproving ? (
              <>
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                <span>Đang phê duyệt...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{errorMessage ? "Thử phê duyệt lại" : "Xác nhận phê duyệt"}</span>
              </>
            )}
          </Button>
        </div>
      }
    >
      {/* 1. Cầu chuyển đổi trạng thái 2 cột */}
      <div
        aria-label="Lộ trình chuyển đổi trạng thái"
        className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5"
      >
        <div className="rounded-card border border-warning-border bg-warning-bg px-3.5 py-2.5">
          <p className="text-caption text-warning-ink">Hiện tại</p>
          <p className="mt-1 inline-flex items-center gap-1.5 text-small font-bold text-warning-ink">
            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Chờ duyệt</span>
          </p>
        </div>

        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-pill border border-sage bg-sage-100 text-sage-ink">
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </div>

        <div className="rounded-card border border-success-border bg-success-bg px-3.5 py-2.5">
          <p className="text-caption text-success-ink">Sau xác nhận</p>
          <p className="mt-1 inline-flex items-center gap-1.5 text-small font-bold text-success-ink">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Đang tuyển</span>
          </p>
        </div>
      </div>

      <ReviewJobMiniSummary job={job} />

      {isApproving && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2.5 rounded-card border border-info-border bg-info-bg px-3.5 py-3 text-caption font-medium text-info-ink"
        >
          <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
          <span>
            Đang phê duyệt hồ sơ, xóa ghi chú từ chối cũ (nếu có) và gửi thông
            báo cho doanh nghiệp...
          </span>
        </div>
      )}

      {errorMessage && !isApproving && (
        <div
          role="alert"
          className="rounded-card border border-danger-border bg-danger-bg p-3.5 text-danger-ink"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-caption font-bold">Phê duyệt thất bại</p>
              <p className="text-caption">{errorMessage}</p>
            </div>
          </div>
        </div>
      )}

      <p className="rounded-card border border-line bg-canvas p-3.5 text-caption leading-relaxed text-ink-2">
        Khi xác nhận, hệ thống sẽ{" "}
        <strong className="font-semibold text-ink">
          gửi yêu cầu phê duyệt không kèm nội dung bổ sung
        </strong>
        , ghi nhật ký kiểm toán và thông báo trực tiếp tới doanh nghiệp.
        {job.rejectionReason
          ? " Lý do từ chối ở lần trước cũng sẽ được tự động xóa khỏi bản tin hiện hành."
          : ""}
      </p>
    </ReviewDialogShell>
  );
}

export interface RejectCareerCenterJobDialogProps {
  open: boolean;
  job: CareerCenterJobItem | null;
  isRejecting: boolean;
  errorMessage?: string | null;
  onClose: () => void;
  onSubmitReason: (trimmedReason: string) => void;
}

function RejectJobDialogBody({
  job,
  isRejecting,
  errorMessage,
  onClose,
  onSubmitReason,
}: {
  job: CareerCenterJobItem;
  isRejecting: boolean;
  errorMessage?: string | null;
  onClose: () => void;
  onSubmitReason: (trimmedReason: string) => void;
}): ReactElement {
  const [rawReason, setRawReason] = useState("");
  const [touched, setTouched] = useState(false);

  const trimmedReason = rawReason.trim();
  const trimmedLength = trimmedReason.length;
  const isTooLong = trimmedLength > MAX_REJECTION_REASON_LENGTH;
  const isEmpty = trimmedLength === 0;
  const isNearLimit = trimmedLength >= 1800 && !isTooLong;

  const clientError = isTooLong
    ? `Lý do từ chối sau khi bỏ khoảng trắng thừa đang có ${trimmedLength.toLocaleString("vi-VN")} ký tự (tối đa ${MAX_REJECTION_REASON_LENGTH.toLocaleString("vi-VN")} ký tự).`
    : touched && isEmpty
      ? "Vui lòng nhập lý do từ chối (không được để trống hoặc chỉ chứa khoảng trắng)."
      : undefined;

  const hasExpiredBlock = job.approveBlockReasons.includes("DEADLINE_EXPIRED");
  const hasCompanyBlock = job.approveBlockReasons.includes(
    "COMPANY_NOT_ELIGIBLE",
  );

  const handleApplyTemplate = (text: string): void => {
    setTouched(true);
    setRawReason((prev) => {
      const currentTrimmed = prev.trim();
      if (!currentTrimmed) return text;
      if (currentTrimmed.includes(text)) return prev;
      return `${currentTrimmed}\n${text}`;
    });
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    setTouched(true);
    if (isEmpty || isTooLong || isRejecting) return;
    onSubmitReason(trimmedReason);
  };

  return (
    <ReviewDialogShell
      open
      titleId="reject-cc-job-dialog-title"
      isBusy={isRejecting}
      onClose={onClose}
      header={
        <div className="shrink-0 bg-[var(--c-danger-600)] px-5 py-5 text-white md:px-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-card border border-white/60 bg-surface text-danger-ink shadow-sm">
                <XCircle className="h-5 w-5" aria-hidden="true" />
              </div>

              <div className="min-w-0">
                <p className="text-caption font-bold uppercase tracking-wider text-white/90">
                  Trả lại hồ sơ • Yêu cầu điều chỉnh
                </p>
                <h3
                  id="reject-cc-job-dialog-title"
                  className="mt-0.5 text-h3 text-white"
                >
                  Từ chối tin tuyển dụng?
                </h3>
              </div>
            </div>

            <button
              type="button"
              disabled={isRejecting}
              onClick={onClose}
              aria-label="Đóng hộp thoại từ chối"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-button border border-white/30 bg-white/15 text-white transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <p className="mt-2.5 text-small leading-relaxed text-white/90">
            Bắt buộc nhập lý do rõ ràng để doanh nghiệp biết chính xác cần chỉnh
            sửa gì trước khi gửi duyệt lại.
          </p>
        </div>
      }
      footer={
        <div className="grid grid-cols-2 gap-2.5 md:flex md:items-center md:justify-end">
          <Button
            type="button"
            variant="outline"
            size="md"
            disabled={isRejecting}
            onClick={onClose}
            className="h-10 min-w-[92px] bg-surface px-4 text-small font-semibold"
          >
            Hủy
          </Button>
          <Button
            type="submit"
            form="reject-career-center-job-form"
            variant="danger"
            size="md"
            disabled={isRejecting || isEmpty || isTooLong}
            className="h-10 px-5 text-small font-semibold shadow-sm"
          >
            {isRejecting ? (
              <>
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                <span>Đang từ chối...</span>
              </>
            ) : (
              <>
                <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Xác nhận từ chối</span>
              </>
            )}
          </Button>
        </div>
      }
    >
      <form
        id="reject-career-center-job-form"
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4"
      >
        <ReviewJobMiniSummary job={job} />

        {(hasExpiredBlock || hasCompanyBlock) && (
          <div className="flex items-start gap-2.5 rounded-card border border-warning-border bg-warning-bg p-3 text-caption text-warning-ink">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div className="space-y-0.5 text-ink">
              <p className="font-semibold text-warning-ink">
                Gợi ý nêu rõ nguyên nhân bị chặn duyệt:
              </p>
              <p>
                {hasExpiredBlock && "Hạn nộp đã qua so với ngày Việt Nam (UTC+7). "}
                {hasCompanyBlock && "Doanh nghiệp hiện không còn trạng thái APPROVED. "}
                Hệ thống vẫn cho phép từ chối để giải phóng hàng đợi.
              </p>
            </div>
          </div>
        )}

        {/* Quick Reason Chips */}
        <div className="space-y-2">
          <p className="inline-flex items-center gap-1.5 text-caption font-semibold text-ink-2">
            <Lightbulb className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
            <span>Gợi ý lý do nhanh (bấm để chèn):</span>
          </p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_REJECTION_TEMPLATES.map((template) => (
              <button
                key={template.id}
                type="button"
                disabled={isRejecting}
                onClick={() => handleApplyTemplate(template.text)}
                className="inline-flex min-h-[30px] items-center whitespace-nowrap rounded-pill border border-line-strong bg-canvas px-3 text-caption font-medium text-ink transition-colors hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-50"
              >
                {template.label}
              </button>
            ))}
          </div>
        </div>

        {/* Textarea + bộ đếm ký tự theo chuỗi sau trim */}
        <div className="space-y-1.5">
          <Textarea
            id="career-center-job-rejection-reason"
            label="Lý do từ chối *"
            placeholder="Nhập rõ nội dung doanh nghiệp cần chỉnh sửa (không để trống, tối đa 2.000 ký tự)..."
            rows={5}
            value={rawReason}
            disabled={isRejecting}
            error={clientError}
            onBlur={() => setTouched(true)}
            onChange={(event) => {
              setRawReason(event.target.value);
              if (!touched) setTouched(true);
            }}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 text-caption">
            <span className="text-ink-3">
              Hệ thống tự bỏ khoảng trắng đầu/cuối trước khi gửi.
            </span>
            <span
              aria-live="polite"
              className={cn(
                "font-semibold tabular-nums",
                isTooLong
                  ? "text-danger-ink"
                  : isNearLimit
                    ? "text-warning-ink"
                    : "text-ink-2",
              )}
            >
              {trimmedLength.toLocaleString("vi-VN")} /{" "}
              {MAX_REJECTION_REASON_LENGTH.toLocaleString("vi-VN")} ký tự
            </span>
          </div>
        </div>

        {isRejecting && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-2.5 rounded-card border border-info-border bg-info-bg px-3.5 py-3 text-caption font-medium text-info-ink"
          >
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
            <span>
              Đang lưu lý do từ chối và gửi thông báo phản hồi cho doanh nghiệp...
            </span>
          </div>
        )}

        {errorMessage && !isRejecting && (
          <div
            role="alert"
            className="rounded-card border border-danger-border bg-danger-bg p-3.5 text-danger-ink"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-caption font-bold">Từ chối tin thất bại</p>
                <p className="text-caption">{errorMessage}</p>
              </div>
            </div>
          </div>
        )}
      </form>
    </ReviewDialogShell>
  );
}

/**
 * Hộp thoại Từ chối tin tuyển dụng (PENDING_APPROVAL -> REJECTED).
 * Backend vẫn cho phép Reject khi tin quá hạn hoặc công ty SUSPENDED để tránh kẹt hàng đợi.
 */
export function RejectCareerCenterJobDialog({
  open,
  job,
  isRejecting,
  errorMessage,
  onClose,
  onSubmitReason,
}: RejectCareerCenterJobDialogProps): ReactElement | null {
  if (!open || !job) return null;

  return (
    <RejectJobDialogBody
      key={job.id}
      job={job}
      isRejecting={isRejecting}
      errorMessage={errorMessage}
      onClose={onClose}
      onSubmitReason={onSubmitReason}
    />
  );
}

export interface CloseCareerCenterJobDialogProps {
  open: boolean;
  job: CareerCenterJobItem | null;
  isClosing: boolean;
  errorMessage?: string | null;
  onClose: () => void;
  onConfirmClose: (optionalReason: string | null) => void;
}

function CloseCareerCenterJobDialogBody({
  job,
  isClosing,
  errorMessage,
  onClose,
  onConfirmClose,
}: {
  job: CareerCenterJobItem;
  isClosing: boolean;
  errorMessage?: string | null;
  onClose: () => void;
  onConfirmClose: (optionalReason: string | null) => void;
}): ReactElement {
  const [rawReason, setRawReason] = useState("");

  const trimmedReason = rawReason.trim();
  const trimmedLength = trimmedReason.length;
  const isTooLong = trimmedLength > MAX_CLOSE_JOB_REASON_LENGTH;
  const isNearLimit = trimmedLength >= 430 && !isTooLong;

  const clientError = isTooLong
    ? `Lý do đóng tin đang có ${trimmedLength.toLocaleString("vi-VN")} ký tự (tối đa ${MAX_CLOSE_JOB_REASON_LENGTH} ký tự theo CloseJobDto).`
    : undefined;

  const isCompanySuspended = job.company.verificationStatus === "SUSPENDED";

  const handleApplyTemplate = (text: string): void => {
    setRawReason((prev) => {
      const currentTrimmed = prev.trim();
      if (!currentTrimmed) return text;
      if (currentTrimmed.includes(text)) return prev;
      return `${currentTrimmed} ${text}`;
    });
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (isTooLong || isClosing) return;
    onConfirmClose(trimmedLength > 0 ? trimmedReason : null);
  };

  return (
    <ReviewDialogShell
      open
      titleId="close-cc-job-dialog-title"
      isBusy={isClosing}
      onClose={onClose}
      header={
        <div className="shrink-0 bg-[var(--c-danger-600)] px-5 py-5 text-white md:px-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-card border border-white/60 bg-surface text-danger-ink shadow-sm">
                <Archive className="h-5 w-5" aria-hidden="true" />
              </div>

              <div className="min-w-0">
                <p className="text-caption font-bold uppercase tracking-wider text-white/90">
                  Đóng tin thủ công • Career Center AGU
                </p>
                <h3
                  id="close-cc-job-dialog-title"
                  className="mt-0.5 text-h3 text-white"
                >
                  Đóng tin tuyển dụng này?
                </h3>
              </div>
            </div>

            <button
              type="button"
              disabled={isClosing}
              onClick={onClose}
              aria-label="Đóng hộp thoại"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-button border border-white/30 bg-white/15 text-white transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <p className="mt-2.5 text-small leading-relaxed text-white/90">
            Tin sẽ ngừng hiển thị công khai trên Cổng Việc làm AGU và dừng tiếp
            nhận hồ sơ ứng tuyển mới ngay lập tức.
          </p>
        </div>
      }
      footer={
        <div className="grid grid-cols-2 gap-2.5 md:flex md:items-center md:justify-end">
          <Button
            type="button"
            variant="outline"
            size="md"
            disabled={isClosing}
            onClick={onClose}
            className="h-10 bg-surface px-4 text-small font-semibold"
          >
            Giữ tin đang mở
          </Button>
          <Button
            type="submit"
            form="close-career-center-job-form"
            variant="danger"
            size="md"
            disabled={isClosing || isTooLong}
            className="h-10 px-5 text-small font-semibold shadow-sm"
          >
            {isClosing ? (
              <>
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                <span>Đang đóng tin...</span>
              </>
            ) : (
              <>
                <Archive className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{errorMessage ? "Thử đóng tin lại" : "Xác nhận đóng tin"}</span>
              </>
            )}
          </Button>
        </div>
      }
    >
      <form
        id="close-career-center-job-form"
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4"
      >
        {/* 1. Cầu chuyển đổi trạng thái 2 cột */}
        <div
          aria-label="Lộ trình chuyển đổi trạng thái"
          className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5"
        >
          <div className="rounded-card border border-success-border bg-success-bg px-3.5 py-2.5">
            <p className="text-caption text-success-ink">Hiện tại</p>
            <p className="mt-1 inline-flex items-center gap-1.5 text-small font-bold text-success-ink">
              <span
                aria-hidden="true"
                className="h-2 w-2 shrink-0 rounded-pill bg-success-ink"
              />
              <span>Đang tuyển</span>
            </p>
          </div>

          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-pill border border-danger-border bg-danger-bg text-danger-ink">
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </div>

          <div className="rounded-card border border-line-strong bg-subtle px-3.5 py-2.5">
            <p className="text-caption text-ink-2">Sau xác nhận</p>
            <p className="mt-1 inline-flex items-center gap-1.5 text-small font-bold text-ink">
              <Lock
                className="h-3.5 w-3.5 shrink-0 text-ink-2"
                aria-hidden="true"
              />
              <span>Đã đóng</span>
            </p>
          </div>
        </div>

        {/* 2. Thẻ tóm tắt tin tuyển dụng */}
        <ReviewJobMiniSummary job={job} />

        {/* 3. Ngữ cảnh ưu tiên đóng tin nếu quá hạn hoặc công ty SUSPENDED */}
        {(isCompanySuspended || job.isExpired) && (
          <div className="flex items-start gap-2.5 rounded-card border border-warning-border bg-warning-bg p-3 text-caption text-warning-ink">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div className="space-y-0.5 text-ink">
              <p className="font-semibold text-warning-ink">
                Ngữ cảnh đóng tin chủ động:
              </p>
              <p>
                {isCompanySuspended &&
                  "Doanh nghiệp hiện đang ở trạng thái Tạm ngưng (SUSPENDED). "}
                {job.isExpired &&
                  "Tin tuyển dụng đã quá hạn nộp hồ sơ theo giờ Việt Nam (UTC+7). "}
                Career Center được phép đóng tin ngay để gỡ khỏi cổng việc làm sinh viên.
              </p>
            </div>
          </div>
        )}

        {/* 4. Gợi ý lý do nhanh (tùy chọn) */}
        <div className="space-y-2">
          <p className="inline-flex items-center gap-1.5 text-caption font-semibold text-ink-2">
            <Lightbulb className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
            <span>Gợi ý lý do đóng tin (tùy chọn):</span>
          </p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_CLOSE_TEMPLATES.map((template) => (
              <button
                key={template.id}
                type="button"
                disabled={isClosing}
                onClick={() => handleApplyTemplate(template.text)}
                className="inline-flex min-h-[30px] items-center whitespace-nowrap rounded-pill border border-line-strong bg-canvas px-3 text-caption font-medium text-ink transition-colors hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-50"
              >
                {template.label}
              </button>
            ))}
          </div>
        </div>

        {/* 5. Ô nhập lý do tùy chọn (max 500 ký tự) */}
        <div className="space-y-1.5">
          <Textarea
            id="career-center-job-close-reason"
            label="Lý do đóng tin (tùy chọn)"
            placeholder="Nhập lý do để lưu nhật ký kiểm toán và gửi thông báo tới doanh nghiệp (tối đa 500 ký tự, có thể để trống)..."
            rows={3}
            value={rawReason}
            disabled={isClosing}
            error={clientError}
            onChange={(event) => setRawReason(event.target.value)}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 text-caption">
            <span className="text-ink-3">
              Để trống nếu không cần đính kèm lý do.
            </span>
            <span
              aria-live="polite"
              className={cn(
                "font-semibold tabular-nums",
                isTooLong
                  ? "text-danger-ink"
                  : isNearLimit
                    ? "text-warning-ink"
                    : "text-ink-2",
              )}
            >
              {trimmedLength} / {MAX_CLOSE_JOB_REASON_LENGTH} ký tự
            </span>
          </div>
        </div>

        {isClosing && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-2.5 rounded-card border border-info-border bg-info-bg px-3.5 py-3 text-caption font-medium text-info-ink"
          >
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
            <span>
              Đang đóng tin tuyển dụng, ghi nhật ký kiểm toán và thông báo cho
              doanh nghiệp...
            </span>
          </div>
        )}

        {errorMessage && !isClosing && (
          <div
            role="alert"
            className="rounded-card border border-danger-border bg-danger-bg p-3.5 text-danger-ink"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-caption font-bold">
                  Không thể đóng tin tuyển dụng
                </p>
                <p className="text-caption">{errorMessage}</p>
              </div>
            </div>
          </div>
        )}

        {/* 6. Cảnh báo không mở lại (BR-JOB-15) */}
        <div className="flex items-start gap-2.5 rounded-card border border-warning-border bg-warning-bg p-3.5 text-caption text-warning-ink">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="text-ink">
            <strong className="font-semibold text-warning-ink">
              Lưu ý không thể mở lại:
            </strong>{" "}
            Phiên bản hiện tại không hỗ trợ mở lại tin đã đóng. Doanh nghiệp sẽ
            cần tạo bản tin mới nếu tuyển đợt tiếp theo.
          </span>
        </div>
      </form>
    </ReviewDialogShell>
  );
}

/**
 * Hộp thoại xác nhận đóng tin tuyển dụng thủ công (PUBLISHED -> CLOSED) dành cho Career Center.
 * - Hỗ trợ lý do tùy chọn (tối đa 500 ký tự).
 * - Cho phép đóng kể cả khi công ty SUSPENDED, tin quá hạn hoặc HR bị khóa.
 * - Tuân thủ BR-JOB-15: Không mở lại tin CLOSED trong P0.
 */
export function CloseCareerCenterJobDialog({
  open,
  job,
  isClosing,
  errorMessage,
  onClose,
  onConfirmClose,
}: CloseCareerCenterJobDialogProps): ReactElement | null {
  if (!open || !job) return null;

  return (
    <CloseCareerCenterJobDialogBody
      key={job.id}
      job={job}
      isClosing={isClosing}
      errorMessage={errorMessage}
      onClose={onClose}
      onConfirmClose={onConfirmClose}
    />
  );
}
