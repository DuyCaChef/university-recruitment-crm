import { type ReactElement } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Ban,
  Building2,
  CheckCircle2,
  Clock,
  FileEdit,
  Hash,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge, type BadgeProps } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import type { CompanyVerificationStatus } from "@/features/auth/types";
import {
  getEmployerVerificationInfo,
  getStoredUser,
} from "@/features/auth/utils/authSession";
import { cn } from "@/shared/lib/cn";

interface VerificationViewConfig {
  badgeLabel: string;
  badgeVariant: NonNullable<BadgeProps["variant"]>;
  title: string;
  description: string;
  iconBgClass: string;
  iconColorClass: string;
  canRecruit: boolean;
}

const VERIFICATION_VIEW_CONFIG: Record<
  CompanyVerificationStatus,
  VerificationViewConfig
> = {
  PENDING: {
    badgeLabel: "Chờ xác thực (PENDING)",
    badgeVariant: "warning",
    title: "Hồ sơ doanh nghiệp đang chờ xác thực",
    description:
      "Hồ sơ pháp nhân của bạn đã được ghi nhận và đang chờ Trung tâm Hướng nghiệp & Hỗ trợ Sinh viên AGU (Career Center) thẩm định. Bạn vẫn có thể xem và cập nhật hồ sơ doanh nghiệp, nhưng chức năng tạo và đăng tin tuyển dụng tạm thời bị khóa.",
    iconBgClass: "bg-warning-bg border border-warning-border",
    iconColorClass: "text-warning-ink",
    canRecruit: false,
  },
  REJECTED: {
    badgeLabel: "Chưa đạt yêu cầu (REJECTED)",
    badgeVariant: "danger",
    title: "Hồ sơ chưa đạt yêu cầu xác thực",
    description:
      "Career Center đã xem xét và từ chối yêu cầu xác thực doanh nghiệp hiện tại. Vui lòng kiểm tra lý do từ chối bên dưới, cập nhật lại thông tin hồ sơ doanh nghiệp và gửi xét duyệt lại.",
    iconBgClass: "bg-danger-bg border border-danger-border",
    iconColorClass: "text-danger-ink",
    canRecruit: false,
  },
  SUSPENDED: {
    badgeLabel: "Tạm ngưng (SUSPENDED)",
    badgeVariant: "danger",
    title: "Tài khoản tuyển dụng đang tạm ngưng hoạt động",
    description:
      "Hoạt động tuyển dụng của doanh nghiệp hiện đang bị tạm ngưng theo quy định của Nhà trường. Các dữ liệu và lịch sử tuyển dụng trước đây vẫn được bảo toàn. Vui lòng liên hệ Career Center AGU để được hỗ trợ kiểm tra.",
    iconBgClass: "bg-danger-bg border border-danger-border",
    iconColorClass: "text-danger-ink",
    canRecruit: false,
  },
  APPROVED: {
    badgeLabel: "Đã xác thực (APPROVED)",
    badgeVariant: "success",
    title: "Doanh nghiệp đã được xác thực",
    description:
      "Hồ sơ pháp nhân của doanh nghiệp đã được Career Center AGU phê duyệt chính thức. Toàn bộ chức năng tạo, gửi duyệt tin tuyển dụng và điều phối ứng viên đã được mở khóa.",
    iconBgClass: "bg-success-bg border border-success-border",
    iconColorClass: "text-success-ink",
    canRecruit: true,
  },
};

function renderStatusIcon(status: CompanyVerificationStatus): ReactElement {
  switch (status) {
    case "APPROVED":
      return <CheckCircle2 className="h-7 w-7" aria-hidden="true" />;
    case "REJECTED":
      return <AlertCircle className="h-7 w-7" aria-hidden="true" />;
    case "SUSPENDED":
      return <Ban className="h-7 w-7" aria-hidden="true" />;
    case "PENDING":
    default:
      return <Clock className="h-7 w-7" aria-hidden="true" />;
  }
}

export default function CompanyVerificationStatusPage(): ReactElement {
  const user = getStoredUser();
  const { verificationStatus, rejectionReason, companyName, taxCode } =
    getEmployerVerificationInfo(user);

  const effectiveStatus: CompanyVerificationStatus =
    verificationStatus ?? "PENDING";
  const isFallbackStatus = verificationStatus === null;
  const config = VERIFICATION_VIEW_CONFIG[effectiveStatus];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-h2 font-bold text-ink">
            Trạng thái xác thực doanh nghiệp
          </h1>
          <p className="mt-1 text-small text-ink-2">
            Theo dõi tiến độ thẩm định pháp nhân và điều kiện mở khóa quyền tuyển
            dụng tại AGU
          </p>
        </div>
        <Badge variant={config.badgeVariant} className="w-fit py-1 px-3">
          {config.badgeLabel}
        </Badge>
      </div>

      {/* Thẻ trạng thái chính */}
      <section
        aria-label="Thông tin trạng thái xác thực doanh nghiệp"
        className="rounded-panel border border-line bg-surface p-6 shadow-sm md:p-8"
      >
        <div className="flex flex-col gap-5 md:flex-row md:items-start">
          <div
            className={cn(
              "flex h-14 w-14 shrink-0 items-center justify-center rounded-card",
              config.iconBgClass,
              config.iconColorClass,
            )}
          >
            {renderStatusIcon(effectiveStatus)}
          </div>

          <div className="flex-1 space-y-3">
            <div className="space-y-1.5">
              <h2 className="text-h3 font-bold text-ink">{config.title}</h2>
              <p className="text-small leading-relaxed text-ink-2">
                {config.description}
              </p>
            </div>

            {isFallbackStatus && (
              <Alert variant="info" title="Thông tin đồng bộ từ phiên đăng nhập">
                Phiên đăng nhập hiện tại chưa đính kèm dữ liệu hồ sơ công ty chi
                tiết. Hệ thống tạm hiển thị trạng thái mặc định là{" "}
                <strong>Chờ xác thực (PENDING)</strong> và giữ khóa thao tác tạo
                tin tuyển dụng cho đến khi trạng thái được xác nhận là{" "}
                <strong>APPROVED</strong>.
              </Alert>
            )}

            {effectiveStatus === "REJECTED" && (
              <Alert
                variant="danger"
                title="Lý do từ chối từ Career Center"
              >
                {rejectionReason ? (
                  <p className="text-small font-medium leading-relaxed text-danger-ink">
                    {rejectionReason}
                  </p>
                ) : (
                  <p className="text-small leading-relaxed text-danger-ink">
                    Chưa có ghi chú lý do chi tiết trong phiên hiện tại. Vui
                    lòng kiểm tra lại thông tin pháp nhân, mã số thuế, email liên
                    hệ hoặc liên hệ trực tiếp Career Center AGU để được hướng
                    dẫn.
                  </p>
                )}
              </Alert>
            )}

            {/* Tóm tắt thông tin doanh nghiệp trong session */}
            <div className="grid grid-cols-1 gap-3 pt-2 md:grid-cols-3">
              <div className="flex items-start gap-2.5 rounded-card border border-line bg-subtle p-3.5">
                <Building2
                  className="mt-0.5 h-4 w-4 shrink-0 text-brand-600"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-caption text-ink-3">Doanh nghiệp</p>
                  <p className="truncate text-small font-semibold text-ink">
                    {companyName ?? "Hồ sơ doanh nghiệp đối tác"}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-card border border-line bg-subtle p-3.5">
                <Mail
                  className="mt-0.5 h-4 w-4 shrink-0 text-brand-600"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-caption text-ink-3">Tài khoản đăng nhập</p>
                  <p className="truncate text-small font-semibold text-ink">
                    {user?.email ?? "—"}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-card border border-line bg-subtle p-3.5">
                <Hash
                  className="mt-0.5 h-4 w-4 shrink-0 text-brand-600"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-caption text-ink-3">Mã số thuế</p>
                  <p className="truncate font-mono text-small font-semibold text-ink">
                    {taxCode ?? "Chưa cập nhật"}
                  </p>
                </div>
              </div>
            </div>

            {/* Nhóm nút hành động */}
            <div className="flex flex-wrap items-center gap-3 pt-3">
              <Link to="/employer/profile">
                <Button type="button" variant="primary" size="md">
                  <FileEdit className="h-4 w-4" aria-hidden="true" />
                  <span>Cập nhật hồ sơ doanh nghiệp</span>
                </Button>
              </Link>

              <Link to="/employer/jobs">
                <Button type="button" variant="outline" size="md">
                  <span>
                    {config.canRecruit
                      ? "Đi tới Tin tuyển dụng"
                      : "Xem không gian tuyển dụng"}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Quy trình thẩm định pháp nhân */}
      <section
        aria-label="Quy trình xác thực doanh nghiệp"
        className="rounded-card border border-line bg-surface p-6 shadow-sm"
      >
        <div className="mb-4 flex items-center gap-2">
          <ShieldCheck
            className="h-5 w-5 text-brand-600"
            aria-hidden="true"
          />
          <h3 className="text-body font-bold text-ink">
            Quy trình thẩm định &amp; Mở khóa tuyển dụng
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="rounded-card border border-line bg-subtle p-4">
            <span className="text-caption font-bold uppercase text-brand-600">
              Bước 1 • Hoàn thiện hồ sơ
            </span>
            <p className="mt-1 text-small text-ink-2">
              Doanh nghiệp khai báo đầy đủ tên pháp nhân, email liên hệ, mã số
              thuế (nếu có) và thông tin người đại diện.
            </p>
          </div>

          <div className="rounded-card border border-line bg-subtle p-4">
            <span className="text-caption font-bold uppercase text-brand-600">
              Bước 2 • Career Center thẩm định
            </span>
            <p className="mt-1 text-small text-ink-2">
              Cán bộ Trung tâm Hướng nghiệp AGU kiểm tra thông tin và quyết định
              Phê duyệt (APPROVED) hoặc Từ chối kèm lý do (REJECTED).
            </p>
          </div>

          <div className="rounded-card border border-line bg-subtle p-4">
            <span className="text-caption font-bold uppercase text-brand-600">
              Bước 3 • Kích hoạt tuyển dụng
            </span>
            <p className="mt-1 text-small text-ink-2">
              Khi đạt trạng thái <strong>APPROVED</strong>, doanh nghiệp được
              mở khóa quyền tạo tin tuyển dụng và điều phối ứng viên trên Kanban.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
