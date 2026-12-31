import { useEffect, useRef, type ReactElement, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  ArrowRight,
  Award,
  Banknote,
  Briefcase,
  CalendarClock,
  Clock,
  Laptop,
  Loader2,
  Lock,
  MapPin,
  PencilLine,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  EMPLOYMENT_TYPE_LABELS,
  formatDateOnlyVi,
  formatJobSalaryRange,
  JOB_STATUS_META,
  WORK_MODE_LABELS,
} from "../constants/jobDisplay";
import type { EmployerJobItem } from "../types";

export interface LifecycleDialogError {
  message: string;
  ctaLabel?: string;
  ctaTo?: string;
}

interface LifecycleDialogShellProps {
  open: boolean;
  titleId: string;
  descriptionId?: string;
  isBusy: boolean;
  onClose: () => void;
  header: ReactNode;
  children: ReactNode;
  footer: ReactNode;
}

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

/**
 * Khung hộp thoại điều phối vòng đời tin tuyển dụng với lớp nền mờ chuẩn,
 * khóa cuộn nền, focus trap, tự khôi phục focus khi đóng và hỗ trợ phím Escape.
 */
function LifecycleDialogShell({
  open,
  titleId,
  descriptionId,
  isBusy,
  onClose,
  header,
  children,
  footer,
}: LifecycleDialogShellProps): ReactElement | null {
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const mouseDownOnBackdropRef = useRef(false);

  // Chuyển focus vào hộp thoại khi mở & khôi phục về nút kích hoạt khi đóng
  useEffect(() => {
    if (!open) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;

    const frame = window.requestAnimationFrame(() => {
      const root = dialogRef.current;
      if (!root) return;
      const preferred = root.querySelector<HTMLElement>(
        '[data-dialog-initial-focus="true"]:not([disabled])',
      );
      const firstFocusable =
        preferred ?? root.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
      (firstFocusable ?? root).focus();
    });

    return () => {
      window.cancelAnimationFrame(frame);
      const prev = previousFocusRef.current;
      if (prev && prev.isConnected) {
        prev.focus();
      }
      previousFocusRef.current = null;
    };
  }, [open]);

  // Khóa cuộn nền, xử lý Escape & giữ Tab quay vòng bên trong hộp thoại
  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape" && !isBusy) {
        event.stopPropagation();
        onClose();
        return;
      }

      if (event.key !== "Tab") return;
      const root = dialogRef.current;
      if (!root) return;

      const focusables = Array.from(
        root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter((el) => el.offsetParent !== null);

      if (focusables.length === 0) {
        event.preventDefault();
        root.focus();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (event.shiftKey) {
        if (!active || !root.contains(active) || active === first) {
          event.preventDefault();
          last.focus();
        }
      } else if (!active || !root.contains(active) || active === last) {
        event.preventDefault();
        first.focus();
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
      className="animate-agu-backdrop-in fixed inset-0 z-50 flex items-end justify-center bg-hero-from/60 p-0 backdrop-blur-[2px] md:items-center md:p-4"
      onMouseDown={(event) => {
        mouseDownOnBackdropRef.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        const startedOutside = mouseDownOnBackdropRef.current;
        mouseDownOnBackdropRef.current = false;
        if (startedOutside && event.target === event.currentTarget && !isBusy) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onClick={(event) => event.stopPropagation()}
        className="flex h-dvh w-full flex-col overflow-hidden rounded-none border-0 bg-surface shadow-lg focus:outline-none md:h-auto md:max-h-[92vh] md:max-w-[540px] md:rounded-panel md:border md:border-line"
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

function MiniJobDossierSummary({
  job,
}: {
  job: EmployerJobItem;
}): ReactElement {
  return (
    <div className="overflow-hidden rounded-card border border-line bg-surface shadow-sm">
      <div className="space-y-2.5 p-4">
        <div className="flex items-start justify-between gap-2">
          <p className="line-clamp-2 text-body-lg font-bold text-ink">
            {job.title}
          </p>
          <span className="shrink-0 rounded-xs border border-line bg-canvas px-2 py-0.5 font-mono text-caption text-ink-3">
            #{job.id.slice(0, 8)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-caption">
          <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-pill border border-brand-200 bg-brand-50 px-2.5 py-0.5 font-semibold text-brand-text">
            <Briefcase className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>{EMPLOYMENT_TYPE_LABELS[job.employmentType]}</span>
          </span>

          {job.workMode && (
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-pill border border-info-border bg-mist-100 px-2.5 py-0.5 font-medium text-mist-ink">
              <Laptop className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{WORK_MODE_LABELS[job.workMode]}</span>
            </span>
          )}

          {job.location && (
            <span className="inline-flex max-w-[180px] items-center gap-1 truncate whitespace-nowrap rounded-pill border border-line bg-canvas px-2.5 py-0.5 font-medium text-ink-2">
              <MapPin className="h-3 w-3 shrink-0 text-ink-3" aria-hidden="true" />
              <span className="truncate">{job.location}</span>
            </span>
          )}

          {job.skills.length > 0 && (
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-pill border border-line bg-mauve-100 px-2.5 py-0.5 font-semibold tabular-nums text-mauve-ink">
              <Award className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{job.skills.length} kỹ năng</span>
            </span>
          )}
        </div>
      </div>

      {/* Dải 2 thông số tài chính & thời hạn */}
      <div className="grid grid-cols-1 divide-y divide-line border-t border-line bg-canvas md:grid-cols-2 md:divide-x md:divide-y-0">
        <div className="px-4 py-2.5">
          <p className="inline-flex items-center gap-1.5 text-caption text-ink-3">
            <Banknote
              className="h-3.5 w-3.5 shrink-0 text-clay-ink"
              aria-hidden="true"
            />
            <span>Mức đãi ngộ</span>
          </p>
          <p className="mt-0.5 text-small font-bold tabular-nums text-clay-ink">
            {formatJobSalaryRange(job.salaryMin, job.salaryMax)}
          </p>
        </div>

        <div className="px-4 py-2.5">
          <p className="inline-flex items-center gap-1.5 text-caption text-ink-3">
            <CalendarClock
              className="h-3.5 w-3.5 shrink-0 text-sand-ink"
              aria-hidden="true"
            />
            <span>Hạn nộp hồ sơ</span>
          </p>
          <p className="mt-0.5 text-small font-bold tabular-nums text-ink">
            {formatDateOnlyVi(job.deadline)}
          </p>
        </div>
      </div>
    </div>
  );
}

export interface SubmitJobConfirmDialogProps {
  open: boolean;
  job: EmployerJobItem | null;
  isSubmitting: boolean;
  error?: LifecycleDialogError | null;
  editTo?: string;
  onClose: () => void;
  onConfirm: () => void;
}

/**
 * Hộp thoại xác nhận Gửi duyệt (DRAFT -> PENDING_APPROVAL)
 * hoặc Gửi duyệt lại (REJECTED -> PENDING_APPROVAL) tin tuyển dụng.
 */
export function SubmitJobConfirmDialog({
  open,
  job,
  isSubmitting,
  error,
  editTo,
  onClose,
  onConfirm,
}: SubmitJobConfirmDialogProps): ReactElement | null {
  if (!job) return null;

  const isResubmit = job.status === "REJECTED";
  const sourceMeta = JOB_STATUS_META[isResubmit ? "REJECTED" : "DRAFT"];

  return (
    <LifecycleDialogShell
      open={open}
      titleId="submit-job-dialog-title"
      descriptionId="submit-job-dialog-desc"
      isBusy={isSubmitting}
      onClose={onClose}
      header={
        <div className="shrink-0 bg-sage-600 px-5 py-5 text-white md:px-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-card border border-white/60 bg-surface text-sage-ink shadow-sm">
                <Send className="h-5 w-5" aria-hidden="true" />
              </div>

              <div className="min-w-0">
                <p className="text-caption font-bold uppercase tracking-wider text-white/90">
                  {isResubmit
                    ? "Thẩm định lại hồ sơ • Career Center AGU"
                    : "Trình duyệt tin tuyển dụng • Career Center AGU"}
                </p>
                <h3
                  id="submit-job-dialog-title"
                  className="mt-0.5 text-h3 text-white"
                >
                  {isResubmit
                    ? "Gửi duyệt lại tin tuyển dụng?"
                    : "Gửi tin tuyển dụng xét duyệt?"}
                </h3>
              </div>
            </div>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              aria-label="Đóng hộp thoại"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-button border border-white/30 bg-white/15 text-white transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-not-allowed disabled:opacity-50 md:h-9 md:w-9"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <p
            id="submit-job-dialog-desc"
            className="mt-3 text-small leading-relaxed text-white/90"
          >
            {isResubmit
              ? "Hồ sơ tin tuyển dụng sau khi cập nhật sẽ được chuyển về hàng đợi Chờ duyệt của Trung tâm Hướng nghiệp AGU."
              : "Hồ sơ tin tuyển dụng sẽ được chuyển tới Trung tâm Hướng nghiệp AGU thẩm định trước khi hiển thị cho sinh viên."}
          </p>
        </div>
      }
      footer={
        <div className="flex flex-col-reverse gap-2.5 md:flex-row md:items-center md:justify-between">
          {editTo && !isSubmitting ? (
            <Link
              to={editTo}
              onClick={onClose}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-button border border-transparent px-3 text-small font-semibold text-brand-text transition-colors hover:border-brand-200 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus md:min-h-[40px] md:justify-start"
            >
              <PencilLine className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Rà soát / sửa thêm</span>
            </Link>
          ) : (
            <span className="hidden md:block" />
          )}

          <div className="grid grid-cols-2 gap-2.5 md:flex md:items-center">
            <Button
              type="button"
              variant="outline"
              size="md"
              data-dialog-initial-focus="true"
              disabled={isSubmitting}
              onClick={onClose}
              className="h-11 min-w-[92px] bg-surface px-4 text-small font-semibold md:h-10"
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="success"
              size="md"
              disabled={isSubmitting}
              onClick={onConfirm}
              className="h-11 px-5 text-small font-semibold md:h-10"
            >
              {isSubmitting ? (
                <>
                  <Loader2
                    className="h-4 w-4 shrink-0 animate-spin"
                    aria-hidden="true"
                  />
                  <span>
                    {isResubmit
                      ? "Đang gửi duyệt lại..."
                      : "Đang gửi xét duyệt..."}
                  </span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {error
                      ? "Thử gửi lại"
                      : isResubmit
                        ? "Xác nhận gửi lại"
                        : "Xác nhận gửi duyệt"}
                  </span>
                </>
              )}
            </Button>
          </div>
        </div>
      }
    >
      {/* 1. Cầu chuyển đổi trạng thái 2 cột */}
      <div
        aria-label="Lộ trình chuyển đổi trạng thái"
        className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5"
      >
        <div
          className={`rounded-card border px-3.5 py-2.5 ${
            isResubmit
              ? "border-danger-border bg-danger-bg"
              : "border-line bg-canvas"
          }`}
        >
          <p className="text-caption text-ink-3">Hiện tại</p>
          <p
            className={`mt-1 inline-flex items-center gap-1.5 text-small font-bold ${
              isResubmit ? "text-danger-ink" : "text-ink"
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-2 w-2 shrink-0 rounded-pill ${sourceMeta.dotClass}`}
            />
            <span>{sourceMeta.label}</span>
          </p>
        </div>

        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-pill border border-brand-200 bg-brand-50 text-brand-text">
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </div>

        <div className="rounded-card border border-warning-border bg-warning-bg px-3.5 py-2.5">
          <p className="text-caption text-warning-ink">Sau xác nhận</p>
          <p className="mt-1 inline-flex items-center gap-1.5 text-small font-bold text-warning-ink">
            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Chờ duyệt</span>
          </p>
        </div>
      </div>

      {/* 2. Thẻ tóm tắt Hồ sơ tin tuyển dụng */}
      <MiniJobDossierSummary job={job} />

      {/* 3. Trạng thái đang xử lý */}
      {isSubmitting && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2.5 rounded-card border border-info-border bg-info-bg px-3.5 py-3 text-caption font-medium text-info-ink"
        >
          <Loader2
            className="h-4 w-4 shrink-0 animate-spin"
            aria-hidden="true"
          />
          <span>
            Đang kiểm tra điều kiện và chuyển hồ sơ tới hàng đợi xét duyệt của
            Career Center AGU...
          </span>
        </div>
      )}

      {/* 4. Trạng thái thất bại ngay trong hộp thoại (400 / 403 / lỗi mạng) */}
      {error && !isSubmitting && (
        <div
          role="alert"
          className="rounded-card border border-danger-border bg-danger-bg p-3.5 text-danger-ink"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <div className="space-y-1.5">
              <p className="text-caption font-bold">
                Không thể gửi xét duyệt tin tuyển dụng
              </p>
              <p className="text-caption">{error.message}</p>
              {error.ctaLabel && error.ctaTo && (
                <Link
                  to={error.ctaTo}
                  onClick={onClose}
                  className="inline-flex items-center gap-1 pt-0.5 text-caption font-semibold underline underline-offset-2"
                >
                  <span>{error.ctaLabel}</span>
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 5. Đối chiếu lý do từ chối cũ khi Resubmit */}
      {isResubmit && job.rejectionReason && (
        <div className="space-y-1.5 rounded-card border border-warning-border bg-warning-bg p-3.5 text-warning-ink">
          <p className="text-caption font-bold">
            Ghi chú từ chối lần trước (giữ tạm để đối chiếu)
          </p>
          <p className="line-clamp-3 text-caption font-medium text-ink">
            “{job.rejectionReason}”
          </p>
        </div>
      )}

      {/* 6. Quy tắc vận hành rõ ràng, dễ quét mắt */}
      <ul className="space-y-2.5 rounded-card border border-brand-100 bg-brand-50 p-3.5 text-caption text-ink-2">
        <li className="flex items-start gap-2.5">
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-brand-text"
            aria-hidden="true"
          />
          <span>
            <strong className="font-semibold text-ink">
              Hiển thị ngay sau khi phê duyệt:
            </strong>{" "}
            Tin tuyển dụng sẽ tự động mở công khai cho sinh viên AGU khi đạt yêu
            cầu thẩm định.
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <Lock
            className="mt-0.5 h-4 w-4 shrink-0 text-brand-text"
            aria-hidden="true"
          />
          <span>
            <strong className="font-semibold text-ink">
              Tạm khóa chỉnh sửa khi chờ duyệt:
            </strong>{" "}
            Nội dung được cố định để đảm bảo tính nhất quán cho đến khi Career
            Center phản hồi.
          </span>
        </li>
      </ul>
    </LifecycleDialogShell>
  );
}

export interface CloseJobConfirmDialogProps {
  open: boolean;
  job: EmployerJobItem | null;
  isCompanySuspended: boolean;
  isClosing: boolean;
  /** Số lượng hồ sơ đã nộp hiện tại (nếu API trả về) */
  activeApplicantCount?: number | null;
  error?: LifecycleDialogError | null;
  onClose: () => void;
  onConfirm: () => void;
}

/**
 * Hộp thoại xác nhận đóng tin tuyển dụng thủ công (PUBLISHED -> CLOSED).
 * Lưu ý BR-JOB-15: Không hỗ trợ mở lại tin đã đóng trong P0.
 */
export function CloseJobConfirmDialog({
  open,
  job,
  isCompanySuspended,
  isClosing,
  activeApplicantCount = null,
  error,
  onClose,
  onConfirm,
}: CloseJobConfirmDialogProps): ReactElement | null {
  if (!job) return null;

  return (
    <LifecycleDialogShell
      open={open}
      titleId="close-job-dialog-title"
      descriptionId="close-job-dialog-desc"
      isBusy={isClosing}
      onClose={onClose}
      header={
        <div className="shrink-0 bg-danger-600 px-5 py-5 text-white md:px-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-card border border-white/60 bg-surface text-danger-ink shadow-sm">
                <Archive className="h-5 w-5" aria-hidden="true" />
              </div>

              <div className="min-w-0">
                <p className="text-caption font-bold uppercase tracking-wider text-white/90">
                  Kết thúc đợt tuyển • Không thể hoàn tác
                </p>
                <h3
                  id="close-job-dialog-title"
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
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-button border border-white/30 bg-white/15 text-white transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-not-allowed disabled:opacity-50 md:h-9 md:w-9"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <p
            id="close-job-dialog-desc"
            className="mt-2.5 text-small leading-relaxed text-white/90"
          >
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
            data-dialog-initial-focus="true"
            disabled={isClosing}
            onClick={onClose}
            className="h-11 bg-surface px-4 text-small font-semibold md:h-10"
          >
            Giữ tin đang mở
          </Button>
          <Button
            type="button"
            variant="danger"
            size="md"
            disabled={isClosing}
            onClick={onConfirm}
            className="h-11 px-5 text-small font-semibold shadow-sm md:h-10"
          >
            {isClosing ? (
              <>
                <Loader2
                  className="h-4 w-4 shrink-0 animate-spin"
                  aria-hidden="true"
                />
                <span>Đang đóng tin...</span>
              </>
            ) : (
              <>
                <Archive className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error ? "Thử đóng tin lại" : "Xác nhận đóng tin"}</span>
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
            <Lock className="h-3.5 w-3.5 shrink-0 text-ink-2" aria-hidden="true" />
            <span>Đã đóng</span>
          </p>
        </div>
      </div>

      {/* 2. Thẻ tóm tắt Hồ sơ tin tuyển dụng */}
      <MiniJobDossierSummary job={job} />

      {/* 3. Trạng thái đang xử lý */}
      {isClosing && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2.5 rounded-card border border-info-border bg-info-bg px-3.5 py-3 text-caption font-medium text-info-ink"
        >
          <Loader2
            className="h-4 w-4 shrink-0 animate-spin"
            aria-hidden="true"
          />
          <span>
            Đang đóng tin tuyển dụng và gỡ khỏi danh sách hiển thị công khai...
          </span>
        </div>
      )}

      {/* 4. Trạng thái thất bại ngay trong hộp thoại */}
      {error && !isClosing && (
        <div
          role="alert"
          className="rounded-card border border-danger-border bg-danger-bg p-3.5 text-danger-ink"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="text-caption font-bold">
                Không thể đóng tin tuyển dụng
              </p>
              <p className="text-caption">{error.message}</p>
            </div>
          </div>
        </div>
      )}

      {/* 5. Cảnh báo không mở lại (BR-JOB-15) */}
      <div className="flex items-start gap-2.5 rounded-card border border-warning-border bg-warning-bg p-3.5 text-caption text-warning-ink">
        <AlertTriangle
          className="mt-0.5 h-4 w-4 shrink-0"
          aria-hidden="true"
        />
        <span className="text-ink">
          <strong className="font-semibold text-warning-ink">
            Lưu ý không thể mở lại:
          </strong>{" "}
          Phiên bản hiện tại không hỗ trợ mở lại tin đã đóng. Nếu cần tuyển đợt
          mới sau này, bạn vui lòng tạo bản nháp tin tuyển dụng mới.
        </span>
      </div>

      {/* 6. Trấn an về an toàn hồ sơ ứng viên đã nộp trong phễu Kanban */}
      <div className="flex items-start gap-2.5 rounded-card border border-brand-200 bg-brand-50 p-3.5 text-caption text-ink-2">
        <ShieldCheck
          className="mt-0.5 h-4 w-4 shrink-0 text-brand-text"
          aria-hidden="true"
        />
        <div className="space-y-1">
          <p className="font-semibold text-ink">
            {typeof activeApplicantCount === "number"
              ? `Hồ sơ đã nộp (${activeApplicantCount}) vẫn được giữ an toàn`
              : "Hồ sơ đã ứng tuyển vẫn được giữ an toàn"}
          </p>
          <p className="leading-relaxed">
            Toàn bộ hồ sơ và bản chụp CV mà sinh viên đã nộp trước khi đóng tin
            vẫn được bảo toàn nguyên vẹn trong{" "}
            <strong className="font-semibold text-ink">Phễu ứng viên</strong> để
            bạn tiếp tục sàng lọc, phỏng vấn và cập nhật kết quả.
          </p>
        </div>
      </div>

      {isCompanySuspended && (
        <p className="rounded-card border border-line bg-subtle p-3 text-caption text-ink-2">
          Dù tài khoản doanh nghiệp đang tạm ngưng tạo/sửa/gửi tin mới, bạn vẫn
          được phép chủ động đóng các tin đang ở trạng thái{" "}
          <strong className="font-semibold text-ink">Đang tuyển</strong> để dừng
          tiếp nhận hồ sơ.
        </p>
      )}
    </LifecycleDialogShell>
  );
}
