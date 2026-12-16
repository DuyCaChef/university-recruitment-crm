import { useEffect, useRef, type ReactElement } from "react";
import {
  Briefcase,
  Calendar,
  History,
  Lock,
  Mail,
  Phone,
  RefreshCw,
  ShieldCheck,
  Star,
  User,
  X,
} from "lucide-react";
import { Alert, Badge, Button } from "@/components/ui";
import { extractApiErrorMessage } from "@/shared/lib/apiError";
import { cn } from "@/shared/lib/cn";
import { formatDateTime } from "@/shared/lib/formatDate";
import { useCrmCompanyContactDetail } from "../hooks/useCrmCompanies";
import { ContactActiveStatusInline } from "./CrmStatusIndicators";

function getInitials(fullName: string): string {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "LH";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0].charAt(0)}${words[words.length - 1].charAt(0)}`.toUpperCase();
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

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-ink/45 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="crm-contact-drawer-title"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col border-l border-line bg-surface shadow-lg"
      >
        {/* Header Drawer */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-card bg-brand-50 text-brand-600">
              <User className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h3
                id="crm-contact-drawer-title"
                className="text-body font-bold text-ink"
              >
                Chi tiết người liên hệ
              </h3>
              <p className="text-caption text-ink-3">
                Chế độ chỉ đọc (Company 360°)
              </p>
            </div>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Đóng ngăn chi tiết người liên hệ"
            className="rounded-button p-1.5 text-ink-3 transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Nội dung Drawer */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {query.isPending ? (
            <div className="space-y-4" aria-busy="true">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 animate-pulse rounded-full bg-subtle" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-2/3 animate-pulse rounded bg-subtle" />
                  <div className="h-3 w-1/2 animate-pulse rounded bg-subtle" />
                </div>
              </div>
              <div className="h-48 animate-pulse rounded-card bg-subtle" />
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
                onClick={() => void query.refetch()}
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Thử tải lại</span>
              </Button>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Khối định danh */}
              <div className="rounded-card border border-line bg-canvas/60 p-4">
                <div className="flex items-start gap-3.5">
                  <div
                    className={cn(
                      "flex h-12 w-12 shrink-0 items-center justify-center rounded-full border text-small font-bold",
                      !contact.isActive
                        ? "border-neutral-border bg-neutral-bg text-neutral-ink"
                        : contact.isPrimary
                          ? "border-warning-border bg-warning-bg text-warning-ink"
                          : "border-brand-200 bg-brand-50 text-brand-700",
                    )}
                    aria-hidden="true"
                  >
                    {getInitials(contact.fullName)}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <h4 className="text-h3 font-bold leading-snug text-ink">
                      {contact.fullName}
                    </h4>
                    <p className="text-small text-ink-2">
                      {contact.position ?? "Chưa cập nhật chức vụ"}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {contact.isPrimary && (
                        <Badge
                          variant="warning"
                          className="gap-1 px-2 py-0.5 text-[10.5px] leading-4 tracking-normal"
                          icon={
                            <Star
                              className="h-3 w-3 shrink-0"
                              aria-hidden="true"
                            />
                          }
                        >
                          Liên hệ chính
                        </Badge>
                      )}
                      {contact.hasAccount ? (
                        <Badge
                          variant="info"
                          className="gap-1 px-2 py-0.5 text-[10.5px] leading-4 tracking-normal"
                          icon={
                            <ShieldCheck
                              className="h-3 w-3 shrink-0"
                              aria-hidden="true"
                            />
                          }
                        >
                          Có tài khoản
                        </Badge>
                      ) : (
                        <Badge
                          variant="neutral"
                          className="px-2 py-0.5 text-[10.5px] leading-4 tracking-normal"
                        >
                          Danh bạ CRM
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>

                {/* Hành động liên hệ nhanh (chỉ gọi/gửi email, không chỉnh sửa dữ liệu) */}
                <div className="mt-4 grid grid-cols-2 gap-2 border-t border-line/70 pt-3">
                  <a
                    href={`mailto:${contact.email}`}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-button border border-brand-200 bg-brand-50/80 px-3 text-small font-semibold text-brand-700 transition-colors hover:border-brand-600 hover:bg-brand-600 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                  >
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Gửi email</span>
                  </a>
                  {contact.phone ? (
                    <a
                      href={`tel:${contact.phone}`}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-button border border-line-strong bg-surface px-3 text-small font-semibold text-ink transition-colors hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                    >
                      <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Gọi điện</span>
                    </a>
                  ) : (
                    <span className="inline-flex h-9 items-center justify-center gap-1.5 rounded-button border border-line bg-subtle px-3 text-small font-medium text-ink-3">
                      <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Chưa có SĐT</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Thông tin chi tiết */}
              <dl className="divide-y divide-line rounded-card border border-line bg-surface px-4">
                <div className="flex items-center justify-between gap-3 py-3 text-small">
                  <dt className="text-ink-3">Trạng thái</dt>
                  <dd>
                    <ContactActiveStatusInline isActive={contact.isActive} />
                  </dd>
                </div>

                <div className="space-y-1 py-3 text-small">
                  <dt className="flex items-center gap-1.5 text-caption font-semibold uppercase tracking-wide text-ink-3">
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Email làm việc</span>
                  </dt>
                  <dd className="break-all font-medium text-ink">
                    {contact.email}
                  </dd>
                </div>

                <div className="space-y-1 py-3 text-small">
                  <dt className="flex items-center gap-1.5 text-caption font-semibold uppercase tracking-wide text-ink-3">
                    <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Số điện thoại</span>
                  </dt>
                  <dd className="font-medium tabular-nums text-ink">
                    {contact.phone ?? (
                      <span className="text-ink-3">Chưa cập nhật</span>
                    )}
                  </dd>
                </div>

                <div className="space-y-1 py-3 text-small">
                  <dt className="flex items-center gap-1.5 text-caption font-semibold uppercase tracking-wide text-ink-3">
                    <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Chức vụ / Vai trò</span>
                  </dt>
                  <dd className="font-medium text-ink">
                    {contact.position ?? (
                      <span className="text-ink-3">Chưa cập nhật</span>
                    )}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-3 py-3 text-small">
                  <dt className="text-ink-3">Liên kết tài khoản</dt>
                  <dd className="font-medium text-ink">
                    {contact.hasAccount
                      ? "Đã liên kết tài khoản đăng nhập"
                      : "Chưa có tài khoản đăng nhập"}
                  </dd>
                </div>

                <div className="space-y-1.5 py-3 text-caption text-ink-3 tabular-nums">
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
              </dl>

              {/* Ghi chú chỉ đọc */}
              <div className="flex items-start gap-2.5 rounded-card border border-line bg-subtle/70 p-3.5 text-caption text-ink-2">
                <Lock
                  className="mt-0.5 h-4 w-4 shrink-0 text-ink-3"
                  aria-hidden="true"
                />
                <p>
                  Danh bạ người liên hệ thuộc quyền quản lý trực tiếp của Doanh
                  nghiệp. Career Center chỉ có quyền tra cứu để phục vụ công tác
                  chăm sóc đối tác.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-end border-t border-line bg-canvas/70 px-5 py-3.5">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Đóng
          </Button>
        </div>
      </aside>
    </div>
  );
}
