import { useState, type ReactElement } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  Ban,
  Building2,
  Check,
  Clock,
  FileEdit,
  Hash,
  History,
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
      return <BadgeCheck className="h-7 w-7" aria-hidden="true" />;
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
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void refetch()}
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          <span>Thử lại</span>
        </Button>
      </div>
    );
  }

  const state = company.displayVerificationState;
  const config = DERIVED_VERIFICATION_UI[state];
  const isApproved = state === "APPROVED";
  const isResubmit = state === "REJECTED";
  const approvedAt =
    company.verificationRequests.find((req) => req.status === "APPROVED")
      ?.reviewedAt ?? null;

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

  const stepStates = {
    step1Done: state !== "NOT_SUBMITTED",
    step2Done: state === "APPROVED",
    step2Active: state === "PENDING_REVIEW",
    step2Rejected: state === "REJECTED",
    step3Done: state === "APPROVED",
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header trang */}
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-pill border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-caption font-semibold text-brand-700">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thẩm định pháp nhân AGU</span>
          </span>
          <h1 className="mt-2 text-h1 text-ink">
            Trạng thái xác thực doanh nghiệp
          </h1>
          <p className="mt-1 text-small text-ink-2">
            Theo dõi tiến độ thẩm định pháp nhân và điều kiện mở khóa quyền tuyển
            dụng tại AGU
          </p>
        </div>

        <Badge
          variant={config.badgeVariant}
          className="w-fit px-3 py-1 shadow-sm"
        >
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

      {/* Thẻ trạng thái chính mang dấu ấn AGU */}
      <section
        aria-label="Thông tin trạng thái xác thực doanh nghiệp"
        className={cn(
          "relative overflow-hidden rounded-panel border p-6 shadow-sm md:p-7",
          isApproved
            ? "agu-signature-hero border-brand-700/20 text-white shadow-md"
            : state === "NOT_SUBMITTED" || state === "PENDING_REVIEW"
              ? "border-warning-border bg-warning-bg/75"
              : "border-danger-border bg-danger-bg/75",
        )}
      >
        <div className="flex flex-col gap-5 md:flex-row md:items-start">
          <div
            className={cn(
              "flex h-13 w-13 shrink-0 items-center justify-center rounded-card",
              isApproved
                ? "bg-sand/15 text-sand"
                : state === "NOT_SUBMITTED" || state === "PENDING_REVIEW"
                  ? "border border-warning-border bg-surface text-warning-ink shadow-sm"
                  : "border border-danger-border bg-surface text-danger-ink shadow-sm",
            )}
          >
            {renderStatusIcon(state)}
          </div>

          <div className="flex-1 space-y-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2
                  className={cn(
                    "text-h3 font-bold",
                    isApproved ? "text-white" : "text-ink",
                  )}
                >
                  {config.title}
                </h2>
                {config.canRecruit && (
                  <span className="inline-flex items-center gap-1 rounded-pill bg-sand/20 px-2.5 py-0.5 text-caption font-semibold text-sand">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Đã mở khóa tuyển dụng</span>
                  </span>
                )}
              </div>
              <p
                className={cn(
                  "text-small leading-relaxed",
                  isApproved ? "text-white/85" : "text-ink-2",
                )}
              >
                {config.description}
              </p>
              {isApproved && approvedAt && (
                <p className="inline-flex items-center gap-1.5 pt-0.5 text-caption font-medium text-white/75 tabular-nums">
                  <Clock className="h-3.5 w-3.5 text-sand" aria-hidden="true" />
                  <span>Phê duyệt chính thức lúc {formatDateTime(approvedAt)}</span>
                </p>
              )}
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
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div
                className={cn(
                  "flex items-center gap-3 rounded-card border p-3.5",
                  isApproved
                    ? "border-white/15 bg-white/10"
                    : "border-line bg-surface/90",
                )}
              >
                {company.logoUrl ? (
                  <img
                    src={company.logoUrl}
                    alt={`Logo ${company.name}`}
                    className={cn(
                      "h-9 w-9 shrink-0 rounded-xs object-cover",
                      isApproved && "ring-1 ring-white/25",
                    )}
                  />
                ) : (
                  <div
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-xs",
                      isApproved
                        ? "bg-white/15 text-sand"
                        : "bg-brand-50 text-brand-600",
                    )}
                  >
                    <Building2 className="h-4 w-4" aria-hidden="true" />
                  </div>
                )}
                <div className="min-w-0">
                  <p
                    className={cn(
                      "text-caption",
                      isApproved ? "text-white/70" : "text-ink-3",
                    )}
                  >
                    Doanh nghiệp
                  </p>
                  <p
                    className={cn(
                      "truncate text-small font-semibold",
                      isApproved ? "text-white" : "text-ink",
                    )}
                    title={company.name}
                  >
                    {company.name}
                  </p>
                </div>
              </div>

              <div
                className={cn(
                  "flex items-center gap-3 rounded-card border p-3.5",
                  isApproved
                    ? "border-white/15 bg-white/10"
                    : "border-line bg-surface/90",
                )}
              >
                <Mail
                  className={cn(
                    "h-4.5 w-4.5 shrink-0",
                    isApproved ? "text-sand" : "text-brand-600",
                  )}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p
                    className={cn(
                      "text-caption",
                      isApproved ? "text-white/70" : "text-ink-3",
                    )}
                  >
                    Email doanh nghiệp
                  </p>
                  <p
                    className={cn(
                      "truncate text-small font-semibold",
                      isApproved ? "text-white" : "text-ink",
                    )}
                    title={company.email}
                  >
                    {company.email}
                  </p>
                </div>
              </div>

              <div
                className={cn(
                  "flex items-center gap-3 rounded-card border p-3.5",
                  isApproved
                    ? "border-white/15 bg-white/10"
                    : "border-line bg-surface/90",
                )}
              >
                <Hash
                  className={cn(
                    "h-4.5 w-4.5 shrink-0",
                    isApproved ? "text-sand" : "text-brand-600",
                  )}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p
                    className={cn(
                      "text-caption",
                      isApproved ? "text-white/70" : "text-ink-3",
                    )}
                  >
                    Mã số thuế
                  </p>
                  <p
                    className={cn(
                      "truncate text-mono font-mono font-semibold",
                      isApproved ? "text-white" : "text-ink",
                    )}
                  >
                    {company.taxCode ?? "Chưa cập nhật"}
                  </p>
                </div>
              </div>
            </div>

            {/* Nhóm nút hành động */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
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
                  size="sm"
                  className={
                    isApproved
                      ? "h-10 bg-sand px-4 text-small text-[var(--c-signature-hero-from)] shadow-sm hover:bg-sand-100 hover:text-[var(--c-signature-hero-from)] active:bg-sand"
                      : !company.canSubmit
                        ? "h-10 px-4 text-small"
                        : "h-10 bg-surface px-4 text-small"
                  }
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
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className={
                    isApproved
                      ? "h-10 border-white/30 bg-white/10 px-4 text-small text-white hover:border-white/50 hover:bg-white/20"
                      : "h-10 bg-surface px-4 text-small"
                  }
                >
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
          className="rounded-panel border border-line bg-surface p-6 shadow-sm"
        >
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <History className="h-5 w-5 text-brand-600" aria-hidden="true" />
              <h3 className="text-h3 font-bold text-ink">
                Lịch sử yêu cầu xét duyệt
              </h3>
            </div>
            <span className="rounded-pill border border-line bg-subtle px-2.5 py-0.5 text-caption font-semibold text-ink-2 tabular-nums">
              {company.verificationRequests.length} lần gửi
            </span>
          </div>

          <div className="space-y-2.5">
            {company.verificationRequests.map((req, index) => {
              const attemptNumber = company.verificationRequests.length - index;
              const meta = REQUEST_STATUS_META[req.status];

              return (
                <div
                  key={req.id}
                  className="flex flex-col gap-2 rounded-card border border-line bg-subtle/50 p-3.5 md:flex-row md:items-center md:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-caption font-bold text-ink tabular-nums">
                        Lần #{attemptNumber}
                      </span>
                      <Badge
                        variant={meta.variant}
                        icon={
                          <span
                            className={cn(
                              "h-1.5 w-1.5 shrink-0 rounded-full",
                              meta.dotClass,
                            )}
                            aria-hidden="true"
                          />
                        }
                      >
                        {meta.label}
                      </Badge>
                      <span className="text-caption text-ink-3 tabular-nums">
                        Gửi lúc {formatDateTime(req.createdAt)}
                      </span>
                    </div>
                    {req.reason && (
                      <p className="text-small font-medium text-danger-ink">
                        Lý do: {req.reason}
                      </p>
                    )}
                  </div>
                  <div className="text-caption font-medium text-ink-2 tabular-nums">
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

      {/* Quy trình thẩm định pháp nhân (gắn trạng thái tiến độ thực tế) */}
      <section
        aria-label="Quy trình xác thực doanh nghiệp"
        className="rounded-panel border border-line bg-surface p-6 shadow-sm"
      >
        <div className="mb-4 flex items-center gap-2">
          <ShieldCheck
            className="h-5 w-5 text-brand-600"
            aria-hidden="true"
          />
          <h3 className="text-h3 font-bold text-ink">
            Quy trình thẩm định &amp; Mở khóa tuyển dụng
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div
            className={cn(
              "rounded-card border p-4 transition-colors",
              stepStates.step1Done
                ? "border-success-border/70 bg-success-bg/40"
                : "border-brand-300 bg-brand-50/60",
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={cn(
                  "text-caption font-bold uppercase",
                  stepStates.step1Done ? "text-success-ink" : "text-brand-700",
                )}
              >
                Bước 1 • Hoàn thiện &amp; Gửi hồ sơ
              </span>
              {stepStates.step1Done && (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-success-bg text-success-ink">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              )}
            </div>
            <p className="mt-1.5 text-small text-ink-2">
              Doanh nghiệp cập nhật tên pháp nhân, email, mã số thuế, logo và
              bấm &ldquo;Gửi yêu cầu xét duyệt&rdquo;.
            </p>
          </div>

          <div
            className={cn(
              "rounded-card border p-4 transition-colors",
              stepStates.step2Done
                ? "border-success-border/70 bg-success-bg/40"
                : stepStates.step2Active
                  ? "border-warning-border bg-warning-bg/50"
                  : stepStates.step2Rejected
                    ? "border-danger-border bg-danger-bg/50"
                    : "border-line bg-subtle/60",
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={cn(
                  "text-caption font-bold uppercase",
                  stepStates.step2Done
                    ? "text-success-ink"
                    : stepStates.step2Active
                      ? "text-warning-ink"
                      : stepStates.step2Rejected
                        ? "text-danger-ink"
                        : "text-ink-3",
                )}
              >
                Bước 2 • Career Center thẩm định
              </span>
              {stepStates.step2Done && (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-success-bg text-success-ink">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              )}
            </div>
            <p className="mt-1.5 text-small text-ink-2">
              Cán bộ Trung tâm Hướng nghiệp AGU kiểm tra hồ sơ và quyết định
              Phê duyệt hoặc Từ chối kèm lý do.
            </p>
          </div>

          <div
            className={cn(
              "rounded-card border p-4 transition-colors",
              stepStates.step3Done
                ? "border-success-border/70 bg-success-bg/40"
                : "border-line bg-subtle/60",
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={cn(
                  "text-caption font-bold uppercase",
                  stepStates.step3Done ? "text-success-ink" : "text-ink-3",
                )}
              >
                Bước 3 • Kích hoạt tuyển dụng
              </span>
              {stepStates.step3Done && (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-success-bg text-success-ink">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              )}
            </div>
            <p className="mt-1.5 text-small text-ink-2">
              Khi đạt trạng thái <strong>ĐÃ ĐƯỢC PHÊ DUYỆT</strong>, doanh nghiệp
              được mở khóa quyền tạo tin tuyển dụng và điều phối ứng viên trên
              Kanban.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
