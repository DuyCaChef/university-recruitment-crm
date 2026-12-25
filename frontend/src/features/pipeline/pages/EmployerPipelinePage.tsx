import { type ReactElement } from "react";
import {
  Bell,
  Briefcase,
  Calendar,
  Kanban,
  LayoutDashboard,
  Lock,
  Plus,
  type LucideIcon,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { useMyCompany } from "@/features/companies/hooks/useCompanyQueries";
import { usePermission } from "@/shared/hooks/usePermission";
import { cn } from "@/shared/lib/cn";

interface WorkspacePlaceholderMeta {
  title: string;
  subtitle: string;
  cardTitle: string;
  cardDescription: string;
  icon: LucideIcon;
  showKanbanPreview: boolean;
}

function resolvePlaceholderMeta(pathname: string): WorkspacePlaceholderMeta {
  if (pathname.startsWith("/employer/dashboard")) {
    return {
      title: "Bảng điều khiển doanh nghiệp",
      subtitle:
        "Tổng quan số liệu tin tuyển dụng, hồ sơ ứng tuyển và lịch phỏng vấn",
      cardTitle: "Khung Bảng điều khiển (UI Placeholder)",
      cardDescription:
        "Trang tổng quan doanh nghiệp sẽ được kết nối dữ liệu thống kê ở phân hệ Dashboard. Hiện bạn có thể quản lý trực tiếp các vị trí tuyển dụng tại mục Tin tuyển dụng.",
      icon: LayoutDashboard,
      showKanbanPreview: false,
    };
  }

  if (pathname.startsWith("/employer/interviews")) {
    return {
      title: "Lịch phỏng vấn ứng viên",
      subtitle: "Theo dõi và điều phối các buổi phỏng vấn với sinh viên AGU",
      cardTitle: "Khung Lịch phỏng vấn (UI Placeholder)",
      cardDescription:
        "Phân hệ quản lý lịch phỏng vấn sẽ được tích hợp ở Sprint tiếp theo sau khi hoàn thiện luồng ứng tuyển và phễu Kanban.",
      icon: Calendar,
      showKanbanPreview: false,
    };
  }

  if (pathname.startsWith("/employer/notifications")) {
    return {
      title: "Thông báo của doanh nghiệp",
      subtitle:
        "Cập nhật kết quả thẩm định pháp nhân, xét duyệt tin và hồ sơ ứng tuyển mới",
      cardTitle: "Khung Hộp thư thông báo (UI Placeholder)",
      cardDescription:
        "Danh sách thông báo thời gian thực của doanh nghiệp sẽ được kết nối với Notification API ở phân hệ Thông báo.",
      icon: Bell,
      showKanbanPreview: false,
    };
  }

  return {
    title: "Phễu ứng viên (Kanban Pipeline)",
    subtitle: "Quản lý quy trình tuyển dụng theo từng bước xét duyệt hồ sơ",
    cardTitle: "Bảng Kanban Pipeline (UI Placeholder)",
    cardDescription:
      "Khung giao diện EmployerPipelinePage (role=EMPLOYER) đã tích hợp kiểm tra trạng thái xác thực doanh nghiệp qua useMyCompany(). Bảng kéo-thả Kanban 6 cột sẽ được kết nối API ở Module 09.",
    icon: Kanban,
    showKanbanPreview: true,
  };
}

/**
 * EmployerPipelinePage — Khung UI Placeholder cho Phễu ứng viên Kanban
 * (và các route Employer chờ triển khai ở Sprint sau: Dashboard, Interviews, Notifications).
 * Đã tách hoàn toàn khỏi /employer/jobs (nay do EmployerJobsPage đảm nhiệm) và đồng bộ
 * kiểm tra Onboarding Gate thực tế qua useMyCompany().
 */
export default function EmployerPipelinePage(): ReactElement {
  const location = useLocation();
  const navigate = useNavigate();
  const { data: company, isPending } = useMyCompany();
  const canCreatePermission = usePermission("JOB_CREATE");

  const isApproved = company?.verificationStatus === "APPROVED";
  const canCreateJob = !isPending && isApproved && canCreatePermission;
  const displayState = company?.displayVerificationState;
  const meta = resolvePlaceholderMeta(location.pathname);
  const Icon = meta.icon;

  const lockHint = isPending
    ? "Đang kiểm tra trạng thái xác thực doanh nghiệp..."
    : !canCreatePermission
      ? "Tài khoản không có quyền tạo tin tuyển dụng (JOB_CREATE)."
      : displayState === "NOT_SUBMITTED"
        ? "Doanh nghiệp chưa gửi yêu cầu xét duyệt. Vui lòng hoàn thiện hồ sơ và gửi xét duyệt tại trang Hồ sơ công ty."
        : displayState === "PENDING_REVIEW"
          ? "Hồ sơ doanh nghiệp đang chờ Career Center AGU thẩm định. Thao tác tạo tin tuyển dụng tạm thời bị khóa."
          : displayState === "REJECTED"
            ? "Hồ sơ doanh nghiệp chưa đạt yêu cầu xác thực (REJECTED). Vui lòng chỉnh sửa hồ sơ và nộp lại."
            : displayState === "SUSPENDED"
              ? "Tài khoản doanh nghiệp đang tạm ngưng hoạt động (SUSPENDED). Không thể tạo hoặc đăng tin tuyển dụng mới."
              : "Chỉ doanh nghiệp đã được Career Center AGU xác thực (APPROVED) mới có thể tạo và đăng tin tuyển dụng mới.";

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-h1 text-ink">{meta.title}</h1>
          <p className="mt-1 text-body text-ink-2">{meta.subtitle}</p>
        </div>

        <div className="flex flex-col items-start gap-1.5 md:items-end">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link to="/employer/jobs">
              <Button
                type="button"
                variant="outline"
                size="md"
                className="bg-surface"
              >
                <Briefcase className="h-4 w-4" aria-hidden="true" />
                <span>Quản lý tin tuyển dụng</span>
              </Button>
            </Link>

            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={!canCreateJob}
              title={!canCreateJob ? lockHint : "Tạo tin tuyển dụng mới"}
              aria-describedby={
                !canCreateJob ? "employer-job-lock-note" : undefined
              }
              onClick={() => navigate("/employer/jobs/new")}
            >
              {canCreateJob ? (
                <Plus className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Lock className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Tạo tin tuyển dụng mới</span>
            </Button>
          </div>

          {!isApproved && (
            <p
              id="employer-job-lock-note"
              className="text-small text-ink-2 md:text-right"
            >
              {isPending ? (
                "Đang đồng bộ trạng thái xác thực doanh nghiệp..."
              ) : (
                <>
                  Tạm khóa tạo tin cho đến khi doanh nghiệp đạt trạng thái{" "}
                  <strong className="font-semibold text-ink">APPROVED</strong>.{" "}
                  <Link
                    to={
                      displayState === "NOT_SUBMITTED" ||
                      displayState === "REJECTED"
                        ? "/employer/profile"
                        : "/employer/verification-status"
                    }
                    className="font-semibold text-brand-text hover:underline"
                  >
                    {displayState === "NOT_SUBMITTED" ||
                    displayState === "REJECTED"
                      ? "Đi tới Hồ sơ công ty"
                      : "Xem trạng thái xác thực"}
                  </Link>
                </>
              )}
            </p>
          )}
        </div>
      </div>

      <div className="rounded-card border border-line bg-surface p-6 shadow-sm">
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-pill bg-brand-50">
            <Icon className="h-7 w-7 text-brand-600" aria-hidden="true" />
          </div>
          <h2 className="text-h3 text-ink">{meta.cardTitle}</h2>
          <p className="max-w-md text-small text-ink-2">
            {meta.cardDescription}
          </p>
        </div>

        {/* Pipeline stages preview chỉ hiển thị tại /employer/pipeline */}
        {meta.showKanbanPreview && (
          <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 desktop:grid-cols-6">
            {[
              "Đã nộp",
              "Xem xét",
              "Sàng lọc",
              "Phỏng vấn",
              "Nhận đề nghị",
              "Trúng tuyển",
            ].map((stage, i) => (
              <div
                key={stage}
                className={cn(
                  "rounded-card border border-line bg-subtle p-3 text-center",
                  i === 0 && "border-l-4 border-l-mist-ink",
                  i === 1 && "border-l-4 border-l-sand",
                  i === 2 && "border-l-4 border-l-brand-400",
                  i === 3 && "border-l-4 border-l-brand-600",
                  i === 4 && "border-l-4 border-l-clay-600",
                  i === 5 && "border-l-4 border-l-sage",
                )}
              >
                <p className="text-caption font-semibold text-ink">{stage}</p>
                <p className="mt-1 text-h3 tabular-nums text-ink-2">0</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
