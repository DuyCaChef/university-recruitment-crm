import type { FocusEvent, ReactElement, ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info, Loader2, X } from "lucide-react";
import { cn } from "@/shared/lib/cn";

export type ToastKind = "success" | "error" | "info";

export interface ToastProps {
  kind: ToastKind;
  message: string;
  onDismiss: () => void;
  actionLabel?: string;
  actionIcon?: ReactNode;
  actionDisabled?: boolean;
  actionLoading?: boolean;
  onAction?: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  onFocusCapture?: () => void;
  onBlurCapture?: (event: FocusEvent<HTMLDivElement>) => void;
}

const TOAST_CONFIG: Record<
  ToastKind,
  {
    icon: typeof CheckCircle2;
    containerClass: string;
    iconClass: string;
    textClass: string;
  }
> = {
  success: {
    icon: CheckCircle2,
    containerClass: "border-success-border bg-surface",
    iconClass: "text-success-ink",
    textClass: "text-ink",
  },
  error: {
    icon: AlertCircle,
    containerClass: "border-danger-border bg-surface",
    iconClass: "text-danger-ink",
    textClass: "text-danger-ink",
  },
  info: {
    icon: Info,
    containerClass: "border-info-border bg-surface",
    iconClass: "text-info-ink",
    textClass: "text-ink",
  },
};

/**
 * Thông báo nổi góc dưới phải (desktop) / dưới giữa (mobile) theo DESIGN_SYSTEM.md §6.8.
 * Tự động chừa khoảng trống an toàn phía trên thanh điều hướng nổi mobile (bottom-24).
 */
export function Toast({
  kind,
  message,
  onDismiss,
  actionLabel,
  actionIcon,
  actionDisabled = false,
  actionLoading = false,
  onAction,
  onMouseEnter,
  onMouseLeave,
  onFocusCapture,
  onBlurCapture,
}: ToastProps): ReactElement {
  const config = TOAST_CONFIG[kind];
  const Icon = config.icon;

  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      aria-live={kind === "error" ? "assertive" : "polite"}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onFocusCapture={onFocusCapture}
      onBlurCapture={onBlurCapture}
      className={cn(
        "fixed bottom-24 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-start gap-3 rounded-card border px-4 py-3 shadow-lg",
        "md:bottom-6 md:left-auto md:right-6 md:w-auto md:min-w-[320px] md:max-w-md md:translate-x-0",
        config.containerClass,
      )}
    >
      <Icon
        className={cn("mt-0.5 h-5 w-5 shrink-0", config.iconClass)}
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1 space-y-2">
        <p className={cn("text-small font-medium", config.textClass)}>
          {message}
        </p>
        {actionLabel && onAction && (
          <button
            type="button"
            disabled={actionDisabled || actionLoading}
            onClick={onAction}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-button border border-brand-200 bg-brand-50 px-3 text-caption font-semibold text-brand-text transition-colors hover:border-brand-400 hover:bg-brand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-60 md:min-h-8 md:px-2.5"
          >
            {actionLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              actionIcon
            )}
            <span>{actionLabel}</span>
          </button>
        )}
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Đóng thông báo"
        className="-mr-1.5 -mt-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-button text-ink-2 transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus md:h-8 md:w-8"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
