import { useEffect, useId, useRef, useState, type ReactElement } from "react";
import { Info, Lock } from "lucide-react";
import { cn } from "@/shared/lib/cn";

export interface LockedEditButtonProps {
  label: string;
  lockReason: string | null;
  className?: string;
  iconClassName?: string;
}

interface PopoverCoords {
  top: number;
  left: number;
  openUp: boolean;
}

/**
 * Nút trạng thái khóa chỉnh sửa vẫn focus được bằng bàn phím (`aria-disabled="true"`)
 * và mở popover giải thích lý do khi hover, focus hoặc chạm trên mobile/tablet.
 */
export function LockedEditButton({
  label,
  lockReason,
  className,
  iconClassName = "h-3.5 w-3.5 shrink-0",
}: LockedEditButtonProps): ReactElement {
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [coords, setCoords] = useState<PopoverCoords | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const tooltipId = useId();
  const reasonText =
    lockReason?.trim() || "Hiện chưa thể chỉnh sửa tin tuyển dụng này.";

  const computeAndOpen = (shouldPin = false): void => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const width = 260;
    const estimatedHeight = 88;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp =
      spaceBelow < estimatedHeight + 12 && rect.top > estimatedHeight;
    const left = Math.max(
      8,
      Math.min(rect.right - width, window.innerWidth - width - 8),
    );
    setCoords({
      top: openUp ? rect.top - 8 : rect.bottom + 8,
      left,
      openUp,
    });
    setOpen(true);
    if (shouldPin) setPinned(true);
  };

  const close = (): void => {
    setOpen(false);
    setPinned(false);
  };

  useEffect(() => {
    if (!open) return;

    const handleOutside = (event: MouseEvent): void => {
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      close();
    };
    const handleKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.stopPropagation();
        close();
        triggerRef.current?.focus();
      }
    };
    const handleScroll = (): void => close();

    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKey);
    window.addEventListener("scroll", handleScroll, true);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKey);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-disabled="true"
        aria-expanded={open}
        aria-describedby={open ? tooltipId : undefined}
        aria-label={`${label} (đang khóa)`}
        onClick={() => (pinned ? close() : computeAndOpen(true))}
        onMouseEnter={() => {
          if (!open) computeAndOpen(false);
        }}
        onMouseLeave={() => {
          if (!pinned) setOpen(false);
        }}
        onFocus={() => {
          if (!open) computeAndOpen(false);
        }}
        onBlur={() => {
          if (!pinned) setOpen(false);
        }}
        className={cn(
          "inline-flex cursor-not-allowed items-center gap-1.5 rounded-button border border-line bg-subtle font-medium text-ink-2 opacity-90 transition-colors hover:border-line-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
          className,
        )}
      >
        <Lock className={iconClassName} aria-hidden="true" />
        <span>{label}</span>
      </button>

      {open && coords && (
        <div
          ref={popoverRef}
          id={tooltipId}
          role="tooltip"
          style={{
            top: coords.top,
            left: coords.left,
            transform: coords.openUp ? "translateY(-100%)" : undefined,
          }}
          className="fixed z-40 w-[260px] rounded-card border border-line bg-surface p-3 text-left text-caption text-ink shadow-lg"
        >
          <div className="flex items-start gap-2">
            <Info
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-text"
              aria-hidden="true"
            />
            <div className="space-y-0.5">
              <p className="font-semibold text-ink">{label} đang tạm khóa</p>
              <p className="leading-relaxed text-ink-2">{reasonText}</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
