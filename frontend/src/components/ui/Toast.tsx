import type { ReactElement } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/shared/lib/cn";

export type ToastKind = "success" | "error" | "info";

export interface ToastProps {
  kind: ToastKind;
  message: string;
  onDismiss: () => void;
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
 */
export function Toast({
  kind,
  message,
  onDismiss,
}: ToastProps): ReactElement {
  const config = TOAST_CONFIG[kind];
  const Icon = config.icon;

  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      aria-live="polite"
      className={cn(
        "fixed bottom-20 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-start gap-3 rounded-card border px-4 py-3 shadow-lg",
        "md:bottom-6 md:left-auto md:right-6 md:w-auto md:min-w-[300px] md:translate-x-0",
        config.containerClass,
      )}
    >
      <Icon
        className={cn("mt-0.5 h-5 w-5 shrink-0", config.iconClass)}
        aria-hidden="true"
      />
      <p className={cn("min-w-0 flex-1 text-small font-medium", config.textClass)}>
        {message}
      </p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Đóng thông báo"
        className="-mr-1 -mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-button text-ink-3 transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
