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
  Award,
  BadgeCheck,
  Ban,
  Briefcase,
  Building2,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  FilterX,
  Handshake,
  Mail,
  PauseCircle,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { Alert, Button } from "@/components/ui";
import { getCompanyInitials } from "@/features/companies/utils/verificationDisplay";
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

const STATUS_TEXT_CLASS: Record<string, string> = {
  success: "text-success-ink",
  warning: "text-warning-ink",
  danger: "text-danger-ink",
  info: "text-info-ink",
  clay: "text-clay-ink",
  neutral: "text-neutral-ink",
};

const VERIFICATION_ICON: Record<CompanyVerificationStatus, ReactElement> = {
  PENDING: <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  APPROVED: <BadgeCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  REJECTED: <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  SUSPENDED: <Ban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
};

const RELATIONSHIP_ICON: Record<CompanyRelationshipStatus, ReactElement> = {
  NEW: <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  POTENTIAL: (
    <TrendingUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
  ),
  ACTIVE: <Handshake className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  PARTNER: <Award className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  INACTIVE: (
    <PauseCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
  ),
};

function VerificationBadge({
  status,
}: {
  status: CompanyVerificationStatus;
}): ReactElement {
  const meta = VERIFICATION_STATUS_META[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap text-small font-semibold",
        STATUS_TEXT_CLASS[meta.variant] ?? "text-ink",
      )}
    >
      {VERIFICATION_ICON[status]}
      <span>{meta.label}</span>
    </span>
  );
}

function RelationshipBadge({
  status,
}: {
  status: CompanyRelationshipStatus;
}): ReactElement {
  const meta = RELATIONSHIP_STATUS_META_MAP[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap text-small font-semibold",
        STATUS_TEXT_CLASS[meta.variant] ?? "text-ink",
      )}
    >
      {RELATIONSHIP_ICON[status]}
      <span>{meta.label}</span>
    </span>
  );
}

interface FilterSelectDropdownProps<T extends string> {
  label: string;
  icon: ReactNode;
  value: T | undefined;
  options: Array<{ value: T; label: string; dotClass?: string }>;
  onChange: (next: T | undefined) => void;
  allowClear?: boolean;
  align?: "left" | "right";
  heightClass?: string;
}

/** Dropdown lọc / sắp xếp đồng bộ Design System, bỏ popup mặc định */
function FilterSelectDropdown<T extends string>({
  label,
  icon,
  value,
  options,
  onChange,
  allowClear = true,
  align = "left",
  heightClass = "h-9",
}: FilterSelectDropdownProps<T>): ReactElement {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const selectedOption = options.find((opt) => opt.value === value);
  const isHighlighted = allowClear ? Boolean(selectedOption) : false;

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
          "inline-flex w-full items-center justify-between rounded-input border text-small transition-all",
          heightClass,
          isHighlighted || open
            ? "border-brand-500 bg-brand-50/90 text-brand-800 ring-2 ring-brand-100"
            : "border-line-strong bg-surface text-ink-2 hover:border-brand-500 hover:bg-brand-50/75 hover:text-brand-700",
        )}
      >
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
          className={cn(
            "inline-flex h-full flex-1 items-center justify-between gap-2 rounded-l-input pl-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
            isHighlighted && allowClear ? "pr-1.5" : "rounded-r-input pr-2.5",
          )}
        >
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <span className="shrink-0 text-ink-3" aria-hidden="true">
              {icon}
            </span>
            <span className="shrink-0 text-ink-3">{label}:</span>
            {selectedOption ? (
              <span className="inline-flex min-w-0 items-center gap-1.5 truncate font-semibold text-brand-700">
                {selectedOption.dotClass && (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "h-2 w-2 shrink-0 rounded-pill",
                      selectedOption.dotClass,
                    )}
                  />
                )}
                <span className="truncate">{selectedOption.label}</span>
              </span>
            ) : (
              <span className="font-medium text-ink">Tất cả</span>
            )}
          </span>
          <ChevronDown
            className={cn(
              "h-3.5 w-3.5 shrink-0 text-ink-3 transition-transform",
              open && "rotate-180",
            )}
            aria-hidden="true"
          />
        </button>

        {allowClear && selectedOption && (
          <button
            type="button"
            onClick={() => {
              onChange(undefined);
              setOpen(false);
            }}
            aria-label={`Bỏ lọc ${label}`}
            className="mr-1 shrink-0 rounded-xs p-1 text-brand-600 transition-colors hover:bg-brand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {open && (
        <ul
          role="listbox"
          aria-label={`Chọn ${label}`}
          className={cn(
            "absolute top-[calc(100%+6px)] z-30 min-w-[215px] rounded-card border border-line bg-surface p-1.5 shadow-lg",
            align === "right" ? "right-0" : "left-0",
          )}
        >
          {allowClear && (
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
                    ? "bg-brand-100 font-semibold text-brand-800"
                    : "text-ink hover:bg-brand-200 hover:text-brand-800",
                )}
              >
                <span>Tất cả</span>
                {value === undefined && (
                  <Check
                    className="h-4 w-4 text-brand-600"
                    aria-hidden="true"
                  />
                )}
              </button>
            </li>
          )}
          {options.map((opt) => {
            const selected = value === opt.value;
            return (
              <li key={opt.value}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(allowClear && selected ? undefined : opt.value);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-button px-2.5 py-2 text-left text-small transition-colors",
                    selected
                      ? "bg-brand-100 font-semibold text-brand-800"
                      : "text-ink hover:bg-brand-200 hover:text-brand-800",
                  )}
                >
                  <span className="inline-flex items-center gap-2">
                    {opt.dotClass && (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "h-2 w-2 shrink-0 rounded-pill",
                          opt.dotClass,
                        )}
                      />
                    )}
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

/** Ô nhập Lĩnh vực có gợi ý nhanh từ dữ liệu doanh nghiệp */
function IndustryFilterCombobox({
  value,
  suggestions,
  onChange,
}: {
  value: string;
  suggestions: string[];
  onChange: (next: string) => void;
}): ReactElement {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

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
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  const keyword = value.trim().toLowerCase();
  const filtered = suggestions.filter(
    (item) => !keyword || item.toLowerCase().includes(keyword),
  );

  return (
    <div ref={containerRef} className="relative md:col-span-3">
      <Briefcase
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3"
        aria-hidden="true"
      />
      <input
        type="text"
        value={value}
        maxLength={100}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          onChange(e.target.value);
          if (!open) setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
        }}
        placeholder="Lĩnh vực (VD: Công nghệ)"
        aria-label="Lọc theo lĩnh vực hoạt động"
        className="h-10 w-full rounded-input border border-line bg-canvas/75 pl-9 pr-9 text-small text-ink placeholder:text-ink-3 transition-colors hover:border-brand-500 hover:bg-surface focus:border-brand-600 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand-100"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Xóa bộ lọc lĩnh vực"
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xs p-1 text-ink-3 transition-colors hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}

      {open && filtered.length > 0 && (
        <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 rounded-card border border-line bg-surface p-1.5 shadow-lg">
          <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-ink-3">
            Lĩnh vực gợi ý
          </p>
          <ul className="max-h-48 space-y-0.5 overflow-y-auto">
            {filtered.map((item) => {
              const selected = item.toLowerCase() === keyword;
              return (
                <li key={item}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(item);
                      setOpen(false);
                    }}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-button px-2.5 py-1.5 text-left text-small transition-colors",
                      selected
                        ? "bg-brand-100 font-semibold text-brand-800"
                        : "text-ink hover:bg-brand-200 hover:text-brand-800",
                    )}
                  >
                    <span className="truncate">{item}</span>
                    {selected && (
                      <Check
                        className="h-3.5 w-3.5 shrink-0 text-brand-600"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

const AVATAR_TONES = [
  "border-brand-200 bg-brand-50 text-brand-700",
  "border-sand/60 bg-sand-100 text-sand-ink",
  "border-success-border/70 bg-success-bg text-success-ink",
  "border-clay-600/25 bg-clay-100 text-clay-ink",
  "border-info-border/60 bg-mauve-100 text-mauve-ink",
] as const;

/** Avatar doanh nghiệp phân màu pastel theo tên khi chưa có logo */
function CrmCompanyAvatar({
  name,
  logoUrl,
}: {
  name: string;
  logoUrl: string | null;
}): ReactElement {
  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt={`Logo ${name}`}
        className="h-10 w-10 shrink-0 rounded-full border border-line object-cover shadow-sm"
      />
    );
  }

  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  const toneClass = AVATAR_TONES[hash % AVATAR_TONES.length];

  return (
    <div
      className={cn(
        "flex h-10 w-10 shrink-0 items-center justify-center rounded-full border text-small font-bold",
        toneClass,
      )}
    >
      {getCompanyInitials(name)}
    </div>
  );
}

function CompanyMetaChips({
  industry,
  companySize,
}: {
  industry: string | null;
  companySize: string | null;
}): ReactElement | null {
  if (!industry && !companySize) return null;
  return (
    <div className="mt-1 flex flex-wrap items-center gap-1.5">
      {industry && (
        <span className="inline-flex items-center rounded-pill border border-brand-200/80 bg-brand-50/80 px-2 py-0.5 text-[11px] font-medium text-brand-700">
          {industry}
        </span>
      )}
      {companySize && (
        <span className="text-caption text-ink-3">{companySize}</span>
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
      <span className="inline-flex items-center gap-1.5 rounded-pill border border-warning-border/70 bg-warning-bg/70 px-2.5 py-0.5 text-caption font-medium text-warning-ink">
        <Users className="h-3.5 w-3.5" aria-hidden="true" />
        Chưa có liên hệ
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
      <p className="inline-flex items-center gap-1 text-caption text-ink-3 tabular-nums">
        <Phone className="h-3 w-3 shrink-0 text-brand-500" aria-hidden="true" />
        <span>{contact.phone || contact.email}</span>
      </p>
      {extraContacts > 0 && (
        <div>
          <span className="inline-flex items-center rounded-pill border border-info-border/60 bg-info-bg/70 px-2 py-0.5 text-[11px] font-medium text-info-ink">
            +{extraContacts} liên hệ khác
          </span>
        </div>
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

  const industrySuggestions = Array.from(
    new Set([
      ...items
        .map((item) => item.industry?.trim())
        .filter((val): val is string => Boolean(val)),
      "Công nghệ thông tin",
      "Phần mềm & AI",
      "Tài chính - Ngân hàng",
      "Thương mại & Dịch vụ",
    ]),
  );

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

      {/* Thanh công cụ: tìm kiếm, ngành, sắp xếp, lọc nhanh & active chips */}
      <section
        aria-label="Bộ lọc danh sách doanh nghiệp"
        className="rounded-panel border border-line bg-surface shadow-sm"
      >
        {/* Nhãn đầu thanh công cụ */}
        <div className="flex items-center justify-between gap-2 border-b border-line/70 px-4 py-2.5 md:px-5">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-xs bg-brand-50 text-brand-600">
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="text-caption font-bold uppercase tracking-wider text-ink-2">
              Tìm kiếm &amp; Bộ lọc đối tác
            </span>
          </div>
          {meta && (
            <span className="text-caption font-medium tabular-nums text-ink-3">
              {hasActiveFilters
                ? `${meta.total} kết quả phù hợp`
                : `Tổng ${meta.total} hồ sơ`}
            </span>
          )}
        </div>

        {/* Hàng 1: Ô tìm kiếm chìm + Lĩnh vực gợi ý + Custom Sort */}
        <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-12 md:px-5 md:py-4">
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
              className="h-10 w-full rounded-input border border-line bg-canvas/75 pl-9 pr-9 text-small text-ink placeholder:text-ink-3 transition-colors hover:border-brand-500 hover:bg-surface focus:border-brand-600 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand-100 [&::-webkit-search-cancel-button]:appearance-none"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput("")}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xs p-1 text-ink-3 transition-colors hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <IndustryFilterCombobox
            value={industryInput}
            suggestions={industrySuggestions}
            onChange={setIndustryInput}
          />

          <div className="flex items-center gap-2 md:col-span-4">
            <div className="min-w-0 flex-1">
              <FilterSelectDropdown
                label="Sắp xếp"
                icon={<ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />}
                value={sortBy}
                options={CRM_SORT_OPTIONS}
                allowClear={false}
                align="right"
                heightClass="h-10"
                onChange={(next) => {
                  if (next) updateParams({ sortBy: next }, true);
                }}
              />
            </div>

            <Button
              type="button"
              variant="outline"
              size="md"
              className="group h-11 shrink-0 gap-2 rounded-pill border-line-strong bg-surface px-2.5 text-ink-2 shadow-sm hover:border-brand-400 hover:bg-brand-100 hover:text-brand-800"
              onClick={() =>
                updateParams(
                  { sortOrder: sortOrder === "asc" ? "desc" : "asc" },
                  true,
                )
              }
              aria-pressed={sortOrder === "asc"}
              title={
                sortOrder === "asc"
                  ? "Đang sắp xếp tăng dần — bấm để chuyển giảm dần"
                  : "Đang sắp xếp giảm dần — bấm để chuyển tăng dần"
              }
              aria-label={
                sortOrder === "asc"
                  ? "Thứ tự tăng dần, bấm để đổi sang giảm dần"
                  : "Thứ tự giảm dần, bấm để đổi sang tăng dần"
              }
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-pill bg-brand-600 text-white shadow-sm transition-colors group-hover:bg-brand-700">
                {sortOrder === "asc" ? (
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                )}
              </span>
              <span className="hidden text-caption font-semibold desktop:inline">
                {sortOrder === "asc" ? "Tăng dần" : "Giảm dần"}
              </span>
            </Button>
          </div>
        </div>

        {/* Hàng 2: Dropdown lọc + Lối tắt lọc nhanh */}
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-2.5 border-t border-line bg-canvas/55 px-4 py-3 md:px-5",
            !hasActiveFilters && "rounded-b-panel",
          )}
        >
          <div className="flex flex-wrap items-center gap-2">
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
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-0.5 text-caption font-medium text-ink-3">
              Lọc nhanh:
            </span>
            <button
              type="button"
              aria-pressed={verificationStatus === "PENDING"}
              onClick={() =>
                updateParams({
                  verification:
                    verificationStatus === "PENDING" ? undefined : "PENDING",
                })
              }
              className={cn(
                "inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-1 text-caption font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                verificationStatus === "PENDING"
                  ? "border-warning-border bg-warning-bg text-warning-ink shadow-sm"
                  : "border-line bg-surface text-ink-2 hover:border-warning-border hover:bg-warning-bg/50 hover:text-warning-ink",
              )}
            >
              <span
                className="h-1.5 w-1.5 rounded-pill bg-warning-ink"
                aria-hidden="true"
              />
              Chờ thẩm định
            </button>

            <button
              type="button"
              aria-pressed={verificationStatus === "APPROVED"}
              onClick={() =>
                updateParams({
                  verification:
                    verificationStatus === "APPROVED" ? undefined : "APPROVED",
                })
              }
              className={cn(
                "inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-1 text-caption font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                verificationStatus === "APPROVED"
                  ? "border-success-border bg-success-bg text-success-ink shadow-sm"
                  : "border-line bg-surface text-ink-2 hover:border-success-border hover:bg-success-bg/50 hover:text-success-ink",
              )}
            >
              <span
                className="h-1.5 w-1.5 rounded-pill bg-success-ink"
                aria-hidden="true"
              />
              Đã xác minh
            </button>

            <button
              type="button"
              aria-pressed={relationshipStatus === "ACTIVE"}
              onClick={() =>
                updateParams({
                  relationship:
                    relationshipStatus === "ACTIVE" ? undefined : "ACTIVE",
                })
              }
              className={cn(
                "inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-1 text-caption font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                relationshipStatus === "ACTIVE"
                  ? "border-brand-500 bg-brand-100 text-brand-800 shadow-sm"
                  : "border-line bg-surface text-ink-2 hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700",
              )}
            >
              <span
                className="h-1.5 w-1.5 rounded-pill bg-brand-600"
                aria-hidden="true"
              />
              Đang hợp tác
            </button>
          </div>
        </div>

        {/* Hàng 3 (khi đang lọc): Active Filter Chips + Đặt lại */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-2 rounded-b-panel border-t border-line/70 bg-brand-50/40 px-4 py-2.5 text-caption md:px-5">
            <span className="font-semibold text-ink-3">Đang lọc:</span>

            {searchParam && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  updateParams({ search: undefined });
                }}
                className="inline-flex items-center gap-1 rounded-pill border border-brand-200 bg-surface px-2.5 py-0.5 font-medium text-ink transition-colors hover:border-danger-border hover:bg-danger-bg hover:text-danger-ink"
              >
                <span>Từ khóa: “{searchParam}”</span>
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            )}

            {industryParam && (
              <button
                type="button"
                onClick={() => {
                  setIndustryInput("");
                  updateParams({ industry: undefined });
                }}
                className="inline-flex items-center gap-1 rounded-pill border border-brand-200 bg-surface px-2.5 py-0.5 font-medium text-brand-700 transition-colors hover:border-danger-border hover:bg-danger-bg hover:text-danger-ink"
              >
                <span>Lĩnh vực: {industryParam}</span>
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            )}

            {verificationStatus && (
              <button
                type="button"
                onClick={() => updateParams({ verification: undefined })}
                className="inline-flex items-center gap-1.5 rounded-pill border border-brand-200 bg-surface px-2.5 py-0.5 font-medium text-ink transition-colors hover:border-danger-border hover:bg-danger-bg hover:text-danger-ink"
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-pill",
                    VERIFICATION_STATUS_META[verificationStatus].dotClass,
                  )}
                  aria-hidden="true"
                />
                <span>
                  Thẩm định:{" "}
                  {VERIFICATION_STATUS_META[verificationStatus].label}
                </span>
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            )}

            {relationshipStatus && (
              <button
                type="button"
                onClick={() => updateParams({ relationship: undefined })}
                className="inline-flex items-center gap-1.5 rounded-pill border border-brand-200 bg-surface px-2.5 py-0.5 font-medium text-ink transition-colors hover:border-danger-border hover:bg-danger-bg hover:text-danger-ink"
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-pill",
                    RELATIONSHIP_STATUS_META_MAP[relationshipStatus].dotClass,
                  )}
                  aria-hidden="true"
                />
                <span>
                  Quan hệ:{" "}
                  {RELATIONSHIP_STATUS_META_MAP[relationshipStatus].label}
                </span>
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={handleClearFilters}
              className="ml-auto inline-flex items-center gap-1 rounded-button px-2 py-1 font-semibold text-danger-ink transition-colors hover:bg-danger-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <FilterX className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Đặt lại</span>
            </button>
          </div>
        )}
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
                <div className="h-10 w-10 animate-pulse rounded-full bg-subtle" />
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
                      <CrmCompanyAvatar
                        name={company.name}
                        logoUrl={company.logoUrl}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[15px] font-semibold leading-snug text-ink">
                          {company.name}
                        </p>
                        <CompanyMetaChips
                          industry={company.industry}
                          companySize={company.companySize}
                        />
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
                  <tr className="border-b border-line bg-brand-50/45 text-caption uppercase tracking-wider text-ink-3">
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
                          <CrmCompanyAvatar
                            name={company.name}
                            logoUrl={company.logoUrl}
                          />
                          <div className="min-w-0">
                            <Link
                              to={crmDetailPath(company.id)}
                              onClick={(e) => e.stopPropagation()}
                              className="text-[15px] font-semibold leading-snug text-ink transition-colors group-hover:text-brand-text group-hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                            >
                              {company.name}
                            </Link>
                            <CompanyMetaChips
                              industry={company.industry}
                              companySize={company.companySize}
                            />
                            <div className="mt-1.5 flex flex-wrap items-center gap-2">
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
                          className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-button border border-brand-200 bg-brand-50/75 px-3 text-small font-semibold text-brand-700 transition-all duration-150 hover:border-brand-600 hover:bg-brand-600 hover:text-white hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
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
              <div className="flex flex-col gap-3 border-t border-line bg-canvas/55 px-4 py-3.5 text-small text-ink-2 md:flex-row md:items-center md:justify-between md:px-5">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <p className="tabular-nums">
                    Hiển thị{" "}
                    <strong className="text-ink">
                      {meta.total === 0 ? 0 : (meta.page - 1) * limit + 1}–
                      {Math.min(meta.page * limit, meta.total)}
                    </strong>{" "}
                    trong <strong className="text-ink">{meta.total}</strong>{" "}
                    doanh nghiệp
                  </p>

                  <div
                    role="group"
                    aria-label="Số dòng mỗi trang"
                    className="inline-flex items-center gap-1.5"
                  >
                    <span className="text-caption text-ink-3">Mỗi trang</span>
                    <div className="inline-flex items-center rounded-pill border border-line bg-surface p-0.5 shadow-sm">
                      {PAGE_SIZE_OPTIONS.map((size) => {
                        const active = limit === size;
                        return (
                          <button
                            key={size}
                            type="button"
                            aria-pressed={active}
                            onClick={() =>
                              updateParams({ limit: String(size) })
                            }
                            className={cn(
                              "rounded-pill px-2.5 py-1 text-caption font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                              active
                                ? "bg-brand-600 text-white shadow-sm"
                                : "text-ink-2 hover:bg-brand-50 hover:text-brand-700",
                            )}
                          >
                            {size}
                          </button>
                        );
                      })}
                    </div>
                  </div>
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
