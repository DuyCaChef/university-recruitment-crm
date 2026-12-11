import { useEffect, type ReactElement } from "react";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ExternalLink,
  Globe,
  Hash,
  History,
  Mail,
  MapPin,
  Phone,
  UserCheck,
  X,
  XCircle,
} from "lucide-react";
import { Alert, Badge, Button } from "@/components/ui";
import { extractApiErrorMessage } from "@/shared/lib/apiError";
import { cn } from "@/shared/lib/cn";
import { formatDateTime } from "@/shared/lib/formatDate";
import { useCompanyVerificationDetail } from "../hooks/useCompanyQueries";
import {
  DERIVED_VERIFICATION_UI,
  RELATIONSHIP_STATUS_LABELS,
  REQUEST_STATUS_META,
} from "../utils/verificationDisplay";

export interface CompanyVerificationDetailDrawerProps {
  companyId: string | null;
  onClose: () => void;
  onRequestApprove: (target: { companyId: string; companyName: string }) => void;
  onRequestReject: (target: { companyId: string; companyName: string }) => void;
}

export function CompanyVerificationDetailDrawer({
  companyId,
  onClose,
  onRequestApprove,
  onRequestReject,
}: CompanyVerificationDetailDrawerProps): ReactElement | null {
  const open = Boolean(companyId);
  const {
    data: detail,
    isPending,
    isError,
    error,
    refetch,
  } = useCompanyVerificationDetail(companyId);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const canDecide = Boolean(
    detail &&
      detail.company.verificationStatus === "PENDING" &&
      detail.verificationHistory.some((item) => item.status === "PENDING"),
  );

  const companyName = detail?.company.name ?? "Chi tiết hồ sơ doanh nghiệp";

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-ink/40 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Chi tiết hồ sơ xét duyệt doanh nghiệp"
        onClick={(event) => event.stopPropagation()}
        className="flex h-full w-full max-w-2xl flex-col border-l border-line bg-surface shadow-lg"
      >
        {/* Header Drawer */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-5 py-4 md:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {detail?.company.logoUrl ? (
              <img
                src={detail.company.logoUrl}
                alt={`Logo ${companyName}`}
                className="h-12 w-12 shrink-0 rounded-card border border-line object-cover"
              />
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-card border border-line bg-brand-50 text-brand-700">
                <Building2 className="h-6 w-6" aria-hidden="true" />
              </div>
            )}

            <div className="min-w-0">
              <h2 className="truncate text-h3 font-bold text-ink">
                {companyName}
              </h2>
              {detail && (
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <Badge
                    variant={
                      DERIVED_VERIFICATION_UI[
                        detail.company.displayVerificationState
                      ].badgeVariant
                    }
                  >
                    {detail.company.displayVerificationLabel}
                  </Badge>
                  <Badge variant="neutral">
                    {RELATIONSHIP_STATUS_LABELS[detail.company.relationshipStatus]}
                  </Badge>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng chi tiết hồ sơ"
            className="rounded-button p-1.5 text-ink-3 transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Nội dung cuộn */}
        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5 md:px-6">
          {isPending && (
            <div className="space-y-4">
              <div className="h-36 animate-pulse rounded-card border border-line bg-subtle" />
              <div className="h-28 animate-pulse rounded-card border border-line bg-subtle" />
              <div className="h-44 animate-pulse rounded-card border border-line bg-subtle" />
            </div>
          )}

          {isError && (
            <div className="space-y-3">
              <Alert variant="danger" title="Không thể tải chi tiết doanh nghiệp">
                {extractApiErrorMessage(
                  error,
                  "Đã xảy ra lỗi khi tải chi tiết hồ sơ doanh nghiệp.",
                )}
              </Alert>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void refetch()}
              >
                Thử lại
              </Button>
            </div>
          )}

          {detail && (
            <>
              {/* Thông tin pháp nhân */}
              <section className="space-y-3 rounded-card border border-line bg-subtle/40 p-4">
                <h3 className="text-h3 uppercase tracking-wide text-ink-2">
                  Thông tin pháp nhân
                </h3>

                <div className="grid grid-cols-1 gap-3 text-small md:grid-cols-2">
                  <div className="flex items-start gap-2">
                    <Hash
                      className="mt-0.5 h-4 w-4 shrink-0 text-brand-600"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-caption text-ink-3">Mã số thuế</p>
                      <p className="text-mono font-mono font-semibold text-ink">
                        {detail.company.taxCode ?? "Chưa cung cấp"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2">
                    <Mail
                      className="mt-0.5 h-4 w-4 shrink-0 text-brand-600"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-caption text-ink-3">Email doanh nghiệp</p>
                      <p className="break-all font-medium text-ink">
                        {detail.company.email}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2">
                    <Phone
                      className="mt-0.5 h-4 w-4 shrink-0 text-brand-600"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-caption text-ink-3">Số điện thoại</p>
                      <p className="font-medium text-ink">
                        {detail.company.phone ?? "Chưa cập nhật"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2">
                    <Globe
                      className="mt-0.5 h-4 w-4 shrink-0 text-brand-600"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-caption text-ink-3">Website</p>
                      {detail.company.website ? (
                        <a
                          href={detail.company.website}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 break-all font-medium text-brand-text hover:underline"
                        >
                          <span>{detail.company.website}</span>
                          <ExternalLink
                            className="h-3 w-3 shrink-0"
                            aria-hidden="true"
                          />
                        </a>
                      ) : (
                        <p className="text-ink-2">Chưa cập nhật</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="text-caption text-ink-3">Lĩnh vực hoạt động</p>
                    <p className="font-medium text-ink">
                      {detail.company.industry ?? "Chưa cập nhật"}
                    </p>
                  </div>

                  <div>
                    <p className="text-caption text-ink-3">Quy mô nhân sự</p>
                    <p className="font-medium text-ink">
                      {detail.company.companySize ?? "Chưa cập nhật"}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2 border-t border-line pt-3 text-small">
                  <MapPin
                    className="mt-0.5 h-4 w-4 shrink-0 text-brand-600"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-caption text-ink-3">Địa chỉ trụ sở</p>
                    <p className="text-ink">
                      {detail.company.address ?? "Chưa cập nhật"}
                    </p>
                  </div>
                </div>

                {detail.company.description && (
                  <div className="border-t border-line pt-3 text-small">
                    <p className="text-caption text-ink-3">Giới thiệu doanh nghiệp</p>
                    <p className="mt-1 whitespace-pre-line text-small text-ink-2">
                      {detail.company.description}
                    </p>
                  </div>
                )}
              </section>

              {/* Người đại diện liên hệ chính */}
              <section className="space-y-3 rounded-card border border-line bg-subtle/40 p-4">
                <div className="flex items-center gap-2">
                  <UserCheck
                    className="h-4 w-4 text-brand-600"
                    aria-hidden="true"
                  />
                  <h3 className="text-h3 uppercase tracking-wide text-ink-2">
                    Người đại diện liên hệ chính
                  </h3>
                </div>

                {detail.primaryContact ? (
                  <div className="grid grid-cols-1 gap-2 text-small md:grid-cols-2">
                    <div>
                      <p className="text-caption text-ink-3">Họ và tên</p>
                      <p className="font-semibold text-ink">
                        {detail.primaryContact.fullName}
                      </p>
                    </div>
                    <div>
                      <p className="text-caption text-ink-3">Chức vụ</p>
                      <p className="font-medium text-ink">
                        {detail.primaryContact.position ?? "Chưa cập nhật"}
                      </p>
                    </div>
                    <div>
                      <p className="text-caption text-ink-3">Email liên hệ</p>
                      <p className="break-all font-medium text-ink">
                        {detail.primaryContact.email}
                      </p>
                    </div>
                    <div>
                      <p className="text-caption text-ink-3">Số điện thoại</p>
                      <p className="font-medium text-ink">
                        {detail.primaryContact.phone ?? "Chưa cập nhật"}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-small text-ink-2">
                    Chưa có thông tin người liên hệ chính.
                  </p>
                )}
              </section>

              {/* Thống kê & Toàn bộ lịch sử xét duyệt / từ chối cũ */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <History
                      className="h-4 w-4 text-brand-600"
                      aria-hidden="true"
                    />
                    <h3 className="text-h3 uppercase tracking-wide text-ink-2">
                      Lịch sử gửi xét duyệt &amp; Từ chối trước đó
                    </h3>
                  </div>
                  <div className="flex items-center gap-2 text-caption tabular-nums">
                    <Badge variant="neutral">
                      Tổng gửi: {detail.submissionStats.totalSubmissions}
                    </Badge>
                    {detail.submissionStats.rejectedCount > 0 && (
                      <Badge variant="danger">
                        Đã từ chối: {detail.submissionStats.rejectedCount}
                      </Badge>
                    )}
                  </div>
                </div>

                {detail.verificationHistory.length === 0 ? (
                  <p className="rounded-card border border-line bg-subtle/40 p-4 text-small text-ink-2">
                    Doanh nghiệp chưa có lịch sử gửi yêu cầu xét duyệt nào.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {detail.verificationHistory.map((item, idx) => {
                      const attemptNumber =
                        detail.verificationHistory.length - idx;
                      const meta = REQUEST_STATUS_META[item.status];

                      return (
                        <div
                          key={item.requestId}
                          className={cn(
                            "rounded-card border p-3.5 text-small",
                            item.status === "REJECTED"
                              ? "border-danger-border bg-danger-bg/40"
                              : item.status === "PENDING"
                                ? "border-warning-border bg-warning-bg/40"
                                : "border-line bg-subtle/50",
                          )}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-ink">
                                Lần #{attemptNumber}
                              </span>
                              <Badge variant={meta.variant}>{meta.label}</Badge>
                            </div>
                            <span className="text-caption text-ink-3 tabular-nums">
                              Gửi lúc {formatDateTime(item.submittedAt)}
                            </span>
                          </div>

                          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-ink-2">
                            <span>
                              Người gửi:{" "}
                              <strong className="text-ink">
                                {item.submitter?.email ?? "—"}
                              </strong>
                            </span>
                            {item.reviewedAt && (
                              <span>
                                Xử lý lúc:{" "}
                                <strong className="text-ink">
                                  {formatDateTime(item.reviewedAt)}
                                </strong>
                                {item.reviewer?.email
                                  ? ` (${item.reviewer.email})`
                                  : ""}
                              </span>
                            )}
                          </div>

                          {item.reason && (
                            <div className="mt-2 flex items-start gap-1.5 rounded-input border border-danger-border bg-surface px-3 py-2 text-danger-ink">
                              <AlertCircle
                                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                              />
                              <p className="font-medium leading-relaxed">
                                Lý do từ chối: {item.reason}
                              </p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}
        </div>

        {/* Footer hành động Phê duyệt / Từ chối */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-line bg-canvas/70 px-5 py-3.5 md:px-6">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Đóng
          </Button>

          {canDecide && detail && (
            <div className="flex items-center gap-2.5">
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() =>
                  onRequestReject({
                    companyId: detail.company.id,
                    companyName: detail.company.name,
                  })
                }
              >
                <XCircle className="h-4 w-4" aria-hidden="true" />
                <span>Từ chối</span>
              </Button>

              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() =>
                  onRequestApprove({
                    companyId: detail.company.id,
                    companyName: detail.company.name,
                  })
                }
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Phê duyệt</span>
              </Button>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
