import { useEffect, useRef, type ReactElement } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  GitCompareArrows,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { JOB_STATUS_META } from "../constants/jobDisplay";
import type { JobStatus } from "../types";

export type JobLifecycleActionKind =
  | "submit"
  | "resubmit"
  | "close"
  | "approve"
  | "reject";

export type JobLifecycleFeedbackState =
  | {
      kind: "success";
      action: JobLifecycleActionKind;
      jobTitle: string;
      previousStatus: JobStatus;
      nextStatus: JobStatus;
      message: string;
      nextStepHint: string;
    }
  | {
      kind: "conflict";
      action: JobLifecycleActionKind;
      jobTitle: string;
      attemptedFromStatus: JobStatus;
      message: string;
    }
  | {
      kind: "error";
      action: JobLifecycleActionKind;
      jobTitle: string;
      message: string;
      ctaLabel?: string;
      ctaTo?: string;
    };

const ACTION_LABELS: Record<JobLifecycleActionKind, string> = {
  submit: "Gửi xét duyệt",
  resubmit: "Gửi duyệt lại",
  close: "Đóng tin tuyển dụng",
  approve: "Phê duyệt tin tuyển dụng",
  reject: "Từ chối tin tuyển dụng",
};

function StatusTransitionPill({
  status,
  emphasis = "normal",
}: {
  status: JobStatus;
  emphasis?: "normal" | "current";
}): ReactElement {
  const meta = JOB_STATUS_META[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-pill border px-2.5 py-0.5 text-caption font-semibold ${
        emphasis === "current"
          ? "border-line-strong bg-surface text-ink shadow-sm"
          : "border-line bg-canvas text-ink-2"
      }`}
    >
      <span
        aria-hidden="true"
        className={`h-2 w-2 shrink-0 rounded-pill ${meta.dotClass}`}
      />
      <span>{meta.label}</span>
    </span>
  );
}

export interface JobLifecycleFeedbackBannerProps {
  feedback: JobLifecycleFeedbackState | null;
  /** Trạng thái thực tế mới nhất của tin sau khi tự động refetch */
  syncedCurrentStatus?: JobStatus;
  isSyncing?: boolean;
  onSyncNow?: () => void;
  onDismiss: () => void;
}

/**
 * JobLifecycleFeedbackBanner — Khối phản hồi trạng thái vòng đời tin tuyển dụng:
 * - Thành công (`success`): hiển thị bước chuyển trạng thái trực quan + hướng dẫn bước tiếp theo.
 * - Xung đột trạng thái (`conflict` — HTTP 409): giải thích rõ tin đã đổi trạng thái đồng thời,
 *   đối chiếu [Trạng thái lúc thao tác] -> [Trạng thái hiện tại sau khi đồng bộ] và nút Làm mới.
 * - Thất bại (`error` — HTTP 400/403/mạng): thông báo nguyên nhân + liên kết khắc phục.
 */
export function JobLifecycleFeedbackBanner({
  feedback,
  syncedCurrentStatus,
  isSyncing = false,
  onSyncNow,
  onDismiss,
}: JobLifecycleFeedbackBannerProps): ReactElement | null {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!feedback || feedback.kind === "success" || !containerRef.current) {
      return;
    }
    containerRef.current.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
    containerRef.current.focus({ preventScroll: true });
  }, [feedback]);

  if (!feedback) return null;

  if (feedback.kind === "success") {
    return (
      <div
        ref={containerRef}
        tabIndex={-1}
        role="status"
        aria-live="polite"
        className="rounded-panel border border-success-border border-l-4 border-l-sage bg-success-bg p-4 text-success-ink shadow-sm focus:outline-none focus:ring-2 focus:ring-focus focus:ring-offset-2 md:p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-success-ink"
              aria-hidden="true"
            />
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-body font-bold text-ink">
                  {ACTION_LABELS[feedback.action]} thành công
                </h2>
                <div className="inline-flex flex-wrap items-center gap-1.5">
                  <StatusTransitionPill status={feedback.previousStatus} />
                  <ArrowRight
                    className="h-3.5 w-3.5 shrink-0 text-ink-3"
                    aria-hidden="true"
                  />
                  <StatusTransitionPill
                    status={feedback.nextStatus}
                    emphasis="current"
                  />
                </div>
              </div>

              <p className="text-small text-ink">{feedback.message}</p>
              <p className="text-caption text-ink-2">{feedback.nextStepHint}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Đóng thông báo thành công"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-button text-ink-2 transition-colors hover:bg-surface hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  if (feedback.kind === "conflict") {
    const hasDifferentSyncedStatus =
      syncedCurrentStatus !== undefined &&
      syncedCurrentStatus !== feedback.attemptedFromStatus;

    return (
      <div
        ref={containerRef}
        tabIndex={-1}
        role="alert"
        className="rounded-panel border border-warning-border border-l-4 border-l-sand bg-warning-bg p-4 text-warning-ink shadow-sm focus:outline-none focus:ring-2 focus:ring-focus focus:ring-offset-2 md:p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-card border border-warning-border bg-surface text-warning-ink">
              <GitCompareArrows className="h-5 w-5" aria-hidden="true" />
            </div>

            <div className="min-w-0 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-body font-bold text-ink">
                  Xung đột trạng thái — Tin tuyển dụng đã được cập nhật trước đó
                </h2>
                <span className="inline-flex items-center whitespace-nowrap rounded-pill border border-warning-border bg-surface px-2 py-0.5 text-caption font-semibold text-warning-ink">
                  Thao tác: {ACTION_LABELS[feedback.action]}
                </span>
              </div>

              <p className="text-small text-ink">
                Không thể thực hiện <strong>{ACTION_LABELS[feedback.action].toLowerCase()}</strong>{" "}
                cho tin <strong className="font-semibold">“{feedback.jobTitle}”</strong>{" "}
                vì trạng thái trên máy chủ đã thay đổi (có thể do thẻ trình duyệt
                khác, đồng nghiệp cùng doanh nghiệp, cán bộ Career Center AGU
                vừa xử lý hoặc hệ thống tự động đóng tin hết hạn).
              </p>

              {/* Thanh đối chiếu trạng thái trước / sau đồng bộ */}
              <div className="flex flex-wrap items-center gap-2 rounded-card border border-warning-border bg-surface px-3.5 py-2.5 text-caption text-ink-2">
                <span className="font-medium text-ink-2">
                  Lúc bấm thao tác:
                </span>
                <StatusTransitionPill status={feedback.attemptedFromStatus} />

                <ArrowRight
                  className="h-3.5 w-3.5 shrink-0 text-ink-3"
                  aria-hidden="true"
                />

                <span className="font-medium text-ink-2">
                  Trạng thái hiện tại:
                </span>
                {isSyncing ? (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-brand-text">
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Đang đồng bộ mới nhất...</span>
                  </span>
                ) : syncedCurrentStatus ? (
                  <StatusTransitionPill
                    status={syncedCurrentStatus}
                    emphasis="current"
                  />
                ) : (
                  <span className="font-semibold text-ink">
                    Đã đồng bộ lại danh sách
                  </span>
                )}

                {!isSyncing && hasDifferentSyncedStatus && (
                  <span className="inline-flex items-center gap-1 text-caption font-semibold text-success-ink">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Giao diện đã cập nhật theo trạng thái mới</span>
                  </span>
                )}
              </div>

              <p className="text-caption text-ink-2">
                Chi tiết từ máy chủ: {feedback.message}
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {onSyncNow && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isSyncing}
                    onClick={onSyncNow}
                    className="bg-surface"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`}
                      aria-hidden="true"
                    />
                    <span>
                      {isSyncing ? "Đang làm mới..." : "Đồng bộ lại dữ liệu"}
                    </span>
                  </Button>
                )}

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onDismiss}
                  className="text-ink hover:bg-surface"
                >
                  <span>Đã hiểu</span>
                </Button>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Đóng cảnh báo xung đột trạng thái"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-button text-ink-2 transition-colors hover:bg-surface hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      tabIndex={-1}
      role="alert"
      className="rounded-panel border border-danger-border border-l-4 border-l-danger-ink bg-danger-bg p-4 text-danger-ink shadow-sm focus:outline-none focus:ring-2 focus:ring-focus focus:ring-offset-2 md:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <AlertCircle
            className="mt-0.5 h-5 w-5 shrink-0 text-danger-ink"
            aria-hidden="true"
          />
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-body font-bold text-ink">
                {ACTION_LABELS[feedback.action]} không thành công
              </h2>
              <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-pill border border-danger-border bg-surface px-2 py-0.5 text-caption font-semibold text-danger-ink">
                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                <span>Chưa thay đổi trạng thái</span>
              </span>
            </div>

            <p className="text-small text-ink">{feedback.message}</p>

            {feedback.ctaLabel && feedback.ctaTo && (
              <div className="pt-0.5">
                <Link
                  to={feedback.ctaTo}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-button border border-danger-border bg-surface px-3 text-small font-semibold text-danger-ink transition-colors hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                >
                  <span>{feedback.ctaLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Đóng thông báo lỗi"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-button text-ink-2 transition-colors hover:bg-surface hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
