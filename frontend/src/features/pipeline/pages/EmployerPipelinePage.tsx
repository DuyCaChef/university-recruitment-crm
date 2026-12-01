import { type ReactElement } from "react";
import { Kanban, Lock, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { useMyCompany } from "@/features/companies/hooks/useCompanyQueries";
import { cn } from "@/shared/lib/cn";

/**
 * EmployerPipelinePage — Bảng Kanban quản lý phễu ứng viên.
 */
export default function EmployerPipelinePage(): ReactElement {
  const { data: company, isPending } = useMyCompany();
  const isApproved = company?.verificationStatus === "APPROVED";
  const displayState = company?.displayVerificationState;

  const lockHint = isPending
    ? "Đang kiểm tra trạng thái xác thực doanh nghiệp..."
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
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-h2 font-bold text-ink">
            Phễu ứng viên (Kanban Pipeline)
          </h1>
          <p className="mt-1 text-sm text-ink-2">
            Quản lý quy trình tuyển dụng theo từng bước xét duyệt
          </p>
        </div>

        <div className="flex flex-col items-start gap-1.5 md:items-end">
          <Button
            type="button"
            variant="primary"
            size="md"
            disabled={!isApproved}
            title={!isApproved ? lockHint : "Tạo tin tuyển dụng mới"}
            aria-describedby={!isApproved ? "employer-job-lock-note" : undefined}
          >
            {isApproved ? (
              <Plus className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Lock className="h-4 w-4" aria-hidden="true" />
            )}
            <span>Tạo tin tuyển dụng mới</span>
          </Button>
          {!isApproved && (
            <p
              id="employer-job-lock-note"
              className="text-xs text-ink-2 md:text-right"
            >
              {isPending
                ? "Đang đồng bộ trạng thái xác thực doanh nghiệp..."
                : (
                  <>
                    Tạm khóa cho đến khi doanh nghiệp đạt trạng thái{" "}
                    <strong className="text-ink">APPROVED</strong>.{" "}
                    <Link
                      to={
                        displayState === "NOT_SUBMITTED" ||
                        displayState === "REJECTED"
                          ? "/employer/profile"
                          : "/pending-approval"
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
            <Kanban className="h-7 w-7 text-brand-600" aria-hidden="true" />
          </div>
          <h3 className="font-bold text-ink">Bảng Kanban Pipeline</h3>
          <p className="max-w-sm text-sm text-ink-2">
            Khung giao diện EmployerPipelinePage với AppLayout (role=EMPLOYER).
            Kanban 6 cột sẽ được tích hợp khi kết nối API.
          </p>
        </div>

        {/* Pipeline stages preview */}
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 desktop:grid-cols-6">
          {["Đã nộp", "Xem xét", "Sàng lọc", "Phỏng vấn", "Nhận đề nghị", "Trúng tuyển"].map(
            (stage, i) => (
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
                <p className="text-xs font-semibold text-ink">{stage}</p>
                <p className="mt-1 text-lg font-bold text-ink-2 tabular-nums">0</p>
              </div>
            ),
          )}
        </div>
      </div>
    </div>
  );
}
