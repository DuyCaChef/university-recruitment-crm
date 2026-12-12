import { useEffect, useRef, useState, type ReactElement, type ReactNode } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  Hash,
  History,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  UserCheck,
  Users,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui";
import { cn } from "@/shared/lib/cn";
import { formatDateTime } from "@/shared/lib/formatDate";
import type {
  CompanyContactSummary,
  CompanyVerificationDetailResponse,
  VerificationHistoryDetailItem,
} from "../types";
import {
  getCompanyCompleteness,
  getSafeExternalUrl,
  isFreeEmailDomain,
  REQUEST_STATUS_META,
} from "../utils/verificationDisplay";

function CopyActionButton({
  value,
  label,
}: {
  value: string;
  label: string;
}): ReactElement {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        setCopied(false);
      }, 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      aria-label={`Sao chép ${label}`}
      title={copied ? "Đã sao chép" : `Sao chép ${label}`}
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-xs px-1.5 py-0.5 text-caption transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
        copied
          ? "bg-success-bg text-success-ink"
          : "text-ink-3 hover:bg-subtle hover:text-ink",
      )}
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Đã chép</span>
        </>
      ) : (
        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
      )}
    </button>
  );
}

interface InfoFieldProps {
  icon: LucideIcon;
  label: string;
  children: ReactNode;
  copyValue?: string | null;
  className?: string;
}

function InfoField({
  icon: Icon,
  label,
  children,
  copyValue,
  className,
}: InfoFieldProps): ReactElement {
  return (
    <div className={cn("flex items-start gap-2.5", className)}>
      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-input bg-brand-50 text-brand-600">
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-caption text-ink-3">{label}</p>
        <div className="mt-0.5 flex items-center gap-1.5">
          <div className="min-w-0 flex-1 text-small">{children}</div>
          {copyValue ? <CopyActionButton value={copyValue} label={label} /> : null}
        </div>
      </div>
    </div>
  );
}

function EmptyFieldValue({ text = "Chưa cập nhật" }: { text?: string }): ReactElement {
  return <span className="italic text-ink-3">{text}</span>;
}

/**
 * Thanh tín hiệu nhanh giúp cán bộ đánh giá mức độ đầy đủ & rủi ro hồ sơ ngay khi mở Drawer.
 */
export function VerificationQuickChecksBar({
  company,
  primaryContact,
}: {
  company: CompanyVerificationDetailResponse["company"];
  primaryContact: CompanyContactSummary | null;
}): ReactElement {
  const completeness = getCompanyCompleteness(company, primaryContact);
  const hasTaxCode = Boolean(company.taxCode?.trim());
  const freeEmail = isFreeEmailDomain(company.email);
  const isCompleteEnough = completeness.filledCount >= 6;

  return (
    <div
      aria-label="Tóm tắt kiểm tra nhanh hồ sơ"
      className="flex flex-wrap items-center gap-2"
    >
      <span
        title={
          completeness.missingLabels.length > 0
            ? `Còn thiếu: ${completeness.missingLabels.join(", ")}`
            : "Đã điền đầy đủ các trường thông tin chính"
        }
        className={cn(
          "inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-1 text-caption font-medium tabular-nums",
          isCompleteEnough
            ? "border-success-border bg-success-bg/70 text-success-ink"
            : "border-warning-border bg-warning-bg/70 text-warning-ink",
        )}
      >
        <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          Hồ sơ: {completeness.filledCount}/{completeness.totalCount} mục
        </span>
      </span>

      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-1 text-caption font-medium",
          hasTaxCode
            ? "border-success-border bg-success-bg/70 text-success-ink"
            : "border-danger-border bg-danger-bg/70 text-danger-ink",
        )}
      >
        {hasTaxCode ? (
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        )}
        <span>{hasTaxCode ? "Có mã số thuế" : "Thiếu mã số thuế"}</span>
      </span>

      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-1 text-caption font-medium",
          freeEmail
            ? "border-warning-border bg-warning-bg/70 text-warning-ink"
            : "border-info-border bg-info-bg/70 text-info-ink",
        )}
      >
        {freeEmail ? (
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        )}
        <span>
          {freeEmail ? "Email miễn phí" : "Email tên miền riêng"}
        </span>
      </span>
    </div>
  );
}

/**
 * Thẻ hiển thị thông tin pháp nhân doanh nghiệp với lưới thẳng hàng và nút sao chép nhanh.
 */
export function VerificationLegalInfoCard({
  company,
}: {
  company: CompanyVerificationDetailResponse["company"];
}): ReactElement {
  const safeWebsiteUrl = getSafeExternalUrl(company.website);

  return (
    <section className="space-y-4 rounded-card border border-line/70 bg-surface p-4 shadow-sm md:p-5">
      <div className="flex items-center justify-between gap-2 border-b border-line/60 pb-2.5">
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-brand-600" aria-hidden="true" />
          <h3 className="text-caption font-semibold uppercase tracking-wider text-ink-3">
            Thông tin pháp nhân
          </h3>
        </div>
        <span className="text-caption text-ink-3 tabular-nums">
          Cập nhật {formatDateTime(company.updatedAt)}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <InfoField
          icon={Hash}
          label="Mã số thuế"
          copyValue={company.taxCode}
        >
          {company.taxCode ? (
            <span className="text-mono font-mono font-semibold text-ink tabular-nums">
              {company.taxCode}
            </span>
          ) : (
            <EmptyFieldValue text="Chưa cung cấp" />
          )}
        </InfoField>

        <InfoField
          icon={Mail}
          label="Email doanh nghiệp"
          copyValue={company.email}
        >
          <a
            href={`mailto:${company.email}`}
            className="block truncate font-medium text-ink hover:text-brand-text hover:underline"
            title={company.email}
          >
            {company.email}
          </a>
        </InfoField>

        <InfoField
          icon={Phone}
          label="Số điện thoại"
          copyValue={company.phone}
        >
          {company.phone ? (
            <a
              href={`tel:${company.phone}`}
              className="font-medium text-ink tabular-nums hover:text-brand-text hover:underline"
            >
              {company.phone}
            </a>
          ) : (
            <EmptyFieldValue />
          )}
        </InfoField>

        <InfoField icon={Globe} label="Website">
          {safeWebsiteUrl ? (
            <a
              href={safeWebsiteUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex max-w-full items-center gap-1 font-medium text-brand-text hover:underline"
              title={company.website ?? undefined}
            >
              <span className="truncate">{company.website}</span>
              <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
            </a>
          ) : company.website ? (
            <span className="break-all font-medium text-ink">
              {company.website}
            </span>
          ) : (
            <EmptyFieldValue />
          )}
        </InfoField>

        <InfoField icon={Briefcase} label="Lĩnh vực hoạt động">
          {company.industry ? (
            <span className="font-medium text-ink">{company.industry}</span>
          ) : (
            <EmptyFieldValue />
          )}
        </InfoField>

        <InfoField icon={Users} label="Quy mô nhân sự">
          {company.companySize ? (
            <span className="font-medium text-ink">{company.companySize}</span>
          ) : (
            <EmptyFieldValue />
          )}
        </InfoField>
      </div>

      <div className="border-t border-line/60 pt-3.5">
        <InfoField icon={MapPin} label="Địa chỉ trụ sở">
          {company.address ? (
            <span className="font-medium leading-relaxed text-ink">
              {company.address}
            </span>
          ) : (
            <EmptyFieldValue />
          )}
        </InfoField>
      </div>

      {company.description ? (
        <div className="border-t border-line/60 pt-3.5">
          <InfoField icon={FileText} label="Giới thiệu doanh nghiệp">
            <p className="max-w-prose whitespace-pre-line leading-relaxed text-ink-2">
              {company.description}
            </p>
          </InfoField>
        </div>
      ) : null}
    </section>
  );
}

/**
 * Thẻ hiển thị người liên hệ chính và các đầu mối liên hệ phụ (nếu có).
 */
export function VerificationContactsCard({
  primaryContact,
  contacts,
}: {
  primaryContact: CompanyContactSummary | null;
  contacts: CompanyContactSummary[];
}): ReactElement {
  const otherContacts = contacts.filter(
    (contact) => contact.id !== primaryContact?.id,
  );

  return (
    <section className="space-y-4 rounded-card border border-line/70 bg-surface p-4 shadow-sm md:p-5">
      <div className="flex items-center justify-between gap-2 border-b border-line/60 pb-2.5">
        <div className="flex items-center gap-2">
          <UserCheck className="h-4 w-4 text-brand-600" aria-hidden="true" />
          <h3 className="text-caption font-semibold uppercase tracking-wider text-ink-3">
            Người đại diện liên hệ chính
          </h3>
        </div>
        {otherContacts.length > 0 && (
          <span className="text-caption text-ink-3 tabular-nums">
            +{otherContacts.length} liên hệ khác
          </span>
        )}
      </div>

      {primaryContact ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <InfoField icon={UserCheck} label="Họ và tên">
            <span className="font-semibold text-ink">
              {primaryContact.fullName}
            </span>
          </InfoField>

          <InfoField icon={Briefcase} label="Chức vụ">
            {primaryContact.position ? (
              <span className="font-medium text-ink">
                {primaryContact.position}
              </span>
            ) : (
              <EmptyFieldValue />
            )}
          </InfoField>

          <InfoField
            icon={Mail}
            label="Email liên hệ"
            copyValue={primaryContact.email}
          >
            <a
              href={`mailto:${primaryContact.email}`}
              className="block truncate font-medium text-ink hover:text-brand-text hover:underline"
              title={primaryContact.email}
            >
              {primaryContact.email}
            </a>
          </InfoField>

          <InfoField
            icon={Phone}
            label="Số điện thoại"
            copyValue={primaryContact.phone}
          >
            {primaryContact.phone ? (
              <a
                href={`tel:${primaryContact.phone}`}
                className="font-medium text-ink tabular-nums hover:text-brand-text hover:underline"
              >
                {primaryContact.phone}
              </a>
            ) : (
              <EmptyFieldValue />
            )}
          </InfoField>
        </div>
      ) : (
        <p className="text-small italic text-ink-3">
          Chưa có thông tin người liên hệ chính.
        </p>
      )}

      {otherContacts.length > 0 && (
        <div className="space-y-2 border-t border-line/60 pt-3">
          <p className="text-caption font-semibold text-ink-3">
            Đầu mối liên hệ bổ sung
          </p>
          <div className="space-y-2">
            {otherContacts.map((contact) => (
              <div
                key={contact.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-input border border-line/60 bg-canvas/60 px-3 py-2 text-small"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-ink">
                    {contact.fullName}
                    {contact.position ? (
                      <span className="font-normal text-ink-2">
                        {" "}
                        · {contact.position}
                      </span>
                    ) : null}
                  </p>
                  <p className="truncate text-caption text-ink-2">
                    {contact.email}
                    {contact.phone ? ` · ${contact.phone}` : ""}
                  </p>
                </div>
                <CopyActionButton value={contact.email} label="email liên hệ" />
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

const TIMELINE_NODE_STYLE = {
  PENDING: {
    icon: Clock,
    dotClass: "border-warning-border bg-warning-bg text-warning-ink",
  },
  APPROVED: {
    icon: CheckCircle2,
    dotClass: "border-success-border bg-success-bg text-success-ink",
  },
  REJECTED: {
    icon: XCircle,
    dotClass: "border-danger-border bg-danger-bg text-danger-ink",
  },
} as const;

/**
 * Hiển thị lịch sử các lần gửi thẩm định theo dạng Vertical Timeline trực quan.
 */
export function VerificationHistoryTimeline({
  history,
  stats,
}: {
  history: VerificationHistoryDetailItem[];
  stats: CompanyVerificationDetailResponse["submissionStats"];
}): ReactElement {
  return (
    <section className="space-y-4 rounded-card border border-line/70 bg-surface p-4 shadow-sm md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/60 pb-2.5">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-brand-600" aria-hidden="true" />
          <h3 className="text-caption font-semibold uppercase tracking-wider text-ink-3">
            Lịch sử xét duyệt
          </h3>
        </div>

        <div className="flex items-center gap-2 text-caption tabular-nums">
          <span className="rounded-pill border border-neutral-border bg-neutral-bg px-2.5 py-0.5 font-medium text-neutral-ink">
            {stats.totalSubmissions} lần gửi
          </span>
          {stats.rejectedCount > 0 && (
            <span className="rounded-pill border border-danger-border bg-danger-bg px-2.5 py-0.5 font-medium text-danger-ink">
              {stats.rejectedCount} lần từ chối
            </span>
          )}
        </div>
      </div>

      {history.length === 0 ? (
        <p className="rounded-input border border-line/60 bg-canvas/50 p-4 text-small text-ink-2">
          Doanh nghiệp chưa có lịch sử gửi yêu cầu xét duyệt nào.
        </p>
      ) : (
        <ol className="relative space-y-4 pl-7">
          {history.map((item, idx) => {
            const attemptNumber = history.length - idx;
            const meta = REQUEST_STATUS_META[item.status];
            const node = TIMELINE_NODE_STYLE[item.status];
            const NodeIcon = node.icon;
            const isLatest = idx === 0;
            const isLast = idx === history.length - 1;

            return (
              <li key={item.requestId} className="relative">
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className="absolute -left-[19px] top-6 bottom-[-18px] w-px bg-line"
                  />
                )}

                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute -left-7 top-1 flex h-5 w-5 items-center justify-center rounded-pill border",
                    node.dotClass,
                  )}
                >
                  <NodeIcon className="h-3 w-3" />
                </span>

                <div
                  className={cn(
                    "rounded-card border p-3.5 text-small",
                    item.status === "REJECTED"
                      ? "border-danger-border/70 bg-danger-bg/25"
                      : item.status === "PENDING"
                        ? "border-warning-border/80 bg-warning-bg/30"
                        : "border-line/70 bg-canvas/40",
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-ink tabular-nums">
                        Lần #{attemptNumber}
                      </span>
                      <Badge variant={meta.variant}>{meta.label}</Badge>
                      {isLatest && (
                        <span className="rounded-pill bg-brand-100 px-2 py-0.5 text-caption font-semibold text-brand-700">
                          Mới nhất
                        </span>
                      )}
                    </div>
                    <span className="text-caption text-ink-3 tabular-nums">
                      {formatDateTime(item.submittedAt)}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-caption text-ink-2">
                    <span>
                      Người gửi:{" "}
                      <strong className="font-medium text-ink">
                        {item.submitter?.email ?? "—"}
                      </strong>
                    </span>
                    {item.reviewedAt && (
                      <span className="tabular-nums">
                        Xử lý:{" "}
                        <strong className="font-medium text-ink">
                          {formatDateTime(item.reviewedAt)}
                        </strong>
                        {item.reviewer?.email ? ` (${item.reviewer.email})` : ""}
                      </span>
                    )}
                  </div>

                  {item.reason && (
                    <div className="mt-2.5 flex items-start gap-2 rounded-input border border-danger-border bg-surface px-3 py-2 text-danger-ink">
                      <AlertCircle
                        className="mt-0.5 h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <p className="leading-relaxed">
                        <span className="font-semibold">Lý do từ chối: </span>
                        {item.reason}
                      </p>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
