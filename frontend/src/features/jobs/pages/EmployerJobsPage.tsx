import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactElement,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import {
  ArrowRight,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  FilterX,
  Lock,
  Plus,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Toast } from "@/components/ui/Toast";
import { buttonVariants } from "@/components/ui/variants";
import {
  COMPANY_QUERY_KEYS,
  useMyCompany,
} from "@/features/companies/hooks/useCompanyQueries";
import { useDebounce } from "@/shared/hooks/useDebounce";
import { usePermission } from "@/shared/hooks/usePermission";
import { extractApiErrorMessage } from "@/shared/lib/apiError";
import { cn } from "@/shared/lib/cn";
import {
  CloseJobConfirmDialog,
  SubmitJobConfirmDialog,
  type LifecycleDialogError,
} from "../components/EmployerJobActionDialogs";
import { EmployerJobFilterBar } from "../components/EmployerJobFilterBar";
import { EmployerJobMobileList } from "../components/EmployerJobMobileList";
import { EmployerJobsSkeleton } from "../components/EmployerJobsSkeleton";
import { EmployerJobsTable } from "../components/EmployerJobsTable";
import { EmployerOnboardingGateBanner } from "../components/EmployerOnboardingGateBanner";
import {
  JobLifecycleFeedbackBanner,
  type JobLifecycleFeedbackState,
} from "../components/JobLifecycleFeedbackBanner";
import {
  EMPLOYER_JOB_PAGE_SIZES,
  EMPLOYER_JOB_SORT_OPTIONS,
  EMPLOYMENT_TYPE_OPTIONS,
  getEmployerOnboardingGateCopy,
  getTodayVnDateString,
  JOB_STATUS_FILTER_OPTIONS,
  WORK_MODE_OPTIONS,
} from "../constants/jobDisplay";
import {
  useCloseEmployerJob,
  useMyJobs,
  useSubmitEmployerJob,
} from "../hooks/useEmployerJobs";
import type {
  EmployerJobItem,
  EmployerJobSortBy,
  SortOrder,
} from "../types";

const DEFAULT_PAGE_SIZE = 10;
const DEFAULT_SORT_BY: EmployerJobSortBy = "createdAt";
const DEFAULT_SORT_ORDER: SortOrder = "desc";

const STATUS_VALUES = JOB_STATUS_FILTER_OPTIONS.map((o) => o.value);
const EMPLOYMENT_VALUES = EMPLOYMENT_TYPE_OPTIONS.map((o) => o.value);
const WORK_MODE_VALUES = WORK_MODE_OPTIONS.map((o) => o.value);
const SORT_VALUES = EMPLOYER_JOB_SORT_OPTIONS.map((o) => o.value);
const PAGE_SIZE_STRINGS = EMPLOYER_JOB_PAGE_SIZES.map(String);

function parsePositiveInt(raw: string | null, fallback: number): number {
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function parseEnum<T extends string>(
  raw: string | null,
  allowed: readonly T[],
): T | undefined {
  return raw && (allowed as readonly string[]).includes(raw)
    ? (raw as T)
    : undefined;
}

function buildPageNumbers(
  currentPage: number,
  totalPages: number,
): Array<number | "ellipsis-left" | "ellipsis-right"> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const pages: Array<number | "ellipsis-left" | "ellipsis-right"> = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) {
    pages.push("ellipsis-left");
  }
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }
  if (end < totalPages - 1) {
    pages.push("ellipsis-right");
  }

  pages.push(totalPages);
  return pages;
}

/**
 * EmployerJobsPage — Trang quản lý danh sách tin tuyển dụng của doanh nghiệp (/employer/jobs).
 * Đáp ứng đầy đủ 5 trạng thái trang, Onboarding Gate khi chưa APPROVED, tìm kiếm debounce 300ms,
 * lọc theo trạng thái / loại hình / hình thức, sắp xếp, phân trang và điều hướng Chi tiết / Chỉnh sửa.
 */
export default function EmployerJobsPage(): ReactElement {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const page = parsePositiveInt(searchParams.get("page"), 1);
  const limit = parseEnum(searchParams.get("limit"), PAGE_SIZE_STRINGS)
    ? Number(searchParams.get("limit"))
    : DEFAULT_PAGE_SIZE;
  const status = parseEnum(searchParams.get("status"), STATUS_VALUES);
  const employmentType = parseEnum(
    searchParams.get("employmentType"),
    EMPLOYMENT_VALUES,
  );
  const workMode = parseEnum(searchParams.get("workMode"), WORK_MODE_VALUES);
  const sortBy =
    parseEnum(searchParams.get("sortBy"), SORT_VALUES) ?? DEFAULT_SORT_BY;
  const sortOrder =
    parseEnum(searchParams.get("sortOrder"), ["asc", "desc"] as const) ??
    DEFAULT_SORT_ORDER;
  const searchParam = searchParams.get("search") ?? "";

  const [searchInput, setSearchInput] = useState(searchParam);
  const lastSyncedSearchRef = useRef(searchParam);
  // DESIGN_SYSTEM.md Mục 9.1: Tìm kiếm có debounce 300ms
  const debouncedSearch = useDebounce(searchInput, 300);

  const updateParams = useCallback(
    (patch: Record<string, string | undefined>, keepPage = false): void => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries(patch).forEach(([key, val]) => {
            if (val === undefined || val === "") {
              next.delete(key);
            } else {
              next.set(key, val);
            }
          });
          if (!keepPage) {
            next.delete("page");
          }
          return next.toString() === prev.toString() ? prev : next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  // Đồng bộ từ khóa đã debounce lên URL query string mà không làm mất page hiện tại khi vừa mount
  useEffect(() => {
    const trimmed = debouncedSearch.trim();
    if (trimmed === lastSyncedSearchRef.current) {
      return;
    }
    lastSyncedSearchRef.current = trimmed;
    updateParams({ search: trimmed || undefined });
  }, [debouncedSearch, updateParams]);

  const companyQuery = useMyCompany();
  const company = companyQuery.data;
  const isCompanyApproved = company?.verificationStatus === "APPROVED";
  const isCompanySuspended = company?.verificationStatus === "SUSPENDED";
  const displayVerificationState = company?.displayVerificationState;
  const gateCopy = getEmployerOnboardingGateCopy(displayVerificationState);

  const canCreatePermission = usePermission("JOB_CREATE");
  const canUpdatePermission = usePermission("JOB_UPDATE");
  const canCreateNewJob =
    !companyQuery.isPending && isCompanyApproved && canCreatePermission;

  const submitMutation = useSubmitEmployerJob();
  const closeMutation = useCloseEmployerJob();
  const [submitTargetJob, setSubmitTargetJob] =
    useState<EmployerJobItem | null>(null);
  const [closeTargetJob, setCloseTargetJob] =
    useState<EmployerJobItem | null>(null);
  const [dialogError, setDialogError] = useState<LifecycleDialogError | null>(
    null,
  );
  const [lifecycleFeedback, setLifecycleFeedback] =
    useState<JobLifecycleFeedbackState | null>(null);
  const [conflictJobId, setConflictJobId] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);
  const [toastPaused, setToastPaused] = useState(false);

  // Tự ẩn toast thông báo thành công sau 6 giây (tạm dừng khi rê chuột / focus)
  useEffect(() => {
    if (!successToast || toastPaused) return;
    const timer = window.setTimeout(() => {
      setSuccessToast(null);
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [successToast, toastPaused]);

  const jobsQuery = useMyJobs({
    page,
    limit,
    status,
    employmentType,
    workMode,
    search: searchParam || undefined,
    sortBy,
    sortOrder,
  });

  const items = jobsQuery.data?.items ?? [];
  const meta = jobsQuery.data?.meta;
  const totalPages = Math.max(meta?.totalPages ?? 1, 1);
  const todayVn = getTodayVnDateString();
  const returnTo = `${location.pathname}${location.search}`;

  // Tự động đưa về trang hợp lệ nếu người dùng gõ tay page vượt quá totalPages
  useEffect(() => {
    if (meta && meta.total > 0 && page > meta.totalPages) {
      updateParams({ page: String(meta.totalPages) }, true);
    }
  }, [meta, page, updateParams]);

  const hasActiveFilters = Boolean(
    searchParam || status || employmentType || workMode,
  );

  const handleClearSearch = (): void => {
    lastSyncedSearchRef.current = "";
    setSearchInput("");
    updateParams({ search: undefined });
  };

  const handleResetAllFilters = (): void => {
    lastSyncedSearchRef.current = "";
    setSearchInput("");
    updateParams({
      search: undefined,
      status: undefined,
      employmentType: undefined,
      workMode: undefined,
    });
  };

  const handleTableSort = (field: EmployerJobSortBy): void => {
    if (field === sortBy) {
      updateParams(
        { sortOrder: sortOrder === "asc" ? "desc" : "asc" },
        true,
      );
    } else {
      updateParams(
        {
          sortBy: field,
          sortOrder: field === "title" ? "asc" : "desc",
        },
        true,
      );
    }
  };

  const createLockHint = companyQuery.isPending
    ? "Đang kiểm tra trạng thái xác thực doanh nghiệp..."
    : !canCreatePermission
      ? "Tài khoản hiện tại không có quyền tạo tin tuyển dụng (JOB_CREATE)."
      : gateCopy.lockHint;

  const isForbiddenError =
    jobsQuery.isError &&
    isAxiosError(jobsQuery.error) &&
    jobsQuery.error.response?.status === 403;

  const pageNumbers = buildPageNumbers(meta?.page ?? page, totalPages);

  const activePendingJobId = submitMutation.isPending
    ? (submitTargetJob?.id ?? null)
    : closeMutation.isPending
      ? (closeTargetJob?.id ?? null)
      : null;

  const syncedConflictJobStatus = conflictJobId
    ? items.find((item) => item.id === conflictJobId)?.status
    : undefined;

  const handleRequestSubmitJob = (job: EmployerJobItem): void => {
    setDialogError(null);
    setSubmitTargetJob(job);
  };

  const handleRequestCloseJob = (job: EmployerJobItem): void => {
    setDialogError(null);
    setCloseTargetJob(job);
  };

  const handleConfirmSubmitFromList = (): void => {
    if (!submitTargetJob) return;
    const target = submitTargetJob;
    const attemptedStatus = target.status;
    const wasResubmit = attemptedStatus === "REJECTED";
    const actionKind = wasResubmit ? "resubmit" : "submit";

    setDialogError(null);
    setLifecycleFeedback(null);
    setConflictJobId(null);

    submitMutation.mutate(target.id, {
      onSuccess: (updatedJob) => {
        setSubmitTargetJob(null);
        setToastPaused(false);
        setSuccessToast(
          wasResubmit
            ? `Đã gửi duyệt lại tin “${updatedJob.title}” tới Career Center AGU.`
            : `Đã gửi tin “${updatedJob.title}” chờ Career Center AGU xét duyệt.`,
        );
      },
      onError: (error) => {
        const errStatus = isAxiosError(error)
          ? error.response?.status
          : undefined;
        const message = extractApiErrorMessage(
          error,
          "Không thể gửi duyệt tin tuyển dụng. Vui lòng thử lại.",
        );

        if (errStatus === 409) {
          setSubmitTargetJob(null);
          setConflictJobId(target.id);
          setLifecycleFeedback({
            kind: "conflict",
            action: actionKind,
            jobTitle: target.title,
            attemptedFromStatus: attemptedStatus,
            message,
          });
          void jobsQuery.refetch();
          return;
        }

        if (errStatus === 403) {
          void queryClient.invalidateQueries({
            queryKey: COMPANY_QUERY_KEYS.me(),
          });
          setDialogError({
            message,
            ctaLabel: gateCopy.primaryCtaLabel,
            ctaTo: gateCopy.primaryCtaTo,
          });
          return;
        }

        setDialogError({
          message,
          ctaLabel:
            errStatus === 400 ? "Mở trang chỉnh sửa tin" : undefined,
          ctaTo:
            errStatus === 400
              ? `/employer/jobs/${target.id}/edit`
              : undefined,
        });
      },
    });
  };

  const handleConfirmCloseFromList = (): void => {
    if (!closeTargetJob) return;
    const target = closeTargetJob;
    const attemptedStatus = target.status;

    setDialogError(null);
    setLifecycleFeedback(null);
    setConflictJobId(null);

    closeMutation.mutate(target.id, {
      onSuccess: (closedJob) => {
        setCloseTargetJob(null);
        setToastPaused(false);
        setSuccessToast(
          `Đã đóng tin “${closedJob.title}”. Tin đã ngừng nhận hồ sơ mới.`,
        );
      },
      onError: (error) => {
        const errStatus = isAxiosError(error)
          ? error.response?.status
          : undefined;
        const message = extractApiErrorMessage(
          error,
          "Không thể đóng tin tuyển dụng. Vui lòng đồng bộ lại danh sách.",
        );

        if (errStatus === 409) {
          setCloseTargetJob(null);
          setConflictJobId(target.id);
          setLifecycleFeedback({
            kind: "conflict",
            action: "close",
            jobTitle: target.title,
            attemptedFromStatus: attemptedStatus,
            message,
          });
          void jobsQuery.refetch();
          return;
        }

        setDialogError({ message });
      },
    });
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      {/* Onboarding Gate Banner khi doanh nghiệp chưa APPROVED */}
      <EmployerOnboardingGateBanner
        company={company}
        isLoading={companyQuery.isPending}
      />

      {/* Phản hồi vòng đời Gửi duyệt / Gửi lại / Đóng tin & Xung đột 409 */}
      <JobLifecycleFeedbackBanner
        feedback={lifecycleFeedback}
        syncedCurrentStatus={syncedConflictJobStatus}
        isSyncing={jobsQuery.isFetching}
        onSyncNow={() => void jobsQuery.refetch()}
        onDismiss={() => {
          setLifecycleFeedback(null);
          setConflictJobId(null);
        }}
      />

      {/* Header trang gọn nhẹ để ưu tiên diện tích cho bảng dữ liệu */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-h1 text-ink">Tin tuyển dụng của doanh nghiệp</h1>
            {meta && (
              <span className="rounded-pill border border-line bg-surface px-2.5 py-0.5 text-caption font-semibold tabular-nums text-ink-2 shadow-sm">
                {hasActiveFilters
                  ? `${meta.total} tin phù hợp`
                  : `${meta.total} tin`}
              </span>
            )}
          </div>

          <p className="mt-1 text-small text-ink-2">
            Theo dõi trạng thái xét duyệt, hạn nộp hồ sơ và điều phối các vị trí
            tuyển dụng của doanh nghiệp tại AGU.
          </p>
        </div>

        <div className="flex flex-col items-start gap-1.5 md:items-end">
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="md"
              className="bg-surface"
              onClick={() => void jobsQuery.refetch()}
              isLoading={jobsQuery.isFetching && !jobsQuery.isPending}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Làm mới</span>
            </Button>

            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={!canCreateNewJob}
              title={
                canCreateNewJob
                  ? "Tạo tin tuyển dụng mới (trạng thái Bản nháp)"
                  : createLockHint
              }
              aria-describedby={
                !canCreateNewJob ? "employer-jobs-create-lock-hint" : undefined
              }
              onClick={() =>
                navigate("/employer/jobs/new", { state: { from: returnTo } })
              }
            >
              {canCreateNewJob ? (
                <Plus className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Lock className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Tạo tin tuyển dụng mới</span>
            </Button>
          </div>

          {!canCreateNewJob && !companyQuery.isPending && (
            <p
              id="employer-jobs-create-lock-hint"
              className="text-caption text-ink-2 md:text-right"
            >
              {!isCompanyApproved ? (
                <>
                  Mở khóa khi hồ sơ doanh nghiệp đạt trạng thái{" "}
                  <strong className="font-semibold text-ink">Đã xác thực</strong>.{" "}
                  <Link
                    to={gateCopy.primaryCtaTo}
                    className="font-semibold text-brand-text hover:underline"
                  >
                    {gateCopy.primaryCtaLabel}
                  </Link>
                </>
              ) : (
                <span>Yêu cầu quyền tạo tin tuyển dụng (JOB_CREATE).</span>
              )}
            </p>
          )}
        </div>
      </div>

      {/* Bộ lọc tìm kiếm, trạng thái, loại hình, hình thức và sắp xếp */}
      <EmployerJobFilterBar
        searchInput={searchInput}
        status={status}
        employmentType={employmentType}
        workMode={workMode}
        sortBy={sortBy}
        sortOrder={sortOrder}
        hasActiveFilters={hasActiveFilters}
        onSearchInputChange={setSearchInput}
        onClearSearch={handleClearSearch}
        onStatusChange={(next) => updateParams({ status: next })}
        onEmploymentTypeChange={(next) =>
          updateParams({ employmentType: next })
        }
        onWorkModeChange={(next) => updateParams({ workMode: next })}
        onSortByChange={(next) => updateParams({ sortBy: next }, true)}
        onToggleSortOrder={() =>
          updateParams(
            { sortOrder: sortOrder === "asc" ? "desc" : "asc" },
            true,
          )
        }
        onResetAllFilters={handleResetAllFilters}
      />

      {/* Khu vực dữ liệu chính — đầy đủ 5 trạng thái (DESIGN_SYSTEM.md Mục 9.3) */}
      <section
        aria-label="Danh sách tin tuyển dụng của doanh nghiệp"
        aria-busy={jobsQuery.isFetching}
        className="overflow-hidden rounded-panel border border-line bg-surface shadow-sm"
      >
        {jobsQuery.isPending ? (
          <EmployerJobsSkeleton />
        ) : isForbiddenError ? (
          /* Trạng thái 5: Không có quyền truy cập */
          <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-card border border-danger-border bg-danger-bg text-danger-ink">
              <ShieldAlert className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="text-h3 text-ink">
              Không có quyền truy cập danh sách tin tuyển dụng
            </h2>
            <p className="max-w-md text-small text-ink-2">
              {extractApiErrorMessage(
                jobsQuery.error,
                "Tài khoản của bạn chưa được liên kết với doanh nghiệp hợp lệ hoặc không có quyền xem dữ liệu này.",
              )}
            </p>
            <Link
              to="/employer/profile"
              className={buttonVariants({ variant: "outline", size: "md" })}
            >
              <span>Kiểm tra hồ sơ công ty</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        ) : jobsQuery.isError ? (
          /* Trạng thái 4: Lỗi tải dữ liệu */
          <div className="space-y-3 p-5">
            <Alert variant="danger" title="Không thể tải danh sách tin tuyển dụng">
              {extractApiErrorMessage(
                jobsQuery.error,
                "Đã xảy ra lỗi khi đồng bộ danh sách tin tuyển dụng từ máy chủ.",
              )}
            </Alert>
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => void jobsQuery.refetch()}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Thử tải lại</span>
            </Button>
          </div>
        ) : items.length === 0 ? (
          /* Trạng thái 3: Danh sách trống (phân nhánh theo bộ lọc & Onboarding Gate) */
          <div className="flex flex-col items-center gap-2.5 px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-card border border-line bg-canvas text-brand-600">
              {!hasActiveFilters && !isCompanyApproved && !companyQuery.isPending ? (
                <Lock className="h-6 w-6 text-warning-ink" aria-hidden="true" />
              ) : (
                <Briefcase className="h-6 w-6" aria-hidden="true" />
              )}
            </div>

            <h2 className="text-h3 text-ink">
              {hasActiveFilters
                ? "Không tìm thấy tin tuyển dụng phù hợp"
                : !isCompanyApproved && !companyQuery.isPending
                  ? "Chưa có tin tuyển dụng — đang chờ xác thực doanh nghiệp"
                  : "Chưa có tin tuyển dụng nào"}
            </h2>

            <p className="max-w-md text-small text-ink-2">
              {hasActiveFilters
                ? "Hãy thử đổi từ khóa tìm kiếm hoặc đặt lại bộ lọc trạng thái, loại hình và hình thức làm việc."
                : !isCompanyApproved && !companyQuery.isPending
                  ? "Sau khi hồ sơ pháp nhân của doanh nghiệp được Career Center AGU phê duyệt, bạn có thể tạo bản nháp và gửi duyệt tin tuyển dụng tại đây."
                  : "Tạo bản nháp tin tuyển dụng đầu tiên và gửi tới Career Center AGU xét duyệt để tiếp cận sinh viên phù hợp."}
            </p>

            {hasActiveFilters ? (
              <Button
                type="button"
                variant="outline"
                size="md"
                className="mt-2 bg-surface"
                onClick={handleResetAllFilters}
              >
                <FilterX className="h-4 w-4" aria-hidden="true" />
                <span>Đặt lại bộ lọc</span>
              </Button>
            ) : canCreateNewJob ? (
              <Button
                type="button"
                variant="primary"
                size="md"
                className="mt-2"
                onClick={() =>
                  navigate("/employer/jobs/new", { state: { from: returnTo } })
                }
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Tạo tin tuyển dụng đầu tiên</span>
              </Button>
            ) : !isCompanyApproved && !companyQuery.isPending ? (
              <Link
                to={gateCopy.primaryCtaTo}
                className={cn(
                  buttonVariants({ variant: "outline", size: "md" }),
                  "mt-2",
                )}
              >
                <span>{gateCopy.primaryCtaLabel}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : null}
          </div>
        ) : (
          /* Trạng thái 2: Có dữ liệu */
          <div
            className={cn(
              "transition-opacity duration-150",
              jobsQuery.isFetching && "opacity-65",
            )}
          >
            {/* Mobile: Danh sách thẻ (< 768px) */}
            <EmployerJobMobileList
              items={items}
              todayVn={todayVn}
              returnTo={returnTo}
              isCompanyApproved={isCompanyApproved}
              isCompanyLoading={companyQuery.isPending}
              canUpdatePermission={canUpdatePermission}
              pendingJobId={activePendingJobId}
              onRequestSubmitJob={handleRequestSubmitJob}
              onRequestCloseJob={handleRequestCloseJob}
            />

            {/* Tablet & Desktop: Bảng dữ liệu (>= 768px) */}
            <EmployerJobsTable
              items={items}
              sortBy={sortBy}
              sortOrder={sortOrder}
              todayVn={todayVn}
              returnTo={returnTo}
              isCompanyApproved={isCompanyApproved}
              isCompanyLoading={companyQuery.isPending}
              canUpdatePermission={canUpdatePermission}
              pendingJobId={activePendingJobId}
              onSort={handleTableSort}
              onRequestSubmitJob={handleRequestSubmitJob}
              onRequestCloseJob={handleRequestCloseJob}
            />

            {/* Thanh phân trang — ẩn khi danh sách chỉ có tối đa 1 trang mặc định */}
            {meta &&
              (meta.total > EMPLOYER_JOB_PAGE_SIZES[0] ||
                meta.totalPages > 1) && (
                <div className="flex flex-col gap-3 border-t border-line bg-canvas px-4 py-3.5 text-small text-ink-2 md:flex-row md:items-center md:justify-between md:px-5">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <p className="tabular-nums">
                      Hiển thị{" "}
                      <strong className="font-semibold text-ink">
                        {meta.total === 0 ? 0 : (meta.page - 1) * limit + 1}–
                        {Math.min(meta.page * limit, meta.total)}
                      </strong>{" "}
                      trong{" "}
                      <strong className="font-semibold text-ink">
                        {meta.total}
                      </strong>{" "}
                      tin tuyển dụng
                    </p>

                    <div
                      role="group"
                      aria-label="Số tin hiển thị mỗi trang"
                      className="inline-flex items-center gap-1.5"
                    >
                      <span className="text-caption text-ink-2">Mỗi trang</span>
                      <div className="inline-flex items-center rounded-pill border border-line bg-surface p-0.5 shadow-sm">
                        {EMPLOYER_JOB_PAGE_SIZES.map((size) => {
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
                                "min-h-[44px] min-w-[44px] rounded-pill px-2.5 py-1 text-caption font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus desktop:min-h-[30px] desktop:min-w-0",
                                active
                                  ? "bg-brand-600 text-white shadow-sm"
                                  : "text-ink-2 hover:bg-brand-50 hover:text-brand-text",
                              )}
                            >
                              {size}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <nav
                    aria-label="Phân trang danh sách tin tuyển dụng"
                    className="flex items-center justify-between gap-2 md:justify-end"
                  >
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="min-h-[44px] bg-surface desktop:min-h-[36px]"
                      disabled={meta.page <= 1 || jobsQuery.isFetching}
                      onClick={() =>
                        updateParams(
                          { page: String(Math.max(1, meta.page - 1)) },
                          true,
                        )
                      }
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      <span>Trước</span>
                    </Button>

                    <div className="hidden items-center gap-1 md:flex">
                      {pageNumbers.map((entry) => {
                        if (typeof entry !== "number") {
                          return (
                            <span
                              key={entry}
                              aria-hidden="true"
                              className="px-1.5 text-small text-ink-3"
                            >
                              …
                            </span>
                          );
                        }

                        const isCurrent = entry === meta.page;
                        return (
                          <button
                            key={entry}
                            type="button"
                            aria-current={isCurrent ? "page" : undefined}
                            disabled={jobsQuery.isFetching}
                            onClick={() =>
                              updateParams({ page: String(entry) }, true)
                            }
                            className={cn(
                              "inline-flex h-11 min-w-[44px] items-center justify-center rounded-button border px-2.5 text-small font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-60 desktop:h-9 desktop:min-w-[36px]",
                              isCurrent
                                ? "border-brand-600 bg-brand-600 text-white shadow-sm"
                                : "border-line bg-surface text-ink-2 hover:border-brand-400 hover:bg-brand-50 hover:text-brand-text",
                            )}
                          >
                            {entry}
                          </button>
                        );
                      })}
                    </div>

                    <span className="text-caption font-semibold tabular-nums text-ink-2 md:hidden">
                      Trang {meta.page} / {totalPages}
                    </span>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="min-h-[44px] bg-surface desktop:min-h-[36px]"
                      disabled={meta.page >= totalPages || jobsQuery.isFetching}
                      onClick={() =>
                        updateParams({ page: String(meta.page + 1) }, true)
                      }
                    >
                      <span>Sau</span>
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </nav>
                </div>
              )}
          </div>
        )}
      </section>

      {/* Hộp thoại xác nhận Gửi duyệt / Gửi duyệt lại từ Danh sách tin */}
      <SubmitJobConfirmDialog
        open={submitTargetJob !== null}
        job={submitTargetJob}
        isSubmitting={submitMutation.isPending}
        error={dialogError}
        editTo={
          submitTargetJob
            ? `/employer/jobs/${submitTargetJob.id}/edit`
            : undefined
        }
        onClose={() => {
          setSubmitTargetJob(null);
          setDialogError(null);
        }}
        onConfirm={handleConfirmSubmitFromList}
      />

      {/* Hộp thoại xác nhận Đóng tin từ Danh sách tin */}
      <CloseJobConfirmDialog
        open={closeTargetJob !== null}
        job={closeTargetJob}
        isCompanySuspended={isCompanySuspended}
        isClosing={closeMutation.isPending}
        error={dialogError}
        onClose={() => {
          setCloseTargetJob(null);
          setDialogError(null);
        }}
        onConfirm={handleConfirmCloseFromList}
      />

      {/* Toast nổi cho thao tác thành công — không kéo giật màn hình lên đầu trang */}
      {successToast && (
        <Toast
          kind="success"
          message={successToast}
          onDismiss={() => setSuccessToast(null)}
          onMouseEnter={() => setToastPaused(true)}
          onMouseLeave={() => setToastPaused(false)}
          onFocusCapture={() => setToastPaused(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
              setToastPaused(false);
            }
          }}
        />
      )}
    </div>
  );
}
