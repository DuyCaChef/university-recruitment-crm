import type { ReactElement } from "react";
import { Bell, BellOff, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/shared/lib/cn";
import type { UserRole } from "@/shared/types/common.types";
import { useHeaderPopover } from "./headerRoutes";

export interface NotificationPopoverProps {
  role: UserRole;
  unreadCount?: number;
}

function getNotificationsRoute(role: UserRole): string | null {
  if (role === "STUDENT") return "/student/notifications";
  if (role === "EMPLOYER") return "/employer/notifications";
  return null;
}

/**
 * Chuông thông báo kèm popover danh sách cập nhật trên Header.
 * Ở Bước 1 hiển thị trạng thái rỗng sạch sẽ và chỉ hiện badge đếm khi có unreadCount > 0.
 */
export function NotificationPopover({
  role,
  unreadCount = 0,
}: NotificationPopoverProps): ReactElement {
  const { isOpen, toggle, close, containerRef } = useHeaderPopover();
  const notificationsRoute = getNotificationsRoute(role);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-label={
          unreadCount > 0
            ? `Thông báo (${unreadCount} chưa đọc)`
            : "Thông báo"
        }
        title="Thông báo"
        className={cn(
          "relative inline-flex h-9 w-9 items-center justify-center rounded-button border transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sand",
          isOpen
            ? "border-sand bg-white text-brand-700 shadow-sm"
            : "border-white/20 bg-white/10 text-white hover:border-sand/80 hover:bg-white/20",
        )}
      >
        <Bell className="h-5 w-5" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-pill bg-sand px-1 text-[10px] font-bold leading-none text-[var(--c-signature-hero-from)] ring-2 ring-[var(--c-signature-hero-from)] tabular-nums">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Hộp thông báo"
          className="absolute right-0 top-full z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-panel border border-line bg-surface text-ink shadow-lg"
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="text-body font-bold text-ink">Thông báo</h2>
            {unreadCount > 0 && (
              <span className="rounded-pill bg-brand-100 px-2 py-0.5 text-caption font-semibold text-brand-700 tabular-nums">
                {unreadCount} mới
              </span>
            )}
          </div>

          <div className="flex flex-col items-center gap-2 px-5 py-8 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-card border border-line bg-canvas text-ink-3">
              <BellOff className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="text-small font-semibold text-ink">
              Chưa có thông báo mới
            </p>
            <p className="text-caption leading-relaxed text-ink-3">
              Các thông báo về kết quả thẩm định, ứng tuyển và lịch phỏng vấn
              sẽ hiển thị tại đây.
            </p>
          </div>

          {notificationsRoute && (
            <div className="border-t border-line px-4 py-2.5">
              <Link
                to={notificationsRoute}
                onClick={close}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-button py-1.5 text-caption font-semibold text-brand-text transition-colors hover:bg-brand-200 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <span>Xem tất cả thông báo</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
