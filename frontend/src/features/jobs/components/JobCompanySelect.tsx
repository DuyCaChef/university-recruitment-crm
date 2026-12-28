import { useEffect, useRef, useState, type ReactElement } from "react";
import { Building2, Check, ChevronDown, Loader2, Search, X } from "lucide-react";
import { useDebounce } from "@/shared/hooks/useDebounce";
import { cn } from "@/shared/lib/cn";
import { usePublicCompanies } from "../hooks/usePublicJobs";
import type { PublicCompanyItem } from "../types";

export interface JobCompanySelectProps {
  value: string | undefined;
  selectedCompanyName?: string;
  onChange: (company: PublicCompanyItem | undefined) => void;
}

/**
 * JobCompanySelect — Dropdown chọn doanh nghiệp đối tác đã APPROVED (GET /api/v1/jobs/companies).
 * Mặc định ưu tiên công ty đang có tin mở tuyển (hasActiveJobs=true) và hỗ trợ tìm kiếm không dấu.
 */
export function JobCompanySelect({
  value,
  selectedCompanyName,
  onChange,
}: JobCompanySelectProps): ReactElement {
  const [open, setOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [onlyActive, setOnlyActive] = useState(true);
  const [brokenLogos, setBrokenLogos] = useState<Set<string>>(() => new Set());

  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const debouncedKeyword = useDebounce(searchText, 300);

  const companiesQuery = usePublicCompanies(
    {
      page: 1,
      limit: 50,
      keyword: debouncedKeyword.trim() || undefined,
      hasActiveJobs: onlyActive,
    },
    { enabled: open || Boolean(value) },
  );

  const companies = companiesQuery.data?.items ?? [];
  const selectedCompany = companies.find((c) => c.id === value);
  const displayLabel =
    selectedCompany?.name ??
    selectedCompanyName ??
    (value ? "Doanh nghiệp đã chọn" : undefined);

  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 30);

    const handleOutside = (event: MouseEvent): void => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const markLogoBroken = (companyId: string): void => {
    setBrokenLogos((prev) => {
      if (prev.has(companyId)) return prev;
      const next = new Set(prev);
      next.add(companyId);
      return next;
    });
  };

  return (
    <div ref={containerRef} className="relative flex flex-col gap-1.5">
      <span className="text-small font-medium text-ink">
        Doanh nghiệp đối tác
      </span>

      <div
        className={cn(
          "flex h-12 w-full items-center rounded-card border bg-surface shadow-sm transition-all duration-150",
          open
            ? "border-brand-600 bg-brand-50 ring-4 ring-brand-100"
            : value
              ? "border-brand-300 bg-brand-50"
              : "border-line-strong bg-subtle hover:border-brand-400 hover:bg-brand-50",
        )}
      >
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
          className={cn(
            "flex h-full min-w-0 flex-1 items-center justify-between gap-3 rounded-l-input pl-2.5 text-left text-small focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
            value ? "pr-1" : "rounded-r-input pr-2.5",
          )}
        >
          <span className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-input bg-brand-100 text-brand-700">
              <Building2 className="h-4 w-4" aria-hidden="true" />
            </span>
            {displayLabel ? (
              <span className="truncate font-semibold text-ink">
                {displayLabel}
              </span>
            ) : (
              <span className="truncate font-medium text-ink-2">
                Tất cả doanh nghiệp
              </span>
            )}
          </span>
          <span
            className={cn(
              "inline-flex shrink-0 items-center gap-1 rounded-pill px-2.5 py-1 text-caption font-semibold transition-colors",
              open
                ? "bg-brand-600 text-white"
                : "bg-brand-100 text-brand-800",
            )}
          >
            <span>Chọn</span>
            <ChevronDown
              className={cn(
                "h-3.5 w-3.5 transition-transform duration-200",
                open && "rotate-180",
              )}
              aria-hidden="true"
            />
          </span>
        </button>

        {value && (
          <button
            type="button"
            onClick={() => {
              onChange(undefined);
              setOpen(false);
            }}
            aria-label="Bỏ lọc doanh nghiệp"
            className="mr-1.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-button text-brand-700 transition-colors hover:bg-brand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 overflow-hidden rounded-card border border-line bg-surface shadow-lg">
          {/* Ô tìm kiếm công ty */}
          <div className="border-b border-line p-2.5">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-3"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="search"
                value={searchText}
                onChange={(event) => setSearchText(event.target.value)}
                placeholder="Tìm tên công ty, lĩnh vực..."
                aria-label="Tìm doanh nghiệp đối tác"
                className="h-9 w-full rounded-input border border-line-strong bg-canvas pl-8 pr-3 text-small text-ink placeholder:text-ink-3 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
              />
            </div>

            <div className="mt-2 flex items-center justify-between gap-2">
              <button
                type="button"
                aria-pressed={onlyActive}
                onClick={() => setOnlyActive((prev) => !prev)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-0.5 text-caption font-semibold transition-colors",
                  onlyActive
                    ? "border-brand-300 bg-brand-50 text-brand-700"
                    : "border-line bg-subtle text-ink-2 hover:border-brand-300",
                )}
              >
                {onlyActive && (
                  <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                )}
                <span>Chỉ công ty đang tuyển</span>
              </button>
              {companiesQuery.isFetching && (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin text-brand-600"
                  aria-hidden="true"
                />
              )}
            </div>
          </div>

          <ul
            role="listbox"
            aria-label="Danh sách doanh nghiệp đối tác"
            className="max-h-64 overflow-y-auto p-1.5"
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
                    ? "bg-brand-100 font-semibold text-brand-800"
                    : "text-ink hover:bg-brand-200 hover:text-brand-800",
                )}
              >
                <span>Tất cả doanh nghiệp</span>
                {value === undefined && (
                  <Check
                    className="h-4 w-4 shrink-0 text-brand-600"
                    aria-hidden="true"
                  />
                )}
              </button>
            </li>

            {companiesQuery.isError ? (
              <li className="px-3 py-4 text-center text-small text-danger-ink">
                Không thể tải danh sách doanh nghiệp.
              </li>
            ) : !companiesQuery.isPending && companies.length === 0 ? (
              <li className="px-3 py-4 text-center text-small text-ink-3">
                Không tìm thấy doanh nghiệp phù hợp.
              </li>
            ) : (
              companies.map((company) => {
                const isSelected = value === company.id;
                const showLogo =
                  Boolean(company.logoUrl) && !brokenLogos.has(company.id);

                return (
                  <li key={company.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onChange(company);
                        setOpen(false);
                      }}
                      className={cn(
                        "flex w-full items-center justify-between gap-2.5 rounded-button px-2.5 py-2 text-left text-small transition-colors",
                        isSelected
                          ? "bg-brand-100 font-semibold text-brand-800"
                          : "text-ink hover:bg-brand-200 hover:text-brand-800",
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-input border border-line bg-subtle">
                          {showLogo ? (
                            <img
                              src={company.logoUrl as string}
                              alt=""
                              loading="lazy"
                              onError={() => markLogoBroken(company.id)}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <Building2
                              className="h-4 w-4 text-ink-3"
                              aria-hidden="true"
                            />
                          )}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-medium">
                            {company.name}
                          </span>
                          <span
                            className={cn(
                              "block truncate text-caption",
                              isSelected ? "text-brand-700" : "text-ink-3",
                            )}
                          >
                            {company.industry ?? "Chưa cập nhật lĩnh vực"}
                          </span>
                        </span>
                      </span>

                      <span className="flex shrink-0 items-center gap-1.5">
                        <span
                          className={cn(
                            "rounded-pill border px-2 py-0.5 text-caption font-semibold tabular-nums",
                            company.activeJobCount > 0
                              ? "border-success-border bg-sage-100 text-sage-ink"
                              : "border-line bg-subtle text-ink-3",
                          )}
                        >
                          {company.activeJobCount} tin
                        </span>
                        {isSelected && (
                          <Check
                            className="h-4 w-4 shrink-0 text-brand-600"
                            aria-hidden="true"
                          />
                        )}
                      </span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
