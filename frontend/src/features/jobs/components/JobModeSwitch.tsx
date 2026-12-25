import type { ReactElement } from "react";
import { Eye, PencilLine } from "lucide-react";

export interface JobModeSwitchProps {
  mode: "view" | "edit";
  appearance?: "hero" | "surface";
  onView: () => void;
  onEdit: () => void;
  editDisabled?: boolean;
  editDisabledReason?: string;
}

export function JobModeSwitch({
  mode,
  appearance = "surface",
  onView,
  onEdit,
  editDisabled = false,
  editDisabledReason,
}: JobModeSwitchProps): ReactElement {
  const buttonClass =
    "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-button px-3 text-small font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus";
  const heroAppearance = appearance === "hero";

  return (
    <div
      role="group"
      aria-label="Chuyển chế độ tin tuyển dụng"
      className={`inline-flex shrink-0 items-center gap-1 rounded-card border p-1 ${
        heroAppearance
          ? "border-white/25 bg-white/10"
          : "border-brand-100 bg-brand-50"
      }`}
    >
      <span className="sr-only" aria-live="polite">
        Bạn đang ở chế độ {mode === "view" ? "xem" : "chỉnh sửa"}.
      </span>
      <button
        type="button"
        aria-current={mode === "view" ? "page" : undefined}
        onClick={onView}
        className={`${buttonClass} ${
          mode === "view"
            ? heroAppearance
              ? "bg-surface text-[var(--c-signature-hero-from)] shadow-sm"
              : "bg-surface text-ink shadow-sm"
            : heroAppearance
              ? "text-white/85 hover:bg-white/10 hover:text-white"
              : "text-ink-2 hover:bg-surface hover:text-ink"
        }`}
      >
        <Eye className="h-4 w-4" aria-hidden="true" />
        <span>Xem</span>
      </button>
      <button
        type="button"
        aria-current={mode === "edit" ? "page" : undefined}
        aria-label={
          editDisabled && editDisabledReason
            ? `Chỉnh sửa đang khóa: ${editDisabledReason}`
            : undefined
        }
        title={editDisabledReason}
        disabled={editDisabled}
        onClick={onEdit}
        className={`${buttonClass} ${
          mode === "edit"
            ? heroAppearance
              ? "bg-sand text-[var(--c-signature-hero-from)] shadow-sm"
              : "bg-warning-bg text-warning-ink shadow-sm"
            : heroAppearance
              ? "text-white/85 hover:bg-white/10 hover:text-white"
              : "text-ink-2 hover:bg-surface hover:text-ink"
        } disabled:cursor-not-allowed disabled:opacity-50`}
      >
        <PencilLine className="h-4 w-4" aria-hidden="true" />
        <span>Chỉnh sửa</span>
      </button>
    </div>
  );
}
