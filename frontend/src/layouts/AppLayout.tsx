import { useEffect, useState, type ReactElement } from "react";
import { AlertCircle, AlertTriangle, ArrowRight } from "lucide-react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AppHeader } from "@/layouts/app-navigation/AppHeader";
import { AppSidebar } from "@/layouts/app-navigation/AppSidebar";
import { MobileNavigation } from "@/layouts/app-navigation/MobileNavigation";
import { logout } from "@/features/auth/api/authApi";
import { useMyCompany } from "@/features/companies/hooks/useCompanyQueries";
import { studentProfileApi } from "@/features/students/api/studentProfileApi";
import { NAV_ITEMS, ROLE_LABEL } from "@/shared/constants/navigation";
import { cn } from "@/shared/lib/cn";
import type { UserRole } from "@/shared/types/common.types";

interface AppLayoutProps {
  role?: UserRole;
  userName?: string;
  userAvatar?: string;
}

const SIDEBAR_STORAGE_KEY = "agu_sidebar_collapsed";

function getInitialSidebarCollapsed(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
    if (saved === "true") return true;
    if (saved === "false") return false;
  } catch {
    // Ignore storage errors (private mode / restricted context)
  }
  // Mặc định mở rộng trên desktop (>= 1025px), thu gọn trên tablet để tránh mở overlay sẵn
  return window.innerWidth < 1025;
}

export function AppLayout({
  role = "STUDENT",
  userName = "Người dùng",
  userAvatar,
}: AppLayoutProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(
    getInitialSidebarCollapsed,
  );
  const [drawerOpen, setDrawerOpen] = useState(false);

  const updateSidebarCollapsed = (
    updater: boolean | ((prev: boolean) => boolean),
  ): void => {
    setSidebarCollapsed((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "b") {
        const target = event.target as HTMLElement | null;
        if (target?.isContentEditable) return;
        event.preventDefault();
        updateSidebarCollapsed((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const navItems = NAV_ITEMS[role];
  const primaryItems = navItems.filter((item) => item.primary);
  const secondaryItems = navItems.filter((item) => !item.primary);
  const brandTitle = role === "EMPLOYER" ? "AGU PARTNER" : "AGU CAREER";
  const brandSubtitle =
    role === "EMPLOYER" ? "Cổng Doanh nghiệp" : ROLE_LABEL[role];

  const studentProfileQuery = useQuery({
    queryKey: ["student-profile"],
    queryFn: studentProfileApi.getProfile,
    enabled: role === "STUDENT",
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const employerCompanyQuery = useMyCompany({
    enabled: role === "EMPLOYER",
  });

  const studentProfile = studentProfileQuery.data;
  const employerCompany = employerCompanyQuery.data;

  const effectiveUserName =
    role === "STUDENT"
      ? studentProfile?.displayName?.trim() ||
        studentProfile?.fullName ||
        userName
      : role === "EMPLOYER"
        ? employerCompany?.name?.trim() || userName
        : userName;
  const effectiveUserAvatar =
    role === "STUDENT"
      ? (studentProfile?.avatarUrl ?? userAvatar)
      : role === "EMPLOYER"
        ? (employerCompany?.logoUrl ?? userAvatar)
        : userAvatar;
  const userInitial = (effectiveUserName.trim() || "U").charAt(0).toUpperCase();

  const handleLogout = async (): Promise<void> => {
    try {
      await logout();
    } finally {
      localStorage.removeItem("access_token");
      localStorage.removeItem("user_info");
      queryClient.clear();
      navigate("/login", { replace: true });
    }
  };

  const isVerificationPage =
    location.pathname === "/pending-approval" ||
    location.pathname === "/employer/verification-status";
  const hasPageOwnedOnboardingGate =
    location.pathname.startsWith("/employer/jobs");

  const displayVerificationState = employerCompany?.displayVerificationState ?? null;
  const verificationStatus = employerCompany?.verificationStatus ?? null;
  const rejectionReason = employerCompany?.latestRejectionReason ?? null;

  const renderEmployerVerificationBanner = (): ReactElement | null => {
    if (
      role !== "EMPLOYER" ||
      hasPageOwnedOnboardingGate ||
      !employerCompany ||
      verificationStatus === null ||
      verificationStatus === "APPROVED"
    ) {
      return null;
    }

    if (verificationStatus === "PENDING") {
      const isNotSubmitted = displayVerificationState === "NOT_SUBMITTED";
      return (
        <div
          role="status"
          className="mb-6 flex flex-col gap-3 rounded-card border border-warning-border bg-warning-bg px-4 py-3 text-small text-warning-ink md:flex-row md:items-center md:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold">
                {isNotSubmitted
                  ? "Hồ sơ doanh nghiệp chưa gửi yêu cầu xét duyệt."
                  : "Hồ sơ doanh nghiệp đang chờ Trung tâm Hướng nghiệp AGU xác thực."}
              </p>
              <p className="mt-0.5 text-small opacity-90">
                {isNotSubmitted
                  ? "Vui lòng hoàn thiện thông tin doanh nghiệp và gửi yêu cầu xét duyệt để mở khóa chức năng tạo và đăng tin tuyển dụng."
                  : "Bạn có thể theo dõi tiến độ xét duyệt; chức năng tạo và đăng tin tuyển dụng tạm thời bị khóa cho đến khi được phê duyệt."}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {isNotSubmitted && location.pathname !== "/employer/profile" && (
              <Link
                to="/employer/profile"
                className="inline-flex items-center gap-1 rounded-button bg-warning-ink px-3 py-1.5 text-small font-semibold text-surface transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <span>Gửi xét duyệt ngay</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            )}
            {!isVerificationPage && (
              <Link
                to="/pending-approval"
                className="inline-flex items-center gap-1.5 rounded-button border border-warning-border bg-surface px-3 py-1.5 text-small font-semibold text-warning-ink transition-colors hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <span>Xem trạng thái xác thực</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      );
    }

    if (verificationStatus === "REJECTED") {
      return (
        <div
          role="alert"
          className="mb-6 flex flex-col gap-3 rounded-card border border-danger-border bg-danger-bg px-4 py-3 text-small text-danger-ink md:flex-row md:items-center md:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold">
                Hồ sơ doanh nghiệp chưa đạt yêu cầu xác thực (REJECTED).
              </p>
              {rejectionReason ? (
                <p className="mt-0.5 text-small opacity-95">
                  <span className="font-semibold">Lý do từ chối:</span>{" "}
                  {rejectionReason}
                </p>
              ) : (
                <p className="mt-0.5 text-small opacity-90">
                  Vui lòng xem chi tiết và chỉnh sửa thông tin hồ sơ doanh
                  nghiệp để gửi xét duyệt lại.
                </p>
              )}
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {!isVerificationPage && (
              <Link
                to="/pending-approval"
                className="inline-flex items-center gap-1 rounded-button border border-danger-border bg-surface px-3 py-1.5 text-small font-semibold text-danger-ink transition-colors hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <span>Xem lý do</span>
              </Link>
            )}
            {location.pathname !== "/employer/profile" && (
              <Link
                to="/employer/profile"
                className="inline-flex items-center gap-1 rounded-button bg-danger-ink px-3 py-1.5 text-small font-semibold text-surface transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <span>Chỉnh sửa &amp; nộp lại</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      );
    }

    // Trạng thái SUSPENDED
    return (
      <div
        role="alert"
        className="mb-6 flex flex-col gap-3 rounded-card border border-danger-border bg-danger-bg px-4 py-3 text-small text-danger-ink md:flex-row md:items-center md:justify-between"
      >
        <div className="flex items-start gap-2.5">
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold">
              Tài khoản tuyển dụng của doanh nghiệp đang tạm ngưng hoạt động
              (SUSPENDED).
            </p>
            <p className="mt-0.5 text-small opacity-90">
              Chức năng tạo và đăng tin tuyển dụng mới tạm thời bị khóa. Vui
              lòng liên hệ Trung tâm Hướng nghiệp AGU để được hỗ trợ.
            </p>
          </div>
        </div>
        {!isVerificationPage && (
          <Link
            to="/pending-approval"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-button border border-danger-border bg-surface px-3 py-1.5 text-small font-semibold text-danger-ink transition-colors hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <span>Xem chi tiết</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        )}
      </div>
    );
  };

  return (
    <div className="flex min-h-dvh bg-canvas font-sans">
      <AppSidebar
        navItems={navItems}
        roleLabel={ROLE_LABEL[role]}
        brandTitle={brandTitle}
        brandSubtitle={brandSubtitle}
        userName={effectiveUserName}
        userAvatar={effectiveUserAvatar}
        userInitial={userInitial}
        collapsed={sidebarCollapsed}
        onCollapse={() => updateSidebarCollapsed(true)}
        onLogout={handleLogout}
      />

      <MobileNavigation
        navItems={navItems}
        primaryItems={primaryItems}
        secondaryItems={secondaryItems}
        brandTitle={brandTitle}
        brandSubtitle={brandSubtitle}
        drawerOpen={drawerOpen}
        onDrawerOpenChange={setDrawerOpen}
        onLogout={handleLogout}
      />

      <div
        className={cn(
          "flex min-w-0 flex-1 flex-col",
          "md:pl-[72px] desktop:transition-all desktop:duration-300 motion-reduce:transition-none",
          sidebarCollapsed ? "desktop:pl-[72px]" : "desktop:pl-64",
        )}
      >
        <AppHeader
          pathname={location.pathname}
          navItems={navItems}
          role={role}
          roleLabel={ROLE_LABEL[role]}
          userName={effectiveUserName}
          userAvatar={effectiveUserAvatar}
          userInitial={userInitial}
          verificationStatus={verificationStatus}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={() => updateSidebarCollapsed((prev) => !prev)}
          onOpenMobileDrawer={() => setDrawerOpen(true)}
          onLogout={handleLogout}
        />

        <main className="flex-1 p-4 pb-20 md:p-6 md:pb-6 desktop:p-8">
          {renderEmployerVerificationBanner()}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
