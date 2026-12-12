import type { ReactElement } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  Hash,
  RotateCcw,
  UserCheck,
  XCircle,
} from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { cn } from "@/shared/lib/cn";
import { formatDateTime } from "@/shared/lib/formatDate";
import type { VerificationQueueItem, VerificationRequestStatus } from "../types";
import {
  getCompanyInitials,
  REQUEST_STATUS_META,
} from "../utils/verificationDisplay";

export interface CompanyLogoThumbnailProps {
  name: string;
  logoUrl: string | null;
}

/**
 * Logo doanh nghiệp kích thước 40×40 hoặc chữ viết tắt 2 ký tự trên nền mist-100.
 */
export function CompanyLogoThumbnail({
  name,
  logoUrl,
}: CompanyLogoThumbnailProps): ReactElement {
  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt={`Logo ${name}`}
        className="h-10 w-10 shrink-0 rounded-input border border-line object-cover"
      />
    );
  }

  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-input border border-line bg-mist-100 text-small font-bold text-mist-ink">
      {getCompanyInitials(name)}
    </div>
  );
}

/**
 * Nhãn trạng thái yêu cầu xét duyệt kèm chấm màu tinh tế (dùng chung cho bảng & thẻ mobile).
 */
export function RequestStatusPill({
  status,
}: {
  status: VerificationRequestStatus;
}): ReactElement {
  const meta = REQUEST_STATUS_META[status];

  return (
    <Badge
      variant={meta.variant}
      className="whitespace-nowrap px-2.5 py-0.5 font-medium normal-case tracking-normal"
      icon={
        <span
          aria-hidden="true"
          className={cn("h-1.5 w-1.5 shrink-0 rounded-pill", meta.dotClass)}
        />
      }
    >
      {meta.label}
    </Badge>
  );
}

/**
 * Chip báo hiệu hồ sơ được nộp lại sau lần xét duyệt trước.
 */
export function ResubmitChip(): ReactElement {
  return (
    <span className="inline-flex items-center gap-1 rounded-pill border border-sand/60 bg-sand-100 px-2 py-0.5 text-caption font-semibold text-sand-ink">
      <RotateCcw className="h-3 w-3" aria-hidden="true" />
      <span>Nộp lại</span>
    </span>
  );
}

export interface CompanyApprovalMobileCardProps {
  item: VerificationQueueItem;
  onViewDetail: (companyId: string) => void;
  onApprove: (target: { companyId: string; companyName: string }) => void;
  onReject: (target: { companyId: string; companyName: string }) => void;
}

/**
 * Thẻ hiển thị yêu cầu thẩm định doanh nghiệp dành cho màn hình mobile (< 768px),
 * loại bỏ việc cuộn ngang bảng và đảm bảo vùng chạm >= 44px.
 */
export function CompanyApprovalMobileCard({
  item,
  onViewDetail,
  onApprove,
  onReject,
}: CompanyApprovalMobileCardProps): ReactElement {
  const isPendingRequest = item.status === "PENDING";
  const contact = item.company.primaryContact;

  return (
    <article className="space-y-3 rounded-card border border-line-strong/75 bg-surface p-4 shadow-sm">
      {/* Header thẻ: Logo, Tên công ty & Badge trạng thái */}
      <div className="flex items-start gap-3">
        <CompanyLogoThumbnail
          name={item.company.name}
          logoUrl={item.company.logoUrl}
        />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <button
              type="button"
              onClick={() => onViewDetail(item.company.id)}
              className="min-w-0 flex-1 text-left text-body font-semibold leading-snug text-ink hover:text-brand-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              {item.company.name}
            </button>
            <RequestStatusPill status={item.status} />
          </div>

          <p className="mt-0.5 truncate text-small text-ink-2">
            {item.company.email}
          </p>
        </div>
      </div>

      {/* Metadata cốt lõi */}
      <div className="space-y-2 rounded-input border border-line bg-canvas/60 px-3 py-2.5 text-small">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-caption text-ink-3">
            <Hash className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
            <span>Mã số thuế</span>
          </span>
          <span className="text-mono font-mono font-semibold text-ink tabular-nums">
            {item.company.taxCode ?? "Chưa cập nhật"}
          </span>
        </div>

        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex shrink-0 items-center gap-1.5 text-caption text-ink-3">
            <UserCheck
              className="h-3.5 w-3.5 text-brand-600"
              aria-hidden="true"
            />
            <span>Liên hệ</span>
          </span>
          <div className="min-w-0 text-right">
            {contact ? (
              <p className="truncate font-medium text-ink">
                {contact.fullName}
                {contact.phone ? ` · ${contact.phone}` : ""}
              </p>
            ) : (
              <p className="truncate text-ink-2">
                {item.submitter?.email ?? "—"}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-line pt-2">
          <span className="inline-flex items-center gap-1.5 text-caption text-ink-3">
            <Clock className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
            <span>Lần gửi #{item.submissionCount}</span>
            {item.submissionCount > 1 && <ResubmitChip />}
          </span>
          <span className="text-caption font-medium text-ink-2 tabular-nums">
            {formatDateTime(item.submittedAt)}
          </span>
        </div>
      </div>

      {item.reason && (
        <div className="flex items-start gap-2 rounded-input border border-danger-border bg-danger-bg/40 px-3 py-2 text-small text-danger-ink">
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0"
            aria-hidden="true"
          />
          <p className="line-clamp-2 leading-relaxed">{item.reason}</p>
        </div>
      )}

      {/* Nút thao tác chạm thoải mái >= 44px */}
      <div className="space-y-2 pt-0.5">
        <Button
          type="button"
          variant="outline"
          size="md"
          fullWidth
          onClick={() => onViewDetail(item.company.id)}
        >
          <Eye className="h-4 w-4" aria-hidden="true" />
          <span>Xem chi tiết</span>
        </Button>

        {isPendingRequest && (
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="danger"
              size="md"
              fullWidth
              onClick={() =>
                onReject({
                  companyId: item.company.id,
                  companyName: item.company.name,
                })
              }
            >
              <XCircle className="h-4 w-4" aria-hidden="true" />
              <span>Từ chối</span>
            </Button>

            <Button
              type="button"
              variant="success"
              size="md"
              fullWidth
              onClick={() =>
                onApprove({
                  companyId: item.company.id,
                  companyName: item.company.name,
                })
              }
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Duyệt</span>
            </Button>
          </div>
        )}
      </div>
    </article>
  );
}
