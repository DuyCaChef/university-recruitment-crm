import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Briefcase,
  Building2,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FilterX,
  Handshake,
  Mail,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { Alert, Badge, Button } from "@/components/ui";
import { CompanyLogoThumbnail } from "@/features/companies/components/CompanyApprovalMobileCard";
import { useDebounce } from "@/shared/hooks/useDebounce";
import { extractApiErrorMessage } from "@/shared/lib/apiError";
import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/formatDate";
import { useCrmCompanies } from "../hooks/useCrmCompanies";
import {
  CRM_SORT_OPTIONS,
  RELATIONSHIP_FILTER_OPTIONS,
  RELATIONSHIP_STATUS_META_MAP,
  VERIFICATION_FILTER_OPTIONS,
  VERIFICATION_STATUS_META,
  type CompanyRelationshipStatus,
  type CompanyVerificationStatus,
  type CrmCompanyListItem,
  type CrmCompanySortField,
  type CrmSortOrder,
} from "../types";

const PAGE_SIZE_OPTIONS = [10, 20, 50] as const;
const DEFAULT_PAGE_SIZE = 10;
const DEFAULT_SORT_BY: CrmCompanySortField = "createdAt";
const DEFAULT_SORT_ORDER: CrmSortOrder = "desc";

const VERIFICATION_VALUES = VERIFICATION_FILTER_OPTIONS.map((o) => o.value);
const RELATIONSHIP_VALUES = RELATIONSHIP_FILTER_OPTIONS.map((o) => o.value);
const SORT_VALUES = CRM_SORT_OPTIONS.map((o) => o.value);

/* ── Helpers đọc / ghi trạng thái bộ lọc trên URL ───────────────────────── */

function parsePositiveInt(raw: string | null, fallback: number): number {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

function parseEnum<T extends string>(
  raw: string | null,
  allowed: readonly T[],
): T | undefined {
  return raw && (allowed as readonly string[]).includes(raw)
    ? (raw as T)
    : undefined;
}

function crmDetailPath(companyId: string): string {
  return `/career-center/crm/companies/${companyId}`;
}

/* ── Thành phần nhỏ ──────────────────────────────────────────────────────── */

function VerificationBadge({
  status,
}: {
  status: CompanyVerificationStatus;
}): ReactElement {
  const meta = VERIFICATION_STATUS_META[status];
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

function RelationshipBadge({
  status,
}: {
  status: CompanyRelationshipStatus;
}): ReactElement {
  const meta = RELATIONSHIP_STATUS_META_MAP[status];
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

interface FilterSelectDropdownProps<T extends string> {
  label: string;
  icon: ReactNode;
  value: T | undefined;
  options: Array<{ value: T; label: string; dotClass: string }>;
  onChange: (next: T | undefined) => void;
}

/** Dropdown lọc gọn với chấm màu trạng thái và nút bỏ chọn nhanh */
function FilterSelectDropdown<T extends string>({
  label,
  icon,
  value,
  options,
  onChange,
}: FilterSelectDropdownProps<T>): ReactElement {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const selectedOption = options.find((opt) => opt.value === value);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent): void => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <div
        className={cn(
          "inline-flex h-9 items-center rounded-input border text-small transition-colors",
          selectedOption
            ? "border-brand-400 bg-brand-50/80 text-brand-800"
            : "border-line-strong bg-surface text-ink-2 hover:border-brand-400",
        )}
      >
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
          className="inline-flex h-full items-center gap-2 rounded-l-input pl-3 pr-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <span className="text-ink-3" aria-hidden="true">
            {icon}
          </span>
          <span className="text-ink-3">{label}:</span>
          {selectedOption ? (
            <span className="inline-flex items-center gap-1.5 font-semibold text-brand-700">
              <span
                aria-hidden="true"
                className={cn(
                  "h-2 w-2 shrink-0 rounded-pill",
                  selectedOption.dotClass,
                )}
              />
              {selectedOption.label}
            </span>
          ) : (
            <span className="font-medium text-ink">Tất cả</span>
          )}
          <ChevronDown
            className={cn(
              "h-3.5 w-3.5 text-ink-3 transition-transform",
              open && "rotate-180",
            )}
            aria-hidden="true"
          />
        </button>

        {selectedOption && (
          <button
            type="button"
            onClick={() => {
              onChange(undefined);
              setOpen(false);
            }}
            aria-label={`Bỏ lọc ${label}`}
            className="mr-1 rounded-xs p-1 text-brand-600 transition-colors hover:bg-brand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {open && (
        <ul
          role="listbox"
          aria-label={`Chọn ${label}`}
          className="absolute left-0 top-[calc(100%+6px)] z-30 min-w-[210px] rounded-card border border-line bg-surface p-1.5 shadow-lg"
        >
          <li>
            <button
              type="button"
              role="option"
              aria-selected={value === undefined}
              onClick={() => {
                onChange(undefined);
                setOpen(false);
              }}
              className={cn(
                "flex w-full items-center justify-between gap-2 rounded-button px-2.5 py-2 text-left text-small transition-colors",
                value === undefined
                  ? "bg-brand-50 font-semibold text-brand-700"
                  : "text-ink hover:bg-subtle",
              )}
            >
              <span>Tất cả</span>
              {value === undefined && (
                <Check className="h-4 w-4 text-brand-600" aria-hidden="true" />
              )}
            </button>
          </li>
          {options.map((opt) => {
            const selected = value === opt.value;
            return (
              <li key={opt.value}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(selected ? undefined : opt.value);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-button px-2.5 py-2 text-left text-small transition-colors",
                    selected
                      ? "bg-brand-50 font-semibold text-brand-700"
                      : "text-ink hover:bg-subtle",
                  )}
                >
                  <span className="inline-flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "h-2 w-2 shrink-0 rounded-pill",
                        opt.dotClass,
                      )}
                    />
                    <span>{opt.label}</span>
                  </span>
                  {selected && (
                    <Check
                      className="h-4 w-4 text-brand-600"
                      aria-hidden="true"
                    />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function PrimaryContactCell({
  company,
}: {
  company: CrmCompanyListItem;
}): ReactElement {
  const contact = company.primaryContact;

  if (!contact) {
    return (
      <span className="inline-flex items-center gap-1.5 text-caption text-warning-ink">
        <Users className="h-3.5 w-3.5" aria-hidden="true" />
        Chưa có liên hệ hoạt động
      </span>
    );
  }

  const extraContacts = Math.max(company.activeContactsCount - 1, 0);

  return (
    <div className="space-y-0.5">
      <p className="font-semibold text-ink">{contact.fullName}</p>
      {contact.position && (
        <p className="text-caption text-ink-2">{contact.position}</p>
      )}
      <p className="text-caption text-ink-3 tabular-nums">
        {contact.phone || contact.email}
      </p>
      {extraContacts > 0 && (
        <span className="inline-flex items-center rounded-pill border border-line bg-canvas px-1.5 py-0.5 text-[11px] font-medium text-ink-2">
          +{extraContacts} liên hệ khác
        </span>
      )}
    </div>
  );
}

function SortHeader({
  label,
  field,
  sortBy,
  sortOrder,
  onSort,
  className,
}: {
  label: string;
  field: CrmCompanySortField;
  sortBy: CrmCompanySortField;
  sortOrder: CrmSortOrder;
  onSort: (field: CrmCompanySortField) => void;
  className?: string;
}): ReactElement {
  const active = sortBy === field;
  const Icon = !active ? ArrowUpDown : sortOrder === "asc" ? ArrowUp : ArrowDown;

  return (
    <th
      scope="col"
      aria-sort={
        active ? (sortOrder === "asc" ? "ascending" : "descending") : "none"
      }
      className={cn("px-4 py-3 font-semibold", className)}
    >
      <button
        type="button"
        onClick={() => onSort(field)}
        className={cn(
          "inline-flex items-center gap-1 rounded-xs uppercase tracking-wider transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
          active ? "text-brand-700" : "text-ink-3",
        )}
      >
        {label}
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      </button>
    </th>
  );
}

/* ── Trang chính ─────────────────────────────────────────────────────────── */

export default function CrmCompaniesPage(): ReactElement {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Trạng thái bộ lọc được lưu trên URL để quay lại từ màn 360° vẫn giữ nguyên
  const page = parsePositiveInt(searchParams.get("page"), 1);
  const limit = parseEnum(
    searchParams.get("limit"),
    PAGE_SIZE_OPTIONS.map(String),
  )
    ? Number(searchParams.get("limit"))
    : DEFAULT_PAGE_SIZE;
  const verificationStatus = parseEnum(
    searchParams.get("verification"),
    VERIFICATION_VALUES,
  );
  const relationshipStatus = parseEnum(
    searchParams.get("relationship"),
    RELATIONSHIP_VALUES,
  );
  const sortBy =
    parseEnum(searchParams.get("sortBy"), SORT_VALUES) ?? DEFAULT_SORT_BY;
  const sortOrder =
    parseEnum(searchParams.get("sortOrder"), ["asc", "desc"] as const) ??
    DEFAULT_SORT_ORDER;
  const searchParam = searchParams.get("search") ?? "";
  const industryParam = searchParams.get("industry") ?? "";

  const [searchInput, setSearchInput] = useState(searchParam);
  const [industryInput, setIndustryInput] = useState(industryParam);
  const debouncedSearch = useDebounce(searchInput, 350);
  const debouncedIndustry = useDebounce(industryInput, 350);

  /** Cập nhật query string; mặc định đưa về trang 1 khi đổi bộ lọc */
  const updateParams = useCallback(
    (patch: Record<string, string | undefined>, keepPage = false): void => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries(patch).forEach(([key, val]) => {
            if (val === undefined || val === "") next.delete(key);
            else next.set(key, val);
          });
          if (!keepPage) next.delete("page");
          return next.toString() === prev.toString() ? prev : next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  useEffect(() => {
    updateParams({ search: debouncedSearch.trim() || undefined });
  }, [debouncedSearch, updateParams]);

  useEffect(() => {
    updateParams({ industry: debouncedIndustry.trim() || undefined });
  }, [debouncedIndustry, updateParams]);

  const query = useCrmCompanies({
    page,
    limit,
    search: searchParam,
    industry: industryParam,
    verificationStatus,
    relationshipStatus,
    sortBy,
    sortOrder,
  });

  const items = query.data?.items ?? [];
  const meta = query.data?.meta;
  const totalPages = Math.max(meta?.totalPages ?? 1, 1);

  const hasActiveFilters = Boolean(
    searchParam || industryParam || verificationStatus || relationshipStatus,
  );

  const handleClearFilters = (): void => {
    setSearchInput("");
    setIndustryInput("");
    updateParams({
      search: undefined,
      industry: undefined,
      verification: undefined,
      relationship: undefined,
    });
  };

  const handleSortField = (field: CrmCompanySortField): void => {
    if (field === sortBy) {
      updateParams({ sortOrder: sortOrder === "asc" ? "desc" : "asc" });
    } else {
      updateParams({
        sortBy: field,
        sortOrder: field === "name" ? "asc" : "desc",
      });
    }
  };

  const isInitialLoading = query.isPending;

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      {/* Header trang */}
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-pill border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-caption font-semibold text-brand-700">
            <Handshake className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Quan hệ đối tác (CRM)</span>
          </span>

          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <h1 className="text-h1 text-ink">Danh sách doanh nghiệp</h1>
            {meta && (
              <span className="rounded-pill border border-line bg-surface px-2.5 py-0.5 text-caption font-semibold tabular-nums text-ink-2 shadow-sm">
                {meta.total} doanh nghiệp
              </span>
            )}
          </div>

          <p className="mt-1 text-small text-ink-2">
            Tra cứu đối tác tuyển dụng, theo dõi trạng thái thẩm định và quan hệ
            hợp tác. Chọn một doanh nghiệp để xem hồ sơ 360°.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-fit bg-surface"
          onClick={() => void query.refetch()}
          isLoading={query.isFetching && !query.isPending}
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          <span>Làm mới</span>
        </Button>
      </div>

      {/* Thanh công cụ: tìm kiếm, ngành, sắp xếp, lọc trạng thái */}
      <section
        aria-label="Bộ lọc danh sách doanh nghiệp"
        className="space-y-4 rounded-panel border border-line bg-surface p-4 shadow-sm md:p-5"
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              maxLength={100}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Tìm theo tên, mã số thuế, email..."
              aria-label="Tìm doanh nghiệp theo tên, mã số thuế hoặc email"
              className="h-10 w-full rounded-input border border-line-strong bg-canvas/40 pl-9 pr-9 text-small text-ink placeholder:text-ink-3 transition-colors hover:border-brand-400 focus:border-brand-600 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand-100 [&::-webkit-search-cancel-button]:appearance-none"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput("")}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xs p-1 text-ink-3 transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="relative md:col-span-3">
            <Briefcase
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3"
              aria-hidden="true"
            />
            <input
              type="text"
              value={industryInput}
              maxLength={100}
              onChange={(e) => setIndustryInput(e.target.value)}
              placeholder="Lĩnh vực (VD: Công nghệ)"
              aria-label="Lọc theo lĩnh vực hoạt động"
              className="h-10 w-full rounded-input border border-line-strong bg-canvas/40 pl-9 pr-9 text-small text-ink placeholder:text-ink-3 transition-colors hover:border-brand-400 focus:border-brand-600 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
            {industryInput && (
              <button
                type="button"
                onClick={() => setIndustryInput("")}
                aria-label="Xóa bộ lọc lĩnh vực"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xs p-1 text-ink-3 transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 md:col-span-4">
            <div className="relative min-w-0 flex-1">
              <select
                aria-label="Sắp xếp theo"
                value={sortBy}
                onChange={(e) =>
                  updateParams({ sortBy: e.target.value }, true)
                }
                className="h-10 w-full appearance-none rounded-input border border-line-strong bg-surface pl-3 pr-8 text-small font-medium text-ink transition-colors hover:border-brand-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
              >
                {CRM_SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    Sắp xếp: {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3"
                aria-hidden="true"
              />
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-10 shrink-0 bg-surface px-3"
              onClick={() =>
                updateParams(
                  { sortOrder: sortOrder === "asc" ? "desc" : "asc" },
                  true,
                )
              }
              title={sortOrder === "asc" ? "Đang tăng dần" : "Đang giảm dần"}
              aria-label={
                sortOrder === "asc"
                  ? "Đang sắp xếp tăng dần, bấm để đổi sang giảm dần"
                  : "Đang sắp xếp giảm dần, bấm để đổi sang tăng dần"
              }
            >
              {sortOrder === "asc" ? (
                <ArrowUp className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              )}
              <span className="hidden md:inline">
                {sortOrder === "asc" ? "Tăng" : "Giảm"}
              </span>
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 border-t border-line/70 pt-3.5">
          <FilterSelectDropdown
            label="Thẩm định"
            icon={<ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />}
            value={verificationStatus}
            options={VERIFICATION_FILTER_OPTIONS}
            onChange={(next) => updateParams({ verification: next })}
          />
          <FilterSelectDropdown
            label="Quan hệ"
            icon={<Handshake className="h-3.5 w-3.5" aria-hidden="true" />}
            value={relationshipStatus}
            options={RELATIONSHIP_FILTER_OPTIONS}
            onChange={(next) => updateParams({ relationship: next })}
          />

          {hasActiveFilters && (
            <div className="flex flex-wrap items-center gap-3 md:ml-auto">
              {meta && (
                <span className="text-caption font-medium text-ink-3 tabular-nums">
                  {meta.total} kết quả phù hợp
                </span>
              )}
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex h-9 items-center gap-1.5 rounded-input border border-line bg-subtle/70 px-3 text-small font-semibold text-ink-2 transition-colors hover:border-danger-border hover:bg-danger-bg hover:text-danger-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <FilterX className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Xóa bộ lọc</span>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Danh sách */}
      <section
        aria-label="Danh sách doanh nghiệp CRM"
        aria-busy={query.isFetching}
        className="overflow-hidden rounded-panel border border-line bg-surface shadow-sm"
      >
        {isInitialLoading ? (
          <div className="space-y-px" aria-label="Đang tải danh sách">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center gap-3 p-4">
                <div className="h-10 w-10 animate-pulse rounded-input bg-subtle" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-1/3 animate-pulse rounded bg-subtle" />
                  <div className="h-3 w-1/2 animate-pulse rounded bg-subtle" />
                </div>
                <div className="hidden h-6 w-24 animate-pulse rounded-pill bg-subtle md:block" />
              </div>
            ))}
          </div>
        ) : query.isError ? (
          <div className="space-y-3 p-5">
            <Alert variant="danger" title="Không thể tải danh sách doanh nghiệp">
              {extractApiErrorMessage(
                query.error,
                "Đã xảy ra lỗi khi tải danh sách doanh nghiệp CRM.",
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
          <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-card border border-line bg-canvas text-ink-3">
              <Building2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="text-h3 text-ink">
              {hasActiveFilters
                ? "Không tìm thấy doanh nghiệp phù hợp"
                : "Chưa có doanh nghiệp nào trong CRM"}
            </h2>
            <p className="max-w-md text-small text-ink-2">
              {hasActiveFilters
                ? "Hãy thử đổi từ khóa hoặc nới lỏng bộ lọc thẩm định / quan hệ / lĩnh vực."
                : "Doanh nghiệp sẽ xuất hiện tại đây sau khi đăng ký tài khoản tuyển dụng."}
            </p>
            {hasActiveFilters && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-2 bg-surface"
                onClick={handleClearFilters}
              >
                <FilterX className="h-4 w-4" aria-hidden="true" />
                <span>Xóa bộ lọc</span>
              </Button>
            )}
          </div>
        ) : (
          <div
            className={cn(
              "transition-opacity",
              query.isFetching && "opacity-60",
            )}
          >
            {/* Mobile: danh sách thẻ, không trượt ngang */}
            <ul className="space-y-3 bg-canvas/40 p-3.5 md:hidden">
              {items.map((company) => (
                <li key={company.id}>
                  <Link
                    to={crmDetailPath(company.id)}
                    className="block rounded-card border border-line bg-surface p-4 shadow-sm transition-all hover:border-brand-400 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                  >
                    <div className="flex items-start gap-3">
                      <CompanyLogoThumbnail
                        name={company.name}
                        logoUrl={company.logoUrl}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold leading-snug text-ink">
                          {company.name}
                        </p>
                        {(company.industry || company.companySize) && (
                          <p className="mt-0.5 text-caption text-ink-3">
                            {[company.industry, company.companySize]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        )}
                      </div>
                      <ChevronRight
                        className="mt-1 h-4 w-4 shrink-0 text-ink-3"
                        aria-hidden="true"
                      />
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <VerificationBadge status={company.verificationStatus} />
                      <RelationshipBadge status={company.relationshipStatus} />
                    </div>

                    <div className="mt-3 space-y-1.5 text-small text-ink-2">
                      <p className="flex items-center gap-2">
                        <Mail
                          className="h-3.5 w-3.5 shrink-0 text-brand-500"
                          aria-hidden="true"
                        />
                        <span className="break-all">{company.email}</span>
                      </p>
                      <p className="flex items-center gap-2 tabular-nums">
                        <span className="rounded-xs border border-line bg-canvas px-1.5 py-0.5 font-mono text-caption">
                          MST: {company.taxCode ?? "Chưa cập nhật"}
                        </span>
                      </p>
                      {company.primaryContact ? (
                        <p className="flex items-center gap-2">
                          <Phone
                            className="h-3.5 w-3.5 shrink-0 text-ink-3"
                            aria-hidden="true"
                          />
                          <span>
                            {company.primaryContact.fullName}
                            {company.primaryContact.phone
                              ? ` · ${company.primaryContact.phone}`
                              : ""}
                          </span>
                        </p>
                      ) : (
                        <p className="flex items-center gap-2 text-warning-ink">
                          <Users
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          Chưa có liên hệ hoạt động
                        </p>
                      )}
                    </div>

                    <p className="mt-3 border-t border-line/70 pt-2 text-caption text-ink-3 tabular-nums">
                      Cập nhật {formatDate(company.updatedAt)}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>

            {/* Tablet & Desktop: bảng dữ liệu */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[860px] border-collapse text-left text-small">
                <thead>
                  <tr className="border-b border-line bg-canvas/70 text-caption uppercase tracking-wider text-ink-3">
                    <SortHeader
                      label="Doanh nghiệp"
                      field="name"
                      sortBy={sortBy}
                      sortOrder={sortOrder}
                      onSort={handleSortField}
                      className="px-5"
                    />
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Liên hệ chính
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Thẩm định
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Quan hệ
                    </th>
                    <SortHeader
                      label="Cập nhật"
                      field="updatedAt"
                      sortBy={sortBy}
                      sortOrder={sortOrder}
                      onSort={handleSortField}
                    />
                    <th scope="col" className="px-5 py-3">
                      <span className="sr-only">Xem hồ sơ 360°</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {items.map((company) => (
                    <tr
                      key={company.id}
                      onClick={() => navigate(crmDetailPath(company.id))}
                      className="group cursor-pointer transition-colors hover:bg-brand-50/40"
                    >
                      <td className="px-5 py-4 align-top">
                        <div className="flex items-start gap-3">
                          <CompanyLogoThumbnail
                            name={company.name}
                            logoUrl={company.logoUrl}
                          />
                          <div className="min-w-0">
                            <Link
                              to={crmDetailPath(company.id)}
                              onClick={(e) => e.stopPropagation()}
                              className="font-semibold text-ink transition-colors group-hover:text-brand-text group-hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                            >
                              {company.name}
                            </Link>
                            {(company.industry || company.companySize) && (
                              <p className="mt-0.5 text-caption text-ink-3">
                                {[company.industry, company.companySize]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </p>
                            )}
                            <div className="mt-1 flex flex-wrap items-center gap-2">
                              <span className="break-all text-small text-ink-2">
                                {company.email}
                              </span>
                              <span className="rounded-xs border border-line bg-canvas px-1.5 py-0.5 font-mono text-caption tabular-nums text-ink-2">
                                MST: {company.taxCode ?? "Chưa cập nhật"}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4 align-top">
                        <PrimaryContactCell company={company} />
                      </td>

                      <td className="px-4 py-4 align-top">
                        <VerificationBadge status={company.verificationStatus} />
                      </td>

                      <td className="px-4 py-4 align-top">
                        <RelationshipBadge status={company.relationshipStatus} />
                      </td>

                      <td className="whitespace-nowrap px-4 py-4 align-top text-caption text-ink-2 tabular-nums">
                        {formatDate(company.updatedAt)}
                        <p className="mt-0.5 text-ink-3">
                          Tạo {formatDate(company.createdAt)}
                        </p>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-right align-top">
                        <Link
                          to={crmDetailPath(company.id)}
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`Xem hồ sơ 360° của ${company.name}`}
                          className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-button border border-line-strong/80 bg-surface px-3 text-small font-semibold text-ink-2 transition-all duration-150 hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                        >
                          <span>Xem 360°</span>
                          <ChevronRight
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Phân trang */}
            {meta && (
              <div className="flex flex-col gap-3 border-t border-line bg-canvas/50 px-4 py-3 text-small text-ink-2 md:flex-row md:items-center md:justify-between md:px-5">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <p className="tabular-nums">
                    Trang <strong className="text-ink">{meta.page}</strong> /{" "}
                    <strong className="text-ink">{totalPages}</strong> • Tổng{" "}
                    <strong className="text-ink">{meta.total}</strong> doanh
                    nghiệp
                  </p>
                  <label className="inline-flex items-center gap-2">
                    <span className="text-ink-3">Hiển thị</span>
                    <select
                      value={limit}
                      onChange={(e) =>
                        updateParams({ limit: e.target.value })
                      }
                      aria-label="Số dòng mỗi trang"
                      className="h-8 rounded-input border border-line-strong bg-surface px-2 text-small font-medium text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
                    >
                      {PAGE_SIZE_OPTIONS.map((size) => (
                        <option key={size} value={size}>
                          {size} / trang
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2 md:flex md:items-center">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-10 bg-surface md:h-9"
                    disabled={meta.page <= 1 || query.isFetching}
                    onClick={() =>
                      updateParams({ page: String(Math.max(1, page - 1)) }, true)
                    }
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    <span>Trước</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-10 bg-surface md:h-9"
                    disabled={meta.page >= totalPages || query.isFetching}
                    onClick={() =>
                      updateParams({ page: String(page + 1) }, true)
                    }
                  >
                    <span>Sau</span>
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
