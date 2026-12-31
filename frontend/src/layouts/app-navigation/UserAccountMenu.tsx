import type { ReactElement } from "react";
import {
  ChevronDown,
  ChevronRight,
  LogOut,
  Moon,
  Sun,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui";
import { getStoredUser } from "@/features/auth/utils/authSession";
import { COMPANY_STATUS } from "@/shared/constants/statusBadges";
import { useTheme } from "@/shared/hooks/useTheme";
import { cn } from "@/shared/lib/cn";
import type { CompanyVerificationStatus } from "@/features/auth/types";
import type { UserRole } from "@/shared/types/common.types";
import { getHeaderAccountLinks, useHeaderPopover } from "./headerRoutes";

export interface UserAccountMenuProps {
  role: UserRole;
  roleLabel: string;
  userName: string;
  userAvatar?: string;
  userInitial: string;
  verificationStatus?: CompanyVerificationStatus | null;
  onLogout: () => Promise<void> | void;
}

/**
 * Menu tài khoản ở góc phải Header: hiển thị vai trò, lối tắt hồ sơ, đổi theme và đăng xuất.
 */
export function UserAccountMenu({
  role,
  roleLabel,
  userName,
  userAvatar,
  userInitial,
  verificationStatus,
  onLogout,
}: UserAccountMenuProps): ReactElement {
  const { isOpen, toggle, close, containerRef } = useHeaderPopover();
  const { isDark, toggleTheme } = useTheme();
  const storedUser = getStoredUser();
  const accountLinks = getHeaderAccountLinks(role);
  const employerStatusConfig =
    role === "EMPLOYER" && verificationStatus
      ? COMPANY_STATUS[verificationStatus]
      : null;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-label="Mở menu tài khoản"
        className={cn(
          "inline-flex items-center gap-2 rounded-button border px-1.5 py-1 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sand desktop:px-2.5 desktop:py-1.5",
          isOpen
            ? "border-sand bg-white/20 text-white shadow-sm"
            : "border-white/20 bg-white/10 text-white hover:border-sand/80 hover:bg-white/20",
        )}
      >
        {userAvatar ? (
          <img
            src={userAvatar}
            alt={userName}
            className={cn(
              "h-7 w-7 shrink-0 rounded-pill ring-2 ring-sand/70 md:h-8 md:w-8",
              role === "EMPLOYER"
                ? "bg-white object-contain p-0.5"
                : "object-cover",
            )}
          />
        ) : (
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-pill bg-sand text-small font-bold text-hero-from ring-2 ring-white/30 md:h-8 md:w-8">
            {userInitial}
          </div>
        )}

        <div className="hidden min-w-0 text-left desktop:block">
          <p className="max-w-[240px] truncate text-small font-semibold leading-tight text-white">
            {userName}
          </p>
          <p className="truncate text-caption font-medium leading-tight text-sand">
            {roleLabel}
          </p>
        </div>

        <ChevronDown
          className={cn(
            "hidden h-4 w-4 shrink-0 text-white/80 transition-transform duration-150 md:block",
            isOpen && "rotate-180 text-sand",
          )}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label="Tùy chọn tài khoản"
          className="absolute right-0 top-full z-40 mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-panel border border-line bg-surface p-2 text-ink shadow-lg"
        >
          {/* Thẻ tóm tắt tài khoản */}
          <div className="rounded-card border border-line bg-canvas/70 px-3 py-2.5">
            <p className="truncate text-small font-bold text-ink">{userName}</p>
            {storedUser?.email && (
              <p className="mt-0.5 truncate text-caption text-ink-2">
                {storedUser.email}
              </p>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <Badge variant="brand">{roleLabel}</Badge>
              {employerStatusConfig && (
                <Badge variant={employerStatusConfig.variant}>
                  {employerStatusConfig.label}
                </Badge>
              )}
            </div>
          </div>

          {/* Điều hướng nhanh theo vai trò */}
          {accountLinks.length > 0 && (
            <div className="my-1.5 space-y-0.5 border-b border-line pb-1.5">
              {accountLinks.map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  role="menuitem"
                  onClick={close}
                  className="group flex items-center justify-between rounded-button px-3 py-2 text-small font-medium text-ink transition-colors hover:bg-brand-200 hover:text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                >
                  <span>{link.label}</span>
                  <ChevronRight
                    className="h-3.5 w-3.5 text-ink-3 group-hover:text-brand-text"
                    aria-hidden="true"
                  />
                </Link>
              ))}
            </div>
          )}

          {/* Giao diện Sáng / Tối */}
          <button
            type="button"
            role="menuitem"
            onClick={toggleTheme}
            className="group flex w-full items-center justify-between rounded-button px-3 py-2 text-small font-medium text-ink transition-colors hover:bg-brand-200 hover:text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <span className="inline-flex items-center gap-2">
              {isDark ? (
                <Sun className="h-4 w-4 text-ink-2" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-ink-2" aria-hidden="true" />
              )}
              <span>Giao diện</span>
            </span>
            <span className="rounded-pill border border-line bg-canvas px-2 py-0.5 text-caption font-semibold text-ink-2 group-hover:text-brand-text">
              {isDark ? "Tối" : "Sáng"}
            </span>
          </button>

          {/* Đăng xuất */}
          <div className="mt-1.5 border-t border-line pt-1.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                close();
                void onLogout();
              }}
              className="flex w-full items-center gap-2 rounded-button px-3 py-2 text-small font-semibold text-danger-ink transition-colors hover:bg-danger-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
