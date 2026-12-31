import { Fragment, type ReactElement, type ReactNode } from "react";
import {
  ArrowLeft,
  ChevronRight,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { Link } from "react-router-dom";
import type { CompanyVerificationStatus } from "@/features/auth/types";
import type { NavItem } from "@/shared/constants/navigation";
import { cn } from "@/shared/lib/cn";
import type { UserRole } from "@/shared/types/common.types";
import { resolveHeaderPageMeta } from "./headerRoutes";
import { NotificationPopover } from "./NotificationPopover";
import { UserAccountMenu } from "./UserAccountMenu";

export interface AppHeaderProps {
  pathname: string;
  navItems: NavItem[];
  role: UserRole;
  roleLabel: string;
  userName: string;
  userAvatar?: string;
  userInitial: string;
  verificationStatus?: CompanyVerificationStatus | null;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  onOpenMobileDrawer: () => void;
  onLogout: () => Promise<void> | void;
  rightActions?: ReactNode;
}

/**
 * Thanh Header chuẩn dùng chung cho toàn bộ AppLayout (Mobile, Tablet & Desktop).
 * Hỗ trợ toggle Sidebar, Breadcrumb đa cấp, nút Quay lại mobile, Thông báo và Menu tài khoản.
 */
export function AppHeader({
  pathname,
  navItems,
  role,
  roleLabel,
  userName,
  userAvatar,
  userInitial,
  verificationStatus,
  sidebarCollapsed,
  onToggleSidebar,
  onOpenMobileDrawer,
  onLogout,
  rightActions,
}: AppHeaderProps): ReactElement {
  const { title, breadcrumbs, backTo } = resolveHeaderPageMeta(
    pathname,
    navItems,
  );
  const hasBreadcrumbs = breadcrumbs.length > 0;

  return (
    <header className="agu-signature-hero sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-white/15 px-4 shadow-sm md:h-16 md:px-6">
      {/* Đường nhấn vàng cát mảnh ở mép dưới tạo chiều sâu thương hiệu AGU */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-transparent via-sand/60 to-transparent"
      />

      {/* Vùng trái: Điều khiển điều hướng + Breadcrumb + Tiêu đề trang */}
      <div className="flex min-w-0 flex-1 items-center gap-2.5 md:gap-3">
        {/* Mobile (< 768px): Nút Quay lại (nếu trang sâu) hoặc nút Mở menu */}
        <div className="shrink-0 md:hidden">
          {backTo ? (
            <Link
              to={backTo}
              aria-label="Quay lại trang trước"
              className="inline-flex h-11 w-11 items-center justify-center rounded-button border border-white/20 bg-white/10 text-white transition-all duration-150 hover:border-sand/70 hover:bg-white/20 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sand motion-reduce:transition-none"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : (
            <button
              type="button"
              onClick={onOpenMobileDrawer}
              aria-label="Mở menu điều hướng"
              className="inline-flex h-11 w-11 items-center justify-center rounded-button border border-white/20 bg-white/10 text-white transition-all duration-150 hover:border-sand/70 hover:bg-white/20 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sand motion-reduce:transition-none"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Tablet & Desktop (>= 768px): Nút Toggle Sidebar */}
        <div className="hidden shrink-0 items-center gap-3 md:flex">
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-expanded={!sidebarCollapsed}
            aria-label={
              sidebarCollapsed
                ? "Mở rộng thanh điều hướng"
                : "Thu gọn thanh điều hướng"
            }
            title={
              sidebarCollapsed
                ? "Mở rộng menu (Ctrl+B)"
                : "Thu gọn menu (Ctrl+B)"
            }
            className="inline-flex h-11 w-11 items-center justify-center rounded-button border border-white/20 bg-white/10 text-white transition-all duration-150 hover:border-sand/80 hover:bg-white/20 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sand motion-reduce:transition-none desktop:h-9 desktop:w-9"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <div className="h-5 w-px bg-white/20" aria-hidden="true" />
        </div>

        {/* Breadcrumb (trên md+) & Tiêu đề chính */}
        <div className="min-w-0 flex-1">
          {hasBreadcrumbs && (
            <nav
              aria-label="Breadcrumb"
              className="mb-0.5 hidden items-center gap-1 text-caption text-white/70 md:flex"
            >
              {breadcrumbs.map((crumb, index) => {
                const isLast = index === breadcrumbs.length - 1;
                return (
                  <Fragment key={`${crumb.label}-${index}`}>
                    {index > 0 && (
                      <ChevronRight
                        className="h-3 w-3 shrink-0 text-white/50"
                        aria-hidden="true"
                      />
                    )}
                    {crumb.to && !isLast ? (
                      <Link
                        to={crumb.to}
                        className="truncate transition-colors hover:text-white hover:underline"
                      >
                        {crumb.label}
                      </Link>
                    ) : (
                      <span
                        className={cn(
                          "truncate",
                          isLast && "font-semibold text-sand",
                        )}
                      >
                        {crumb.label}
                      </span>
                    )}
                  </Fragment>
                );
              })}
            </nav>
          )}

          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="hidden h-4 w-1 shrink-0 rounded-pill bg-sand md:block"
            />
            <p
              className={cn(
                "truncate font-bold leading-normal text-white",
                hasBreadcrumbs
                  ? "text-body md:text-body-lg"
                  : "text-body-lg md:text-h3",
              )}
              title={title}
            >
              {title}
            </p>
          </div>
        </div>
      </div>

      {/* Vùng phải: Slot hành động tùy chọn + Thông báo + Menu tài khoản */}
      <div className="flex shrink-0 items-center gap-2 md:gap-3">
        {rightActions}

        <NotificationPopover role={role} />

        <div
          className="hidden h-5 w-px bg-white/20 md:block"
          aria-hidden="true"
        />

        <UserAccountMenu
          role={role}
          roleLabel={roleLabel}
          userName={userName}
          userAvatar={userAvatar}
          userInitial={userInitial}
          verificationStatus={verificationStatus}
          onLogout={onLogout}
        />
      </div>
    </header>
  );
}
