import { useState, type ReactElement } from "react";
import {
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Eye,
  Lock,
  Mail,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  Star,
  Users,
  X,
} from "lucide-react";
import { Alert, Badge, Button } from "@/components/ui";
import { useDebounce } from "@/shared/hooks/useDebounce";
import { extractApiErrorMessage } from "@/shared/lib/apiError";
import { cn } from "@/shared/lib/cn";
import { useCrmCompanyContacts } from "../hooks/useCrmCompanies";
import type {
  CompanyContact,
  ContactStatusFilter,
  CrmCompany360Response,
} from "../types";
import { ContactActiveStatusInline } from "./CrmStatusIndicators";

const PAGE_SIZE = 10;

const STATUS_TABS: Array<{
  value: ContactStatusFilter;
  label: string;
  dotClass: string;
  activeClass: string;
}> = [
  {
    value: "ACTIVE",
    label: "Đang hoạt động",
    dotClass: "bg-success-ink",
    activeClass:
      "border-success-border bg-success-bg text-success-ink shadow-sm",
  },
  {
    value: "INACTIVE",
    label: "Ngừng hoạt động",
    dotClass: "bg-danger-ink",
    activeClass: "border-danger-border bg-danger-bg text-danger-ink shadow-sm",
  },
  {
    value: "ALL",
    label: "Tất cả",
    dotClass: "bg-brand-500",
    activeClass: "border-brand-600 bg-brand-600 text-white shadow-sm",
  },
];

const COMPACT_ROLE_BADGE_CLASS =
  "gap-1 whitespace-nowrap px-2 py-0.5 text-[10.5px] leading-4 tracking-normal";

function ContactRoleTags({ contact }: { contact: CompanyContact }): ReactElement {
  return (
    <div className="flex flex-wrap items-center gap-1">
      {contact.isPrimary && (
        <Badge
          variant="warning"
          className={COMPACT_ROLE_BADGE_CLASS}
          icon={<Star className="h-3 w-3 shrink-0" aria-hidden="true" />}
        >
          Liên hệ chính
        </Badge>
      )}
      {contact.hasAccount && (
        <Badge
          variant="info"
          className={COMPACT_ROLE_BADGE_CLASS}
          icon={<ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />}
        >
          Có tài khoản
        </Badge>
      )}
    </div>
  );
}

export interface CrmCompanyContactsSectionProps {
  companyId: string;
  summary: CrmCompany360Response["contacts"]["data"]["summary"];
  onSelectContact: (contactId: string) => void;
}

/**
 * Danh bạ người liên hệ (CHỈ ĐỌC) gọi GET /career-center/companies/:id/contacts.
 * Career Center không có quyền thêm/sửa/xóa/đặt Primary.
 */
export function CrmCompanyContactsSection({
  companyId,
  summary,
  onSelectContact,
}: CrmCompanyContactsSectionProps): ReactElement {
  const [status, setStatus] = useState<ContactStatusFilter>("ACTIVE");
  const [searchInput, setSearchInput] = useState("");
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebounce(searchInput, 350);

  const query = useCrmCompanyContacts(companyId, {
    page,
    limit: PAGE_SIZE,
    status,
    search: debouncedSearch,
  });

  const items = query.data?.items ?? [];
  const meta = query.data?.meta;
  const totalPages = Math.max(meta?.totalPages ?? 1, 1);

  return (
    <section
      id="section-contacts"
      aria-label="Danh bạ người liên hệ doanh nghiệp"
      className="scroll-mt-24 rounded-panel border border-line bg-surface p-5 shadow-sm md:p-6"
    >
      {/* Header & Chỉ số tóm tắt */}
      <div className="flex flex-col gap-3 border-b border-line pb-4 md:flex-row md:items-start md:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-card border border-brand-200 bg-brand-50 text-brand-600">
            <Users className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-h3 font-bold text-ink">
              Danh bạ người liên hệ ({summary.totalContacts})
            </h2>
            <p className="text-small text-ink-2">
              Đầu mối nhân sự tuyển dụng của doanh nghiệp · Bấm một liên hệ để
              xem chi tiết
            </p>
          </div>
        </div>

        <span className="inline-flex w-fit items-center gap-1.5 rounded-pill border border-line bg-canvas px-3 py-1 text-caption font-medium text-ink-3">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Chỉ đọc</span>
        </span>
      </div>

      {/* Bộ lọc trạng thái tích hợp số lượng & tìm kiếm */}
      <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div
          role="tablist"
          aria-label="Lọc người liên hệ theo trạng thái"
          className="flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-pill border border-line bg-canvas p-1 no-scrollbar md:w-fit"
        >
          {STATUS_TABS.map((tab) => {
            const selected = status === tab.value;
            const tabCount =
              tab.value === "ACTIVE"
                ? summary.activeCount
                : tab.value === "INACTIVE"
                  ? summary.inactiveCount
                  : summary.totalContacts;

            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  setStatus(tab.value);
                  setPage(1);
                }}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-pill border px-3 py-1.5 text-small font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                  selected
                    ? tab.activeClass
                    : "border-transparent text-ink-2 hover:bg-surface/80 hover:text-ink",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "h-2 w-2 shrink-0 rounded-full",
                    selected && tab.value === "ALL" ? "bg-white" : tab.dotClass,
                  )}
                />
                <span>{tab.label}</span>
                <span
                  className={cn(
                    "rounded-pill px-1.5 py-0.5 text-[11px] leading-none tabular-nums",
                    selected
                      ? tab.value === "ALL"
                        ? "bg-white/20 text-white"
                        : "bg-surface/80 text-ink"
                      : "bg-subtle text-ink-3",
                  )}
                >
                  {tabCount}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2 md:flex-row md:items-center">
          <span className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-pill border border-info-border/60 bg-info-bg/40 px-2.5 py-1 text-caption font-semibold tabular-nums text-info-ink">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{summary.accountLinkedCount} có tài khoản</span>
          </span>

          <div className="relative w-full md:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              maxLength={100}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm theo tên, email, SĐT, chức vụ..."
              aria-label="Tìm người liên hệ"
              className="h-10 w-full rounded-input border border-line bg-canvas/75 pl-9 pr-8 text-small text-ink placeholder:text-ink-3 transition-colors hover:border-brand-500 hover:bg-surface focus:border-brand-600 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand-100 [&::-webkit-search-cancel-button]:appearance-none"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setPage(1);
                }}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xs p-1 text-ink-3 transition-colors hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Danh sách liên hệ */}
      <div className="mt-4">
        {query.isPending ? (
          <div className="space-y-2" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-14 animate-pulse rounded-card border border-line bg-subtle"
              />
            ))}
          </div>
        ) : query.isError ? (
          <div className="space-y-3">
            <Alert variant="danger" title="Không thể tải danh bạ liên hệ">
              {extractApiErrorMessage(
                query.error,
                "Đã xảy ra lỗi khi tải danh sách người liên hệ.",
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
        ) : items.length === 0 ? (
          <div className="rounded-card border border-line bg-canvas/50 p-8 text-center">
            <Users className="mx-auto h-8 w-8 text-ink-3" aria-hidden="true" />
            <p className="mt-2 text-small font-semibold text-ink">
              {debouncedSearch || status !== "ACTIVE"
                ? "Không tìm thấy người liên hệ phù hợp"
                : "Doanh nghiệp chưa có người liên hệ đang hoạt động"}
            </p>
            <p className="mt-1 text-small text-ink-2">
              {debouncedSearch || status !== "ACTIVE"
                ? "Hãy thử đổi từ khóa hoặc chuyển bộ lọc trạng thái."
                : "Chuyển sang tab Tất cả hoặc Ngừng hoạt động để kiểm tra lịch sử danh bạ."}
            </p>
          </div>
        ) : (
          <div
            className={cn(
              "transition-opacity",
              query.isFetching && "opacity-60",
            )}
          >
            {/* Mobile cards (< 768px) */}
            <div className="space-y-2.5 md:hidden">
              {items.map((contact) => (
                <button
                  key={contact.id}
                  type="button"
                  onClick={() => onSelectContact(contact.id)}
                  className={cn(
                    "w-full rounded-card border p-4 text-left transition-all hover:border-brand-400 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                    !contact.isActive
                      ? "border-line bg-subtle/50 text-ink-3"
                      : "border-line bg-surface",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <p
                        className={cn(
                          "text-body font-bold leading-snug",
                          contact.isActive ? "text-ink" : "text-ink-2",
                        )}
                      >
                        {contact.fullName}
                      </p>
                      <ContactRoleTags contact={contact} />
                    </div>
                    <ContactActiveStatusInline isActive={contact.isActive} />
                  </div>

                  <div className="mt-3 space-y-1 text-small text-ink-2">
                    <p className="flex items-center gap-2">
                      <Briefcase
                        className="h-3.5 w-3.5 shrink-0 text-ink-3"
                        aria-hidden="true"
                      />
                      <span className="truncate">
                        {contact.position ?? "Chưa cập nhật chức vụ"}
                      </span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Mail
                        className="h-3.5 w-3.5 shrink-0 text-brand-500"
                        aria-hidden="true"
                      />
                      <span className="break-all">{contact.email}</span>
                    </p>
                    <p className="flex items-center gap-2 tabular-nums">
                      <Phone
                        className="h-3.5 w-3.5 shrink-0 text-ink-3"
                        aria-hidden="true"
                      />
                      <span>{contact.phone ?? "Chưa cập nhật SĐT"}</span>
                    </p>
                  </div>
                </button>
              ))}
            </div>

            {/* Desktop table (>= 768px) */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-small">
                <thead>
                  <tr className="border-b border-line bg-brand-50/45 text-caption uppercase tracking-wider text-ink-3">
                    <th className="px-3.5 py-2.5 font-semibold">
                      Người liên hệ
                    </th>
                    <th className="px-3.5 py-2.5 font-semibold">Email</th>
                    <th className="px-3.5 py-2.5 font-semibold">SĐT</th>
                    <th className="px-3.5 py-2.5 font-semibold">Chức vụ</th>
                    <th className="px-3.5 py-2.5 font-semibold">Trạng thái</th>
                    <th className="px-3.5 py-2.5 text-right font-semibold">
                      Chi tiết
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {items.map((contact) => (
                    <tr
                      key={contact.id}
                      onClick={() => onSelectContact(contact.id)}
                      className={cn(
                        "group cursor-pointer align-middle transition-colors hover:bg-brand-50/40",
                        !contact.isActive && "bg-subtle/40 text-ink-3",
                      )}
                    >
                      <td className="min-w-[180px] px-3.5 py-3">
                        <p
                          className={cn(
                            "text-small font-semibold leading-snug group-hover:text-brand-text",
                            contact.isActive ? "text-ink" : "text-ink-2",
                          )}
                        >
                          {contact.fullName}
                        </p>
                        {(contact.isPrimary || contact.hasAccount) && (
                          <div className="mt-1">
                            <ContactRoleTags contact={contact} />
                          </div>
                        )}
                      </td>
                      <td className="break-words px-3.5 py-3">
                        {contact.email}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3 tabular-nums">
                        {contact.phone ?? "—"}
                      </td>
                      <td className="px-3.5 py-3">{contact.position ?? "—"}</td>
                      <td className="whitespace-nowrap px-3.5 py-3">
                        <ContactActiveStatusInline isActive={contact.isActive} />
                      </td>
                      <td
                        className="whitespace-nowrap px-3.5 py-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectContact(contact.id)}
                          aria-label={`Xem chi tiết người liên hệ ${contact.fullName}`}
                          className="inline-flex h-8 items-center gap-1.5 rounded-button border border-brand-200 bg-brand-50/75 px-3 text-small font-semibold text-brand-700 transition-colors hover:border-brand-600 hover:bg-brand-600 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Xem</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Phân trang */}
      {meta && meta.total > 0 && (
        <div className="mt-4 flex flex-col items-center justify-between gap-3 border-t border-line pt-4 md:flex-row">
          <span className="text-small tabular-nums text-ink-2">
            Trang <strong className="text-ink">{meta.page}</strong> /{" "}
            <strong className="text-ink">{totalPages}</strong> · {meta.total}{" "}
            người liên hệ
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="bg-surface"
              disabled={page <= 1 || query.isFetching}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>Trước</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="bg-surface"
              disabled={page >= totalPages || query.isFetching}
              onClick={() => setPage((p) => p + 1)}
            >
              <span>Sau</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
