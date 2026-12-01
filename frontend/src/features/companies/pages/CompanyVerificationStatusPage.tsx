import { useState, type ReactElement } from "react";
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
  RefreshCw,
  Send,
  ShieldCheck,
} from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { extractApiErrorMessage } from "@/shared/lib/apiError";
import { cn } from "@/shared/lib/cn";
import { formatDateTime } from "@/shared/lib/formatDate";
import {
  useMyCompany,
  useSubmitCompanyVerification,
} from "../hooks/useCompanyQueries";
import type { DerivedVerificationDisplayState } from "../types";
import {
  DERIVED_VERIFICATION_UI,
  REQUEST_STATUS_META,
} from "../utils/verificationDisplay";

function renderStatusIcon(state: DerivedVerificationDisplayState): ReactElement {
  switch (state) {
    case "APPROVED":
      return <CheckCircle2 className="h-7 w-7" aria-hidden="true" />;
    case "REJECTED":
      return <AlertCircle className="h-7 w-7" aria-hidden="true" />;
    case "SUSPENDED":
      return <Ban className="h-7 w-7" aria-hidden="true" />;
    case "NOT_SUBMITTED":
    case "PENDING_REVIEW":
    default:
      return <Clock className="h-7 w-7" aria-hidden="true" />;
  }
}

export default function CompanyVerificationStatusPage(): ReactElement {
  const { data: company, isPending, isError, error, refetch } = useMyCompany();
  const submitMutation = useSubmitCompanyVerification();
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (isPending) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <div className="h-24 animate-pulse rounded-panel border border-line bg-surface" />
        <div className="h-64 animate-pulse rounded-panel border border-line bg-surface" />
      </div>
    );
  }

  if (isError || !company) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Alert variant="danger" title="Không thể tải trạng thái xác thực">
          {extractApiErrorMessage(
            error,
            "Không thể đồng bộ trạng thái xác thực doanh nghiệp từ máy chủ.",
          )}
        </Alert>
        <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          <span>Thử lại</span>
        </Button>
      </div>
    );
  }

  const state = company.displayVerificationState;
  const config = DERIVED_VERIFICATION_UI[state];
  const isResubmit = state === "REJECTED";

  const handleQuickSubmit = (): void => {
    setActionNotice(null);
    setActionError(null);
    submitMutation.mutate(undefined, {
      onSuccess: (res) => {
        setActionNotice(
          res.isResubmit
            ? "Đã nộp lại hồ sơ xét duyệt thành công."
            : "Đã gửi yêu cầu xét duyệt tới Career Center AGU.",
        );
      },
      onError: (err) => {
        setActionError(
          extractApiErrorMessage(
            err,
            "Không thể gửi yêu cầu xét duyệt. Vui lòng thử lại.",
          ),
        );
      },
    });
  };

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
        <Badge variant={config.badgeVariant} className="w-fit px-3 py-1">
          {company.displayVerificationLabel || config.badgeLabel}
        </Badge>
      </div>

      {actionNotice && (
        <Alert variant="success" title="Thành công">
          {actionNotice}
        </Alert>
      )}
      {actionError && (
        <Alert variant="danger" title="Thao tác thất bại">
          {actionError}
        </Alert>
      )}

      {/* Thẻ trạng thái chính */}
      <section
        aria-label="Thông tin trạng thái xác thực doanh nghiệp"
        className="rounded-panel border border-line bg-surface p-6 shadow-sm md:p-8"
      >
        <div className="flex flex-col gap-5 md:flex-row md:items-start">
          <div
            className={cn(
              "flex h-14 w-14 shrink-0 items-center justify-center rounded-card border",
              state === "APPROVED" &&
                "border-success-border bg-success-bg text-success-ink",
              (state === "NOT_SUBMITTED" || state === "PENDING_REVIEW") &&
                "border-warning-border bg-warning-bg text-warning-ink",
              (state === "REJECTED" || state === "SUSPENDED") &&
                "border-danger-border bg-danger-bg text-danger-ink",
            )}
          >
            {renderStatusIcon(state)}
          </div>

          <div className="flex-1 space-y-3">
            <div className="space-y-1.5">
              <h2 className="text-h3 font-bold text-ink">{config.title}</h2>
              <p className="text-small leading-relaxed text-ink-2">
                {config.description}
              </p>
            </div>

            {state === "REJECTED" && (
              <Alert variant="danger" title="Lý do từ chối từ Career Center">
                <p className="text-small font-medium leading-relaxed text-danger-ink">
                  {company.latestRejectionReason ??
                    "Chưa có ghi chú lý do chi tiết. Vui lòng rà soát lại thông tin pháp nhân và nộp lại hồ sơ."}
                </p>
              </Alert>
            )}

            {/* Tóm tắt thông tin doanh nghiệp đồng bộ từ CSDL */}
            <div className="grid grid-cols-1 gap-3 pt-2 md:grid-cols-3">
              <div className="flex items-start gap-2.5 rounded-card border border-line bg-subtle p-3.5">
                {company.logoUrl ? (
                  <img
                    src={company.logoUrl}
                    alt={`Logo ${company.name}`}
                    className="h-8 w-8 shrink-0 rounded-xs object-cover"
                  />
                ) : (
                  <Building2
                    className="mt-0.5 h-4 w-4 shrink-0 text-brand-600"
                    aria-hidden="true"
                  />
                )}
                <div className="min-w-0">
                  <p className="text-caption text-ink-3">Doanh nghiệp</p>
                  <p className="truncate text-small font-semibold text-ink">
                    {company.name}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-card border border-line bg-subtle p-3.5">
                <Mail
                  className="mt-0.5 h-4 w-4 shrink-0 text-brand-600"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-caption text-ink-3">Email doanh nghiệp</p>
                  <p className="truncate text-small font-semibold text-ink">
                    {company.email}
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
                    {company.taxCode ?? "Chưa cập nhật"}
                  </p>
                </div>
              </div>
            </div>

            {/* Nhóm nút hành động */}
            <div className="flex flex-wrap items-center gap-3 pt-3">
              {company.canSubmit && (
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  isLoading={submitMutation.isPending}
                  onClick={handleQuickSubmit}
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {isResubmit ? "Nộp lại hồ sơ" : "Gửi yêu cầu xét duyệt"}
                  </span>
                </Button>
              )}

              <Link to="/employer/profile">
                <Button
                  type="button"
                  variant={company.canSubmit ? "outline" : "primary"}
                  size="md"
                >
                  <FileEdit className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {company.canEditProfile
                      ? "Cập nhật hồ sơ doanh nghiệp"
                      : "Xem hồ sơ doanh nghiệp"}
                  </span>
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

      {/* Lịch sử xét duyệt tóm tắt */}
      {company.verificationRequests.length > 0 && (
        <section
          aria-label="Lịch sử gửi xét duyệt"
          className="rounded-card border border-line bg-surface p-6 shadow-sm"
        >
          <h3 className="mb-3 text-body font-bold text-ink">
            Lịch sử yêu cầu xét duyệt ({company.verificationRequests.length})
          </h3>
          <div className="space-y-2.5">
            {company.verificationRequests.map((req, index) => {
              const attemptNumber = company.verificationRequests.length - index;
              const meta = REQUEST_STATUS_META[req.status];

              return (
                <div
                  key={req.id}
                  className="flex flex-col gap-2 rounded-card border border-line bg-subtle/60 p-3.5 md:flex-row md:items-center md:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-ink">
                        Lần #{attemptNumber}
                      </span>
                      <Badge variant={meta.variant}>{meta.label}</Badge>
                      <span className="text-xs text-ink-3 tabular-nums">
                        Gửi lúc {formatDateTime(req.createdAt)}
                      </span>
                    </div>
                    {req.reason && (
                      <p className="text-xs font-medium text-danger-ink">
                        Lý do: {req.reason}
                      </p>
                    )}
                  </div>
                  <div className="text-xs text-ink-3 tabular-nums">
                    {req.reviewedAt
                      ? `Duyệt lúc ${formatDateTime(req.reviewedAt)}`
                      : "Đang chờ xử lý"}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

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
              Bước 1 • Hoàn thiện &amp; Gửi hồ sơ
            </span>
            <p className="mt-1 text-small text-ink-2">
              Doanh nghiệp cập nhật tên pháp nhân, email, mã số thuế, logo và
              bấm &ldquo;Gửi yêu cầu xét duyệt&rdquo;.
            </p>
          </div>

          <div className="rounded-card border border-line bg-subtle p-4">
            <span className="text-caption font-bold uppercase text-brand-600">
              Bước 2 • Career Center thẩm định
            </span>
            <p className="mt-1 text-small text-ink-2">
              Cán bộ Trung tâm Hướng nghiệp AGU kiểm tra hồ sơ và quyết định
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
