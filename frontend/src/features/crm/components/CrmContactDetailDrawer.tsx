import { useEffect, useRef, useState, type ReactElement } from "react";
import { createPortal } from "react-dom";
import {
  Briefcase,
  Calendar,
  Check,
  Copy,
  History,
  Lock,
  Mail,
  Phone,
  RefreshCw,
  ShieldCheck,
  Star,
  UserCheck,
  X,
} from "lucide-react";
import { Alert, Button } from "@/components/ui";
import { extractApiErrorMessage } from "@/shared/lib/apiError";
import { cn } from "@/shared/lib/cn";
import { formatDateTime } from "@/shared/lib/formatDate";
import { useCrmCompanyContactDetail } from "../hooks/useCrmCompanies";
import { ContactActiveStatusInline } from "./CrmStatusIndicators";

function CopyButton({
  value,
  label,
}: {
  value: string;
  label: string;
}): ReactElement {
  const [copied, setCopied] = useState(false);

  const handleCopy = (): void => {
    void navigator.clipboard?.writeText(value).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={copied ? `Đã sao chép ${label}` : `Sao chép ${label}`}
      title={copied ? "Đã sao chép" : `Sao chép ${label}`}
      className={cn(
        "inline-flex h-7 shrink-0 items-center gap-1 rounded-button border px-2 text-caption font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
        copied
          ? "border-success-border bg-success-bg text-success-ink"
          : "border-line bg-canvas text-ink-2 hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700",
      )}
    >
      {copied ? (
        <>
          <Check className="h-3 w-3" aria-hidden="true" />
          <span>Đã chép</span>
        </>
      ) : (
        <>
          <Copy className="h-3 w-3" aria-hidden="true" />
          <span>Sao chép</span>
        </>
      )}
    </button>
  );
}

export interface CrmContactDetailDrawerProps {
  companyId: string;
  contactId: string | null;
  onClose: () => void;
}

/**
 * Drawer chi tiết người liên hệ (CHỈ ĐỌC) gọi GET /career-center/companies/:id/contacts/:contactId.
 */
export function CrmContactDetailDrawer({
  companyId,
  contactId,
  onClose,
}: CrmContactDetailDrawerProps): ReactElement | null {
  const open = Boolean(contactId);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const query = useCrmCompanyContactDetail(companyId, contactId);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const contact = query.data;

  const handleCopySummary = (): void => {
    if (!contact) return;
    const summaryText = [
      `Họ tên: ${contact.fullName}`,
      contact.position ? `Chức vụ: ${contact.position}` : null,
      `Email: ${contact.email}`,
      contact.phone ? `SĐT: ${contact.phone}` : null,
    ]
      .filter(Boolean)
      .join("\n");

    void navigator.clipboard?.writeText(summaryText).then(() => {
      setCopiedAll(true);
      window.setTimeout(() => setCopiedAll(false), 1800);
    });
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex justify-end bg-ink/45 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="crm-contact-drawer-title"
        onClick={(e) => e.stopPropagation()}
        className="flex h-dvh w-full max-w-md flex-col overflow-hidden border-l border-line bg-canvas shadow-lg md:rounded-l-panel"
      >
        {/* Header Hero mang dấu ấn AGU (không dùng avatar/logo) */}
        <div className="agu-signature-hero shrink-0 px-5 pb-5 pt-4 text-white">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-pill bg-white/10 px-2.5 py-0.5 text-caption font-medium text-white/90">
              <Lock className="h-3 w-3 text-sand" aria-hidden="true" />
              <span>Chỉ đọc · Company 360°</span>
            </span>

            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Đóng ngăn chi tiết người liên hệ"
              className="rounded-button p-1.5 text-white/80 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sand"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {query.isPending ? (
            <div className="mt-4 space-y-2" aria-busy="true">
              <div className="h-5 w-2/3 animate-pulse rounded bg-white/20" />
              <div className="h-3.5 w-1/2 animate-pulse rounded bg-white/15" />
            </div>
          ) : contact ? (
            <div className="mt-3.5 space-y-1.5">
              <h3
                id="crm-contact-drawer-title"
                className="text-h2 font-bold leading-snug text-white"
              >
                {contact.fullName}
              </h3>
              <p className="text-small text-white/80">
                {contact.position ?? "Chưa cập nhật chức vụ"}
              </p>
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {contact.isPrimary && (
                  <span className="inline-flex items-center gap-1 rounded-pill bg-sand/20 px-2.5 py-0.5 text-[11px] font-semibold text-sand">
                    <Star
                      className="h-3 w-3 shrink-0 fill-current"
                      aria-hidden="true"
                    />
                    <span>Liên hệ chính</span>
                  </span>
                )}
                <span className="inline-flex items-center gap-1 rounded-pill bg-white/15 px-2.5 py-0.5 text-[11px] font-medium text-white/95">
                  {contact.hasAccount ? (
                    <>
                      <ShieldCheck
                        className="h-3 w-3 shrink-0 text-sand"
                        aria-hidden="true"
                      />
                      <span>Có tài khoản</span>
                    </>
                  ) : (
                    <span>Danh bạ CRM</span>
                  )}
                </span>
              </div>
            </div>
          ) : (
            <h3
              id="crm-contact-drawer-title"
              className="mt-3 text-h3 font-bold text-white"
            >
              Chi tiết người liên hệ
            </h3>
          )}
        </div>

        {/* Thanh 2 nút chức năng hoạt động trực tiếp trong hệ thống */}
        {contact && (
          <div className="grid shrink-0 grid-cols-2 gap-2.5 border-b border-line bg-surface px-5 py-3 shadow-sm">
            <button
              type="button"
              onClick={handleCopySummary}
              className={cn(
                "inline-flex h-9 items-center justify-center gap-1.5 rounded-button px-3 text-small font-semibold shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                copiedAll
                  ? "bg-green-600 text-white"
                  : "bg-brand-600 text-white hover:bg-brand-700",
              )}
            >
              {copiedAll ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Đã sao chép</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sao chép thông tin</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={query.isFetching}
              onClick={() => void query.refetch()}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-button border border-line-strong bg-surface px-3 text-small font-semibold text-ink transition-colors hover:border-brand-500 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-50"
            >
              <RefreshCw
                className={cn(
                  "h-3.5 w-3.5",
                  query.isFetching && "animate-spin",
                )}
                aria-hidden="true"
              />
              <span>Làm mới dữ liệu</span>
            </button>
          </div>
        )}

        {/* Nội dung chi tiết dạng thẻ phân tầng */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {query.isPending ? (
            <div className="space-y-3" aria-busy="true">
              <div className="h-32 animate-pulse rounded-card border border-line bg-surface" />
              <div className="h-44 animate-pulse rounded-card border border-line bg-surface" />
            </div>
          ) : query.isError || !contact ? (
            <div className="space-y-3">
              <Alert variant="danger" title="Không thể tải thông tin liên hệ">
                {extractApiErrorMessage(
                  query.error,
                  "Không tìm thấy người liên hệ này trong danh bạ doanh nghiệp.",
                )}
              </Alert>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="bg-surface"
                onClick={() => void query.refetch()}
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Thử tải lại</span>
              </Button>
            </div>
          ) : (
            <div className="space-y-3.5">
              {/* Thẻ 1: Kênh liên lạc trực tiếp + Sao chép nhanh */}
              <div className="rounded-card border border-line bg-surface p-4 shadow-sm">
                <h4 className="mb-3 text-caption font-bold uppercase tracking-wider text-ink-3">
                  Kênh liên lạc trực tiếp
                </h4>
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-button bg-brand-50 text-brand-600">
                        <Mail className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-caption text-ink-3">Email làm việc</p>
                        <p className="break-all text-small font-semibold text-ink">
                          {contact.email}
                        </p>
                      </div>
                    </div>
                    <CopyButton value={contact.email} label="email" />
                  </div>

                  <div className="border-t border-line/70 pt-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-start gap-2.5">
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-button bg-brand-50 text-brand-600">
                          <Phone className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-caption text-ink-3">
                            Số điện thoại
                          </p>
                          <p className="text-small font-semibold tabular-nums text-ink">
                            {contact.phone ?? (
                              <span className="font-normal text-ink-3">
                                Chưa cập nhật
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                      {contact.phone && (
                        <CopyButton
                          value={contact.phone}
                          label="số điện thoại"
                        />
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Thẻ 2: Vai trò, trạng thái & lịch sử */}
              <div className="rounded-card border border-line bg-surface p-4 shadow-sm">
                <h4 className="mb-3 text-caption font-bold uppercase tracking-wider text-ink-3">
                  Vai trò &amp; Trạng thái hồ sơ
                </h4>
                <dl className="divide-y divide-line/80 text-small">
                  <div className="flex items-center justify-between gap-3 pb-2.5">
                    <dt className="text-ink-3">Trạng thái</dt>
                    <dd>
                      <ContactActiveStatusInline isActive={contact.isActive} />
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-3 py-2.5">
                    <dt className="inline-flex items-center gap-1.5 text-ink-3">
                      <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Chức vụ</span>
                    </dt>
                    <dd className="text-right font-medium text-ink">
                      {contact.position ?? "Chưa cập nhật"}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-3 py-2.5">
                    <dt className="inline-flex items-center gap-1.5 text-ink-3">
                      <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Tài khoản</span>
                    </dt>
                    <dd className="text-right font-medium text-ink">
                      {contact.hasAccount ? "Đã liên kết" : "Chưa liên kết"}
                    </dd>
                  </div>
                </dl>

                <div className="mt-3 space-y-1.5 border-t border-line/80 pt-3 text-caption text-ink-3 tabular-nums">
                  <p className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Tạo lúc: {formatDateTime(contact.createdAt)}</span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <History className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      Cập nhật cuối: {formatDateTime(contact.updatedAt)}
                    </span>
                  </p>
                </div>
              </div>

              {/* Ghi chú chỉ đọc */}
              <div className="flex items-start gap-2.5 rounded-card border border-line/80 bg-surface/70 p-3.5 text-caption text-ink-2">
                <Lock
                  className="mt-0.5 h-4 w-4 shrink-0 text-ink-3"
                  aria-hidden="true"
                />
                <p>
                  Danh bạ người liên hệ thuộc quyền quản lý của Doanh nghiệp.
                  Career Center chỉ có quyền tra cứu trong Company 360°.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-end border-t border-line bg-surface px-5 py-3">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Đóng
          </Button>
        </div>
      </aside>
    </div>,
    document.body,
  );
}
