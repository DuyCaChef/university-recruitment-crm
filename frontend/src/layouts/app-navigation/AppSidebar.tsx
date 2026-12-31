import type { ReactElement } from "react";
import { LogOut } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import type { NavItem } from "@/shared/constants/navigation";
import { cn } from "@/shared/lib/cn";
import { NavItemList } from "./NavItemList";

interface AppSidebarProps {
  navItems: NavItem[];
  roleLabel: string;
  brandTitle: string;
  brandSubtitle: string;
  userName: string;
  userAvatar?: string;
  userInitial: string;
  collapsed: boolean;
  onCollapse: () => void;
  onLogout: () => void;
}

export function AppSidebar({
  navItems,
  roleLabel,
  brandTitle,
  brandSubtitle,
  userName,
  userAvatar,
  userInitial,
  collapsed,
  onCollapse,
  onLogout,
}: AppSidebarProps): ReactElement {
  return (
    <>
      {/* Backdrop khi mở rộng Sidebar dạng overlay trên màn hình Tablet (768px–1024px) */}
      {!collapsed && (
        <div
          aria-hidden="true"
          onClick={onCollapse}
          className="fixed inset-0 z-[25] hidden bg-ink/25 backdrop-blur-[1px] md:block desktop:hidden"
        />
      )}

      <aside
        aria-label="Thanh điều hướng bên trái"
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden flex-col bg-gradient-to-b from-surface via-surface to-brand-50/40 transition-[width] duration-300 ease-out motion-reduce:transition-none md:flex",
          collapsed
            ? "w-[72px] shadow-sm"
            : "w-64 shadow-lg desktop:shadow-md",
        )}
      >
        <div
          className={cn(
            "flex h-16 shrink-0 items-center border-b border-r border-white/15 bg-hero-from",
            collapsed ? "justify-center px-3" : "px-5",
          )}
        >
          {collapsed ? (
            <BrandLogo
              size="md"
              subtitle={brandSubtitle}
              title={brandTitle}
              tone="inverse"
              variant="mark"
            />
          ) : (
            <BrandLogo
              size="md"
              subtitle={brandSubtitle}
              title={brandTitle}
              tone="inverse"
              variant="horizontal"
            />
          )}
        </div>

        <div className="flex min-h-0 flex-1 flex-col border-r border-line">
          <nav
            className="flex-1 space-y-1 overflow-y-auto px-3 py-5"
            aria-label="Điều hướng chính"
          >
            {!collapsed && !navItems.some((item) => item.section) && (
              <p className="mb-3 px-3 text-caption font-bold uppercase tracking-[0.16em] text-ink-3">
                Không gian làm việc
              </p>
            )}
            <NavItemList navItems={navItems} showLabel={!collapsed} />
          </nav>

          <div
            className={cn(
              "border-t border-line/80 p-3",
              collapsed ? "flex justify-center" : "space-y-3",
            )}
          >
            {!collapsed && (
              <div className="flex items-center gap-3 rounded-card border border-line/70 bg-canvas/70 p-2.5">
                {userAvatar ? (
                  <img
                    src={userAvatar}
                    alt={userName}
                    className="h-10 w-10 shrink-0 rounded-pill object-cover ring-2 ring-surface"
                  />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-gradient-to-br from-brand-100 to-mist-100 text-body font-bold text-brand-text ring-2 ring-surface">
                    {userInitial}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-small font-bold text-ink">
                    {userName}
                  </p>
                  <p className="mt-0.5 truncate text-caption text-ink-3">
                    {roleLabel}
                  </p>
                </div>
              </div>
            )}

            <div
              className={cn(
                "flex items-center",
                collapsed ? "flex-col gap-2" : "justify-between px-1",
              )}
            >
              <ThemeToggle
                variant="ghost"
                size="sm"
                className="min-h-[44px] min-w-[44px] transition-all duration-200 hover:-translate-y-0.5 hover:bg-brand-50 hover:text-brand-text focus-visible:ring-2 desktop:min-h-0 desktop:min-w-0"
              />
              <button
                type="button"
                onClick={() => void onLogout()}
                title="Đăng xuất"
                aria-label="Đăng xuất"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-button p-2 text-ink-2 transition-all duration-200 hover:-translate-y-0.5 hover:bg-danger-bg hover:text-danger-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus motion-reduce:transition-none desktop:min-h-0 desktop:min-w-0"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
