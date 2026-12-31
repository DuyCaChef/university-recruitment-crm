import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactElement,
} from "react";
import { isAxiosError } from "axios";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  Briefcase,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  FilterX,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { getStoredUser } from "@/features/auth/utils/authSession";
import { studentProfileApi } from "@/features/students/api/studentProfileApi";
import { STUDENT_PROFILE_QUERY_KEYS } from "@/features/students/hooks/useStudentProfileQueries";
import { usePermission } from "@/shared/hooks/usePermission";
import { extractApiErrorMessage } from "@/shared/lib/apiError";
import { cn } from "@/shared/lib/cn";
import { formatCurrency } from "@/shared/lib/formatCurrency";
import { jobDiscoveryApi } from "../api/jobsApi";
import { PUBLIC_JOB_QUERY_KEYS } from "../api/queryKeys";
import { JobDiscoveryCard } from "../components/JobDiscoveryCard";
import { JobDiscoveryFilterPanel } from "../components/JobDiscoveryFilterPanel";
import { JobDiscoverySkeleton } from "../components/JobDiscoverySkeleton";
import {
  EMPLOYMENT_TYPE_LABELS,
  formatDateOnlyVi,
  getTodayVnDateString,
  WORK_MODE_LABELS,
} from "../constants/jobDisplay";
import {
  countActivePublicJobFilters,
  parsePublicJobSearchParams,
  PUBLIC_JOB_PAGE_SIZES,
  serializePublicJobSearchParams,
} from "../constants/jobDiscoveryDisplay";
import { usePublicJobs } from "../hooks/usePublicJobs";
import type {
  EmploymentType,
  PublicCompanyItem,
  PublicJobDetail,
  PublicJobListItem,
  QueryPublicJobsParams,
  WorkMode,
} from "../types";

interface QuickFilterChip {
  id: string;
  label: string;
  kind: "all" | "employmentType" | "workMode";
  value?: EmploymentType | WorkMode;
}

const QUICK_TYPE_CHIPS: readonly QuickFilterChip[] = [
  { id: "all", label: "Tất cả", kind: "all" },
  {
    id: "emp-internship",
    label: "Thực tập",
    kind: "employmentType",
    value: "INTERNSHIP",
  },
  {
    id: "emp-fulltime",
    label: "Toàn thời gian",
    kind: "employmentType",
    value: "FULL_TIME",
  },
  {
    id: "emp-parttime",
    label: "Bán thời gian",
    kind: "employmentType",
    value: "PART_TIME",
  },
  {
    id: "emp-contract",
    label: "Hợp đồng",
    kind: "employmentType",
    value: "CONTRACT",
  },
];

const QUICK_WORKMODE_CHIPS: readonly QuickFilterChip[] = [
  {
    id: "wm-onsite",
    label: "Tại văn phòng",
    kind: "workMode",
    value: "ONSITE",
  },
  {
    id: "wm-hybrid",
    label: "Linh hoạt",
    kind: "workMode",
    value: "HYBRID",
  },
  { id: "wm-remote", label: "Từ xa", kind: "workMode", value: "REMOTE" },
];

interface PageSizeDropdownProps {
  value: number;
  onChange: (next: number) => void;
}

function PageSizeDropdown({
  value,
  onChange,
}: PageSizeDropdownProps): ReactElement {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent): void => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Số tin hiển thị mỗi trang"
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          "inline-flex h-9 items-center gap-1.5 rounded-input border px-2.5 text-caption font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
          open
            ? "border-brand-500 bg-brand-50 text-brand-800"
            : "border-line-strong bg-surface text-ink hover:border-brand-400",
        )}
      >
        <span className="tabular-nums">{value} tin / trang</span>
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 text-ink-3 transition-transform duration-150",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label="Chọn số tin mỗi trang"
          className="absolute right-0 top-[calc(100%+6px)] z-30 min-w-[140px] rounded-card border border-line bg-surface p-1 shadow-lg"
        >
          {PUBLIC_JOB_PAGE_SIZES.map((size) => {
            const selected = size === value;
            return (
              <li key={size}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(size);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-button px-2.5 py-1.5 text-left text-small transition-colors",
                    selected
                      ? "bg-brand-100 font-semibold text-brand-800"
                      : "text-ink hover:bg-brand-200 hover:text-brand-800",
                  )}
                >
                  <span className="tabular-nums">{size} tin / trang</span>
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
      )}
    </div>
  );
}

/**
 * JobDiscoveryPage — Trang Danh sách & Tìm kiếm việc làm công khai (Module 07).
 * - Phương án B: Sidebar lọc nâng cao gọn (sticky trên desktop) + lưới 2 cột Editorial Clean Card.
 * - Nút Lưu / Bỏ lưu nhanh trực tiếp trên từng thẻ (dành cho STUDENT có JOB_BOOKMARK).
 */
export function JobDiscoveryPage(): ReactElement {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const storedUser = getStoredUser();
  const isStudent = storedUser?.roles?.includes("STUDENT") ?? false;
  const hasBookmarkPermission = usePermission("JOB_BOOKMARK");
  const studentProfileQuery = useQuery({
    queryKey: STUDENT_PROFILE_QUERY_KEYS.profile,
    queryFn: studentProfileApi.getProfile,
    enabled: isStudent,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  const canBookmark =
    isStudent &&
    hasBookmarkPermission &&
    Boolean(studentProfileQuery.data?.id);
  const resultsTopRef = useRef<HTMLDivElement>(null);

  const searchParamsString = searchParams.toString();
  const params = useMemo(
    () => parsePublicJobSearchParams(new URLSearchParams(searchParamsString)),
    [searchParamsString],
  );

  const currentPage = params.page ?? 1;
  const currentLimit = params.limit ?? 10;
  const fromUrl = searchParamsString
    ? `/student/jobs?${searchParamsString}`
    : "/student/jobs";

  const externalKeyword = params.keyword ?? "";
  const externalLocation = params.location ?? "";

  const [keywordState, setKeywordState] = useState<{
    synced: string;
    value: string;
  }>({ synced: externalKeyword, value: externalKeyword });
  const [locationState, setLocationState] = useState<{
    synced: string;
    value: string;
  }>({ synced: externalLocation, value: externalLocation });
  const [selectedCompany, setSelectedCompany] = useState<
    { id: string; name: string } | undefined
  >(undefined);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [pendingBookmarkJobIds, setPendingBookmarkJobIds] = useState<
    Set<string>
  >(() => new Set());
  const [cardBookmarkNotice, setCardBookmarkNotice] = useState<{
    kind: "info" | "danger";
    message: string;
  } | null>(null);

  const keywordDraft =
    keywordState.synced === externalKeyword
      ? keywordState.value
      : externalKeyword;
  const locationDraft =
    locationState.synced === externalLocation
      ? locationState.value
      : externalLocation;

  const keywordTimerRef = useRef<number | null>(null);
  const locationTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (keywordTimerRef.current !== null) {
        window.clearTimeout(keywordTimerRef.current);
      }
      if (locationTimerRef.current !== null) {
        window.clearTimeout(locationTimerRef.current);
      }
    };
  }, []);

  const jobsQuery = usePublicJobs(params);
  const jobs = useMemo(
    () => jobsQuery.data?.items ?? [],
    [jobsQuery.data?.items],
  );
  const meta = jobsQuery.data?.meta;
  const total = meta?.total ?? 0;
  const totalPages = meta?.totalPages ?? 0;
  const todayVn = getTodayVnDateString();
  const activeFilterCount = countActivePublicJobFilters(params);

  const matchedCompanyInResults = useMemo(() => {
    if (!params.companyId) return undefined;
    return jobs.find((j) => j.company.id === params.companyId)?.company.name;
  }, [jobs, params.companyId]);

  const effectiveCompanyName =
    selectedCompany && selectedCompany.id === params.companyId
      ? selectedCompany.name
      : matchedCompanyInResults;

  const syncCardBookmarkCache = useCallback(
    (jobId: string, isBookmarked: boolean): void => {
      queryClient.setQueryData<PublicJobDetail>(
        PUBLIC_JOB_QUERY_KEYS.detail(jobId),
        (current) => (current ? { ...current, isBookmarked } : current),
      );
    },
    [queryClient],
  );

  const invalidateBookmarkQueries = useCallback(
    async (jobId: string): Promise<void> => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: PUBLIC_JOB_QUERY_KEYS.detail(jobId),
        }),
        queryClient.invalidateQueries({
          queryKey: PUBLIC_JOB_QUERY_KEYS.lists(),
        }),
        queryClient.invalidateQueries({
          queryKey: PUBLIC_JOB_QUERY_KEYS.bookmarks(),
        }),
      ]);
    },
    [queryClient],
  );

  const handleToggleCardBookmark = useCallback(
    (job: PublicJobListItem): void => {
      if (!canBookmark || pendingBookmarkJobIds.has(job.id)) return;

      const targetJobId = job.id;
      const shouldBookmark = !job.isBookmarked;

      setCardBookmarkNotice(null);
      setPendingBookmarkJobIds((prev) => {
        const next = new Set(prev);
        next.add(targetJobId);
        return next;
      });

      const run = async (): Promise<void> => {
        try {
          const result = shouldBookmark
            ? await jobDiscoveryApi.createPublicJobBookmark(targetJobId)
            : await jobDiscoveryApi.removePublicJobBookmark(targetJobId);
          syncCardBookmarkCache(result.jobId, result.isBookmarked);
          await invalidateBookmarkQueries(targetJobId);
        } catch (error) {
          const status = isAxiosError(error)
            ? error.response?.status
            : undefined;

          if (status === 401) {
            navigate("/login", { replace: true, state: { from: location } });
            return;
          }

          if (status === 409 && shouldBookmark) {
            syncCardBookmarkCache(targetJobId, true);
            await invalidateBookmarkQueries(targetJobId);
            setCardBookmarkNotice({
              kind: "info",
              message: "Tin này đã được lưu trước đó.",
            });
            return;
          }

          if (status === 404 && !shouldBookmark) {
            syncCardBookmarkCache(targetJobId, false);
            await invalidateBookmarkQueries(targetJobId);
            setCardBookmarkNotice({
              kind: "info",
              message: "Tin này đã được bỏ lưu trước đó.",
            });
            return;
          }

          if (status === 404 && shouldBookmark) {
            await invalidateBookmarkQueries(targetJobId);
            setCardBookmarkNotice({
              kind: "danger",
              message: "Tin tuyển dụng không còn khả dụng.",
            });
            return;
          }

          setCardBookmarkNotice({
            kind: "danger",
            message: extractApiErrorMessage(
              error,
              status === 403
                ? "Tài khoản hiện chưa đủ điều kiện để lưu tin tuyển dụng."
                : "Không thể cập nhật trạng thái lưu tin. Vui lòng thử lại.",
            ),
          });
        } finally {
          setPendingBookmarkJobIds((prev) => {
            const next = new Set(prev);
            next.delete(targetJobId);
            return next;
          });
        }
      };

      void run();
    },
    [
      canBookmark,
      invalidateBookmarkQueries,
      location,
      navigate,
      pendingBookmarkJobIds,
      syncCardBookmarkCache,
    ],
  );

  // Cập nhật URL params giữ đồng bộ & tự động reset về trang 1 khi đổi bộ lọc
  const patchParams = useCallback(
    (patch: Partial<QueryPublicJobsParams>, resetPage = true): void => {
      setSearchParams(
        (prev) => {
          const current = parsePublicJobSearchParams(prev);
          const next: QueryPublicJobsParams = {
            ...current,
            ...patch,
            page: resetPage ? 1 : (patch.page ?? current.page ?? 1),
          };
          return serializePublicJobSearchParams(next);
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const handleKeywordChange = (nextValue: string): void => {
    setKeywordState({ synced: externalKeyword, value: nextValue });
    if (keywordTimerRef.current !== null) {
      window.clearTimeout(keywordTimerRef.current);
    }
    keywordTimerRef.current = window.setTimeout(() => {
      const normalized = nextValue.trim() || undefined;
      if (normalized !== params.keyword) {
        patchParams({ keyword: normalized });
      }
      keywordTimerRef.current = null;
    }, 300);
  };

  const handleLocationChange = (nextValue: string): void => {
    setLocationState({ synced: externalLocation, value: nextValue });
    if (locationTimerRef.current !== null) {
      window.clearTimeout(locationTimerRef.current);
    }
    locationTimerRef.current = window.setTimeout(() => {
      const normalized = nextValue.trim() || undefined;
      if (normalized !== params.location) {
        patchParams({ location: normalized });
      }
      locationTimerRef.current = null;
    }, 300);
  };

  const clearKeyword = useCallback((): void => {
    if (keywordTimerRef.current !== null) {
      window.clearTimeout(keywordTimerRef.current);
      keywordTimerRef.current = null;
    }
    setKeywordState({ synced: "", value: "" });
    patchParams({ keyword: undefined });
  }, [patchParams]);

  const clearLocation = useCallback((): void => {
    if (locationTimerRef.current !== null) {
      window.clearTimeout(locationTimerRef.current);
      locationTimerRef.current = null;
    }
    setLocationState({ synced: "", value: "" });
    patchParams({ location: undefined });
  }, [patchParams]);

  // Khóa cuộn body & hỗ trợ Escape khi mở Drawer lọc mobile/tablet
  useEffect(() => {
    if (!filterDrawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") setFilterDrawerOpen(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [filterDrawerOpen]);

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (keywordTimerRef.current !== null) {
      window.clearTimeout(keywordTimerRef.current);
      keywordTimerRef.current = null;
    }
    if (locationTimerRef.current !== null) {
      window.clearTimeout(locationTimerRef.current);
      locationTimerRef.current = null;
    }
    const nextKeyword = keywordDraft.trim();
    const nextLocation = locationDraft.trim();
    setKeywordState({ synced: nextKeyword, value: nextKeyword });
    setLocationState({ synced: nextLocation, value: nextLocation });
    patchParams({
      keyword: nextKeyword || undefined,
      location: nextLocation || undefined,
    });
    resultsTopRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const handleSelectCompany = useCallback(
    (company: PublicCompanyItem | undefined): void => {
      setSelectedCompany(
        company ? { id: company.id, name: company.name } : undefined,
      );
      patchParams({ companyId: company?.id });
    },
    [patchParams],
  );

  const handleResetAll = useCallback((): void => {
    if (keywordTimerRef.current !== null) {
      window.clearTimeout(keywordTimerRef.current);
      keywordTimerRef.current = null;
    }
    if (locationTimerRef.current !== null) {
      window.clearTimeout(locationTimerRef.current);
      locationTimerRef.current = null;
    }
    setKeywordState({ synced: "", value: "" });
    setLocationState({ synced: "", value: "" });
    setSelectedCompany(undefined);
    setSearchParams(
      serializePublicJobSearchParams({ page: 1, limit: currentLimit }),
      { replace: true },
    );
  }, [currentLimit, setSearchParams]);

  const handleQuickChipClick = (chip: QuickFilterChip): void => {
    if (chip.kind === "all") {
      patchParams({ employmentType: undefined, workMode: undefined });
      return;
    }
    if (chip.kind === "employmentType") {
      const value = chip.value as EmploymentType;
      patchParams({
        employmentType: params.employmentType === value ? undefined : value,
      });
      return;
    }
    const value = chip.value as WorkMode;
    patchParams({
      workMode: params.workMode === value ? undefined : value,
    });
  };

  const goToPage = (nextPage: number): void => {
    if (nextPage < 1 || (totalPages > 0 && nextPage > totalPages)) return;
    patchParams({ page: nextPage }, false);
    resultsTopRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const activeFilterChips = useMemo(() => {
    const chips: Array<{
      id: string;
      label: string;
      kind:
      | "keyword"
      | "location"
      | "companyId"
      | "industry"
      | "employmentType"
      | "workMode"
      | "skill"
      | "salary"
      | "deadline";
      value?: string;
    }> = [];

    if (params.keyword) {
      chips.push({
        id: "keyword",
        kind: "keyword",
        label: `Từ khóa: "${params.keyword}"`,
      });
    }
    if (params.location) {
      chips.push({
        id: "location",
        kind: "location",
        label: `Địa điểm: ${params.location}`,
      });
    }
    if (params.companyId) {
      chips.push({
        id: "companyId",
        kind: "companyId",
        label: `Công ty: ${effectiveCompanyName ?? "Đã chọn"}`,
      });
    }
    if (params.industry) {
      chips.push({
        id: "industry",
        kind: "industry",
        label: `Lĩnh vực: ${params.industry}`,
      });
    }
    if (params.employmentType) {
      chips.push({
        id: "employmentType",
        kind: "employmentType",
        label: EMPLOYMENT_TYPE_LABELS[params.employmentType],
      });
    }
    if (params.workMode) {
      chips.push({
        id: "workMode",
        kind: "workMode",
        label: WORK_MODE_LABELS[params.workMode],
      });
    }
    if (params.skills && params.skills.length > 0) {
      for (const skill of params.skills) {
        chips.push({
          id: `skill-${skill}`,
          kind: "skill",
          value: skill,
          label: `Kỹ năng: ${skill}`,
        });
      }
    }
    if (params.salaryMin !== undefined || params.salaryMax !== undefined) {
      const salaryLabel =
        params.salaryMin !== undefined && params.salaryMax !== undefined
          ? `${formatCurrency(params.salaryMin)} – ${formatCurrency(params.salaryMax)}`
          : params.salaryMin !== undefined
            ? `Từ ${formatCurrency(params.salaryMin)}`
            : `Đến ${formatCurrency(params.salaryMax as number)}`;
      chips.push({
        id: "salary",
        kind: "salary",
        label: `Lương: ${salaryLabel}`,
      });
    }
    if (params.deadlineFrom || params.deadlineTo) {
      const deadlineLabel =
        params.deadlineFrom && params.deadlineTo
          ? `${formatDateOnlyVi(params.deadlineFrom)} – ${formatDateOnlyVi(params.deadlineTo)}`
          : params.deadlineFrom
            ? `Từ ${formatDateOnlyVi(params.deadlineFrom)}`
            : `Đến ${formatDateOnlyVi(params.deadlineTo)}`;
      chips.push({
        id: "deadline",
        kind: "deadline",
        label: `Hạn: ${deadlineLabel}`,
      });
    }

    return chips;
  }, [effectiveCompanyName, params]);

  const handleRemoveChip = (
    chip: (typeof activeFilterChips)[number],
  ): void => {
    switch (chip.kind) {
      case "keyword":
        clearKeyword();
        return;
      case "location":
        clearLocation();
        return;
      case "companyId":
        handleSelectCompany(undefined);
        return;
      case "industry":
        patchParams({ industry: undefined });
        return;
      case "employmentType":
        patchParams({ employmentType: undefined });
        return;
      case "workMode":
        patchParams({ workMode: undefined });
        return;
      case "skill": {
        const next = params.skills?.filter((s) => s !== chip.value);
        patchParams({
          skills: next && next.length > 0 ? next : undefined,
        });
        return;
      }
      case "salary":
        patchParams({ salaryMin: undefined, salaryMax: undefined });
        return;
      case "deadline":
        patchParams({ deadlineFrom: undefined, deadlineTo: undefined });
        return;
    }
  };

  const effectiveTotalPages = Math.max(totalPages, 1);

  const visiblePageNumbers = useMemo((): Array<
    number | "ellipsis-left" | "ellipsis-right"
  > => {
    if (effectiveTotalPages <= 7) {
      return Array.from({ length: effectiveTotalPages }, (_, idx) => idx + 1);
    }

    const pages: Array<number | "ellipsis-left" | "ellipsis-right"> = [1];
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(effectiveTotalPages - 1, currentPage + 1);

    if (start > 2) {
      pages.push("ellipsis-left");
    }
    for (let p = start; p <= end; p += 1) {
      pages.push(p);
    }
    if (end < effectiveTotalPages - 1) {
      pages.push("ellipsis-right");
    }

    pages.push(effectiveTotalPages);
    return pages;
  }, [currentPage, effectiveTotalPages]);

  const startIndex = total === 0 ? 0 : (currentPage - 1) * currentLimit + 1;
  const endIndex = Math.min(total, currentPage * currentLimit);

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      {/* ── Hero Discovery gọn (tối ưu above-the-fold trên laptop) ── */}
      <section
        aria-label="Tìm kiếm việc làm AGU"
        className="agu-signature-hero relative isolate overflow-hidden rounded-panel border border-brand-700/20 p-4 text-white shadow-md md:p-5"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-28 h-64 w-64 rounded-full border-[36px] border-white/[0.06]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-1/3 h-44 w-44 rounded-full bg-sand/15 blur-3xl"
        />

        <div className="relative z-10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-h2 leading-tight text-white">
                Khám phá việc làm AGU
              </h1>
              <span className="inline-flex items-center gap-1 rounded-pill border border-white/20 bg-white/10 px-2.5 py-0.5 text-caption font-semibold text-white">
                <ShieldCheck
                  className="h-3.5 w-3.5 text-sand"
                  aria-hidden="true"
                />
                <span>Đã xác thực & còn hạn</span>
              </span>
            </div>

            {meta && !jobsQuery.isPending && (
              <div className="inline-flex shrink-0 items-center gap-1.5 rounded-pill border border-white/20 bg-white/10 px-3 py-1 backdrop-blur-sm">
                <Briefcase
                  className="h-3.5 w-3.5 text-sand"
                  aria-hidden="true"
                />
                <span className="text-caption font-semibold tabular-nums text-white">
                  {total} tin đang tuyển
                </span>
              </div>
            )}
          </div>

          {/* Form tìm kiếm chính */}
          <form
            onSubmit={handleSearchSubmit}
            className="grid grid-cols-1 gap-2 rounded-card border border-white/25 bg-white/10 p-1.5 shadow-md backdrop-blur-sm md:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)_auto]"
          >
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3"
                aria-hidden="true"
              />
              <input
                type="text"
                enterKeyHint="search"
                value={keywordDraft}
                onChange={(event) => handleKeywordChange(event.target.value)}
                placeholder="Vị trí, kỹ năng, tên công ty (gõ không dấu OK)..."
                aria-label="Tìm theo từ khóa việc làm"
                className="h-10 w-full rounded-input bg-surface pl-10 pr-9 text-small text-ink placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-sand"
              />
              {keywordDraft && (
                <button
                  type="button"
                  onClick={clearKeyword}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-button text-ink-3 transition-colors hover:bg-subtle hover:text-ink"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="relative">
              <MapPin
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3"
                aria-hidden="true"
              />
              <input
                type="text"
                enterKeyHint="search"
                value={locationDraft}
                onChange={(event) => handleLocationChange(event.target.value)}
                placeholder="Địa điểm (An Giang, Cần Thơ, TP.HCM...)"
                aria-label="Lọc theo địa điểm làm việc"
                className="h-10 w-full rounded-input bg-surface pl-10 pr-9 text-small text-ink placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-sand"
              />
              {locationDraft && (
                <button
                  type="button"
                  onClick={clearLocation}
                  aria-label="Xóa địa điểm"
                  className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-button text-ink-3 transition-colors hover:bg-subtle hover:text-ink"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <Button
              type="submit"
              variant="outline"
              size="sm"
              className="h-10 w-full border-sand bg-sand px-4 font-semibold text-[var(--c-signature-hero-from)] hover:border-sand-100 hover:bg-sand-100 hover:text-[var(--c-signature-hero-from)] md:w-auto"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>Tìm việc</span>
            </Button>
          </form>

          {/* Dải chip lọc nhanh duy nhất: đủ Loại hình & đủ 3 Hình thức */}
          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_TYPE_CHIPS.map((chip) => {
              const isActive =
                chip.kind === "all"
                  ? !params.employmentType && !params.workMode
                  : params.employmentType === chip.value;

              return (
                <button
                  key={chip.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => handleQuickChipClick(chip)}
                  className={cn(
                    "rounded-pill border px-3 py-1 text-caption font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sand",
                    isActive
                      ? "border-sand bg-sand text-[var(--c-signature-hero-from)] shadow-sm"
                      : "border-white/25 bg-white/10 text-white hover:bg-white/20",
                  )}
                >
                  {chip.label}
                </button>
              );
            })}

            <span
              aria-hidden="true"
              className="mx-1 hidden h-4 w-px bg-white/25 md:inline-block"
            />

            {QUICK_WORKMODE_CHIPS.map((chip) => {
              const isActive = params.workMode === chip.value;
              return (
                <button
                  key={chip.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => handleQuickChipClick(chip)}
                  className={cn(
                    "rounded-pill border px-3 py-1 text-caption font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sand",
                    isActive
                      ? "border-sand bg-sand text-[var(--c-signature-hero-from)] shadow-sm"
                      : "border-white/25 bg-white/10 text-white hover:bg-white/20",
                  )}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Khu vực chính 2 cột (Sidebar lọc sticky + Lưới thẻ 2 cột sạch thoáng) ── */}
      <div className="grid grid-cols-1 gap-5 desktop:grid-cols-[288px_minmax(0,1fr)] desktop:items-start">
        <aside
          aria-label="Bộ lọc tìm kiếm việc làm"
          className="hidden rounded-card border border-line bg-surface p-4 shadow-sm desktop:sticky desktop:top-20 desktop:block desktop:max-h-[calc(100vh-6rem)] desktop:overflow-y-auto"
        >
          <JobDiscoveryFilterPanel
            params={params}
            selectedCompanyName={effectiveCompanyName}
            onPatch={(patch) => patchParams(patch)}
            onSelectCompany={handleSelectCompany}
            onResetAll={handleResetAll}
            showTypeAndModeFilters={false}
            idPrefix="desktop-filter"
          />
        </aside>

        {/* Cột kết quả */}
        <div ref={resultsTopRef} className="min-w-0 space-y-4 scroll-mt-20">
          {/* Thanh trạng thái kết quả & nút mở lọc mobile/tablet */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-surface px-4 py-3 shadow-sm">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <p aria-live="polite" className="text-small text-ink-2">
                {jobsQuery.isPending ? (
                  "Đang tải tin tuyển dụng..."
                ) : (
                  <>
                    Tìm thấy{" "}
                    <span className="font-bold tabular-nums text-ink">
                      {total}
                    </span>{" "}
                    tin tuyển dụng
                  </>
                )}
              </p>

              <span
                aria-hidden="true"
                className="hidden h-3.5 w-px bg-line-strong md:inline-block"
              />

              <span
                title="Thứ tự cố định từ hệ thống: mới đăng nhất hiển thị trước"
                className="inline-flex items-center gap-1 text-caption font-medium text-ink-3"
              >
                <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Mới đăng nhất</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setFilterDrawerOpen(true)}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-input border px-3 text-caption font-semibold transition-colors desktop:hidden",
                  activeFilterCount > 0
                    ? "border-brand-500 bg-brand-50 text-brand-800"
                    : "border-line-strong bg-surface text-ink hover:border-brand-400",
                )}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Bộ lọc</span>
                {activeFilterCount > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-pill bg-brand-600 px-1.5 text-caption font-bold tabular-nums text-white">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              <PageSizeDropdown
                value={currentLimit}
                onChange={(nextLimit) => patchParams({ limit: nextLimit })}
              />

              <button
                type="button"
                onClick={() => void jobsQuery.refetch()}
                disabled={jobsQuery.isFetching}
                aria-label="Làm mới danh sách việc làm"
                className="inline-flex h-9 w-9 items-center justify-center rounded-input border border-line-strong bg-surface text-ink-2 transition-colors hover:border-brand-400 hover:text-brand-700 disabled:opacity-60"
              >
                <RefreshCw
                  className={cn(
                    "h-4 w-4",
                    jobsQuery.isFetching && "animate-spin",
                  )}
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          {/* Dải chip bộ lọc đang áp dụng (flex-wrap, gỡ 1 chạm) */}
          {activeFilterChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-caption font-medium text-ink-3">
                Đang lọc:
              </span>
              {activeFilterChips.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => handleRemoveChip(chip)}
                  className="inline-flex items-center gap-1.5 rounded-pill border border-brand-200 bg-brand-50 px-3 py-1 text-caption font-semibold text-brand-800 transition-colors hover:border-brand-400 hover:bg-brand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                >
                  <span>{chip.label}</span>
                  <X className="h-3 w-3 shrink-0" aria-hidden="true" />
                </button>
              ))}
              <button
                type="button"
                onClick={handleResetAll}
                className="inline-flex items-center gap-1 rounded-pill px-2.5 py-1 text-caption font-semibold text-danger-ink transition-colors hover:bg-danger-bg hover:underline"
              >
                <FilterX className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Xóa tất cả</span>
              </button>
            </div>
          )}

          {cardBookmarkNotice && (
            <Alert
              variant={cardBookmarkNotice.kind}
              title={
                cardBookmarkNotice.kind === "info"
                  ? "Thông báo lưu tin"
                  : "Không thể cập nhật lưu tin"
              }
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>{cardBookmarkNotice.message}</span>
                <button
                  type="button"
                  onClick={() => setCardBookmarkNotice(null)}
                  className="text-caption font-semibold underline"
                >
                  Đóng
                </button>
              </div>
            </Alert>
          )}

          {/* Nội dung chính: Loading / Error / Empty / Lưới 2 cột */}
          {jobsQuery.isPending ? (
            <JobDiscoverySkeleton count={6} />
          ) : jobsQuery.isError ? (
            <div className="space-y-3">
              <Alert
                variant="danger"
                title="Không thể tải danh sách việc làm"
              >
                {extractApiErrorMessage(
                  jobsQuery.error,
                  "Đã xảy ra lỗi khi kết nối máy chủ. Vui lòng thử lại sau ít phút.",
                )}
              </Alert>
              <div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void jobsQuery.refetch()}
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>Thử lại</span>
                </Button>
              </div>
            </div>
          ) : jobs.length === 0 ? (
            <div className="rounded-card border border-line bg-surface px-6 py-12 text-center shadow-sm">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-pill bg-brand-50">
                <Search className="h-7 w-7 text-brand-600" aria-hidden="true" />
              </div>

              <h2 className="mt-4 text-h3 font-semibold text-ink">
                {activeFilterCount > 0
                  ? "Không có tin tuyển dụng khớp với bộ lọc hiện tại"
                  : "Hiện chưa có tin tuyển dụng nào đang mở"}
              </h2>

              <p className="mx-auto mt-2 max-w-md text-small text-ink-2">
                {activeFilterCount > 0
                  ? "Thử gỡ một bộ lọc đang áp dụng hoặc mở rộng địa điểm, mức lương và hạn nộp để xem thêm tin."
                  : "Các doanh nghiệp đối tác AGU đang cập nhật vị trí mới. Vui lòng quay lại sau hoặc nhấn Làm mới."}
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                {activeFilterCount > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleResetAll}
                    className="border-danger-border text-danger-ink hover:bg-danger-bg hover:text-danger-ink"
                  >
                    <FilterX className="h-4 w-4" aria-hidden="true" />
                    <span>Xóa tất cả bộ lọc</span>
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void jobsQuery.refetch()}
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>Làm mới</span>
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div
                className={cn(
                  "grid grid-cols-1 gap-4 transition-opacity duration-150 md:grid-cols-2",
                  jobsQuery.isPlaceholderData && "opacity-65",
                )}
              >
                {jobs.map((job) => (
                  <JobDiscoveryCard
                    key={job.id}
                    job={job}
                    fromUrl={fromUrl}
                    todayVn={todayVn}
                    showBookmarkAction={canBookmark}
                    isBookmarkPending={pendingBookmarkJobIds.has(job.id)}
                    onToggleBookmark={handleToggleCardBookmark}
                  />
                ))}
              </div>

              {/* Phân trang (luôn hiển thị khi có kết quả, kể cả chỉ có 1 trang) */}
              {meta && (
                <nav
                  aria-label="Phân trang danh sách việc làm"
                  className="flex flex-col items-center justify-between gap-3 rounded-card border border-line bg-surface px-4 py-3 shadow-sm md:flex-row"
                >
                  <p className="text-caption tabular-nums text-ink-2">
                    Hiển thị{" "}
                    <span className="font-semibold text-ink">
                      {startIndex}–{endIndex}
                    </span>{" "}
                    trên tổng số{" "}
                    <span className="font-semibold text-ink">{total}</span> tin
                  </p>

                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    <button
                      type="button"
                      disabled={currentPage <= 1 || jobsQuery.isFetching}
                      onClick={() => goToPage(currentPage - 1)}
                      aria-label="Trang trước"
                      className="inline-flex h-11 min-w-11 items-center justify-center gap-1 rounded-input border border-line-strong bg-surface px-2.5 text-caption font-semibold text-ink transition-colors hover:border-brand-400 hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-45 desktop:h-9 desktop:min-w-9"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      <span className="hidden md:inline">Trước</span>
                    </button>

                    {visiblePageNumbers.map((entry) => {
                      if (typeof entry !== "number") {
                        return (
                          <span
                            key={entry}
                            aria-hidden="true"
                            className="px-1 text-caption text-ink-2"
                          >
                            …
                          </span>
                        );
                      }

                      const active = entry === currentPage;
                      return (
                        <button
                          key={entry}
                          type="button"
                          aria-current={active ? "page" : undefined}
                          disabled={jobsQuery.isFetching}
                          onClick={() => goToPage(entry)}
                          className={cn(
                            "inline-flex h-11 min-w-11 items-center justify-center rounded-input border px-2.5 text-caption font-semibold tabular-nums transition-colors disabled:cursor-not-allowed disabled:opacity-60 desktop:h-9 desktop:min-w-9",
                            active
                              ? "border-brand-600 bg-brand-600 text-white"
                              : "border-line-strong bg-surface text-ink hover:border-brand-400 hover:bg-brand-50",
                          )}
                        >
                          {entry}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      disabled={
                        currentPage >= effectiveTotalPages ||
                        jobsQuery.isFetching
                      }
                      onClick={() => goToPage(currentPage + 1)}
                      aria-label="Trang tiếp theo"
                      className="inline-flex h-11 min-w-11 items-center justify-center gap-1 rounded-input border border-line-strong bg-surface px-2.5 text-caption font-semibold text-ink transition-colors hover:border-brand-400 hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-45 desktop:h-9 desktop:min-w-9"
                    >
                      <span className="hidden md:inline">Sau</span>
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </nav>
              )}
            </>
          )}
        </div>
      </div>

      {/* ── Drawer / Sheet Bộ lọc nâng cao trên Mobile & Tablet ── */}
      {filterDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Bộ lọc tìm kiếm việc làm"
          className="fixed inset-0 z-50 flex justify-end desktop:hidden"
        >
          <div
            aria-hidden="true"
            onClick={() => setFilterDrawerOpen(false)}
            className="fixed inset-0 bg-ink/45 backdrop-blur-[1px]"
          />

          <div className="relative z-10 flex h-full w-full max-w-md flex-col bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <span className="text-h3 font-semibold text-ink">
                Bộ lọc việc làm
              </span>
              <button
                type="button"
                onClick={() => setFilterDrawerOpen(false)}
                aria-label="Đóng bộ lọc"
                className="flex h-9 w-9 items-center justify-center rounded-button text-ink-2 transition-colors hover:bg-subtle hover:text-ink"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              <JobDiscoveryFilterPanel
                params={params}
                selectedCompanyName={effectiveCompanyName}
                onPatch={(patch) => patchParams(patch)}
                onSelectCompany={handleSelectCompany}
                onResetAll={handleResetAll}
                showTypeAndModeFilters
                idPrefix="drawer-filter"
              />
            </div>

            <div className="flex items-center gap-2.5 border-t border-line bg-surface p-4">
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={handleResetAll}
                disabled={activeFilterCount === 0}
                className="flex-1"
              >
                Đặt lại
              </Button>
              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={() => setFilterDrawerOpen(false)}
                className="flex-1"
              >
                Xem {jobsQuery.isPending ? "..." : `${total} tin`}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default JobDiscoveryPage;
