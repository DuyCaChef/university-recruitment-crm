import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactElement,
} from "react";
import { isAxiosError } from "axios";
import { useLocation, useSearchParams } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  FilterX,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { useDebounce } from "@/shared/hooks/useDebounce";
import { usePermission } from "@/shared/hooks/usePermission";
import { extractApiErrorMessage } from "@/shared/lib/apiError";
import { cn } from "@/shared/lib/cn";
import { CareerCenterJobFilterBar } from "../components/CareerCenterJobFilterBar";
import { CareerCenterJobMobileList } from "../components/CareerCenterJobMobileList";
import {
  ApproveCareerCenterJobDialog,
  CloseCareerCenterJobDialog,
  RejectCareerCenterJobDialog,
} from "../components/CareerCenterJobReviewDialogs";
import { CareerCenterJobsTable } from "../components/CareerCenterJobsTable";
import { EmployerJobsSkeleton } from "../components/EmployerJobsSkeleton";
import {
  JobLifecycleFeedbackBanner,
  type JobLifecycleFeedbackState,
} from "../components/JobLifecycleFeedbackBanner";
import {
  CAREER_CENTER_SORT_OPTIONS,
  CAREER_CENTER_STATUS_TABS,
  EMPLOYER_JOB_PAGE_SIZES,
  EMPLOYMENT_TYPE_OPTIONS,
  getTodayVnDateString,
  WORK_MODE_OPTIONS,
} from "../constants/jobDisplay";
import {
  useApproveCareerCenterJob,
  useCareerCenterReviewQueue,
  useCloseCareerCenterJob,
  useRejectCareerCenterJob,
} from "../hooks/useCareerCenterJobs";
import type {
  CareerCenterJobItem,
  CareerCenterJobSortBy,
  CareerCenterJobStatusFilter,
  SortOrder,
} from "../types";

const DEFAULT_STATUS: CareerCenterJobStatusFilter = "PENDING_APPROVAL";
const DEFAULT_SORT_BY: CareerCenterJobSortBy = "updatedAt";
const DEFAULT_SORT_ORDER: SortOrder = "desc";
const DEFAULT_PAGE_SIZE = 10;

const STATUS_VALUES = CAREER_CENTER_STATUS_TABS.map((t) => t.value);
const SORT_VALUES = CAREER_CENTER_SORT_OPTIONS.map((o) => o.value);
const EMPLOYMENT_VALUES = EMPLOYMENT_TYPE_OPTIONS.map((o) => o.value);
const WORK_MODE_VALUES = WORK_MODE_OPTIONS.map((o) => o.value);
const PAGE_SIZE_STRINGS = EMPLOYER_JOB_PAGE_SIZES.map(String);
const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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
 * CareerCenterJobApprovalsPage — Hàng đợi xét duyệt tin tuyển dụng (/career-center/approvals/jobs).
 * - Mặc định status = PENDING_APPROVAL, sortBy = updatedAt, sortOrder = desc.
 * - Hỗ trợ tìm kiếm debounce 300ms (tiêu đề, tên công ty, MST), lọc theo companyId/status/employmentType/workMode,
 *   sắp xếp đúng allowlist Backend và phân trang.
 */
export default function CareerCenterJobApprovalsPage(): ReactElement {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const page = parsePositiveInt(searchParams.get("page"), 1);
  const limit = parseEnum(searchParams.get("limit"), PAGE_SIZE_STRINGS)
    ? Number(searchParams.get("limit"))
    : DEFAULT_PAGE_SIZE;
  const status =
    parseEnum(searchParams.get("status"), STATUS_VALUES) ?? DEFAULT_STATUS;
  const rawCompanyId = searchParams.get("companyId")?.trim() ?? "";
  const companyId = UUID_V4_REGEX.test(rawCompanyId) ? rawCompanyId : undefined;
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
  const debouncedSearch = useDebounce(searchInput, 300);

  const [approveTarget, setApproveTarget] =
    useState<CareerCenterJobItem | null>(null);
  const [rejectTarget, setRejectTarget] =
    useState<CareerCenterJobItem | null>(null);
  const [closeTarget, setCloseTarget] =
    useState<CareerCenterJobItem | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<JobLifecycleFeedbackState | null>(
    null,
  );
  const [conflictJobId, setConflictJobId] = useState<string | null>(null);
  const canManageJobs = usePermission("JOB_APPROVE");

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

  useEffect(() => {
    const trimmed = debouncedSearch.trim();
    if (trimmed === lastSyncedSearchRef.current) return;
    lastSyncedSearchRef.current = trimmed;
    updateParams({ search: trimmed || undefined });
  }, [debouncedSearch, updateParams]);

  const queueQuery = useCareerCenterReviewQueue({
    page,
    limit,
    status,
    companyId,
    employmentType,
    workMode,
    search: searchParam || undefined,
    sortBy,
    sortOrder,
  });

  const approveMutation = useApproveCareerCenterJob();
  const rejectMutation = useRejectCareerCenterJob();
  const closeMutation = useCloseCareerCenterJob();

  const items = queueQuery.data?.items ?? [];
  const meta = queueQuery.data?.meta;
  const totalPages = Math.max(meta?.totalPages ?? 1, 1);
  const todayVn = getTodayVnDateString();
  const returnTo = `${location.pathname}${location.search}`;

  useEffect(() => {
    if (meta && meta.total > 0 && page > meta.totalPages) {
      updateParams({ page: String(meta.totalPages) }, true);
    }
  }, [meta, page, updateParams]);

  const hasActiveFilters = Boolean(
    searchParam ||
      companyId ||
      employmentType ||
      workMode ||
      status !== DEFAULT_STATUS,
  );

  const filteredCompanyName = companyId
    ? items.find((item) => item.company.id === companyId)?.company.name
    : undefined;

  const syncedConflictJobStatus = conflictJobId
    ? items.find((item) => item.id === conflictJobId)?.status
    : undefined;

  const pendingJobId = approveMutation.isPending
    ? (approveTarget?.id ?? null)
    : rejectMutation.isPending
      ? (rejectTarget?.id ?? null)
      : closeMutation.isPending
        ? (closeTarget?.id ?? null)
        : null;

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
      companyId: undefined,
      status: undefined,
      employmentType: undefined,
      workMode: undefined,
      sortBy: undefined,
      sortOrder: undefined,
    });
  };

  const handleTableSort = (field: CareerCenterJobSortBy): void => {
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

  const handleConfirmApprove = (): void => {
    if (!approveTarget) return;
    const target = approveTarget;
    const attemptedStatus = target.status;

    setDialogError(null);
    setFeedback(null);
    setConflictJobId(null);

    approveMutation.mutate(target.id, {
      onSuccess: (updatedJob) => {
        setApproveTarget(null);
        setFeedback({
          kind: "success",
          action: "approve",
          jobTitle: updatedJob.title,
          previousStatus: attemptedStatus,
          nextStatus: updatedJob.status,
          message: `Đã phê duyệt tin “${updatedJob.title}”. Tin đã chuyển thẳng sang Đang tuyển và hiển thị cho sinh viên AGU.`,
          nextStepHint:
            "Thông báo kết quả đã được gửi tới doanh nghiệp. Lý do từ chối cũ (nếu có) đã được xóa khỏi bản tin.",
        });
      },
      onError: (error) => {
        const errStatus = isAxiosError(error)
          ? error.response?.status
          : undefined;
        const message = extractApiErrorMessage(
          error,
          "Không thể phê duyệt tin tuyển dụng. Vui lòng đồng bộ lại hàng đợi.",
        );

        if (errStatus === 409) {
          setApproveTarget(null);
          setConflictJobId(target.id);
          setFeedback({
            kind: "conflict",
            action: "approve",
            jobTitle: target.title,
            attemptedFromStatus: attemptedStatus,
            message,
          });
          void queueQuery.refetch();
          return;
        }

        setDialogError(message);
      },
    });
  };

  const handleConfirmReject = (trimmedReason: string): void => {
    if (!rejectTarget) return;
    const target = rejectTarget;
    const attemptedStatus = target.status;

    setDialogError(null);
    setFeedback(null);
    setConflictJobId(null);

    rejectMutation.mutate(
      { jobId: target.id, payload: { rejectionReason: trimmedReason } },
      {
        onSuccess: (updatedJob) => {
          setRejectTarget(null);
          setFeedback({
            kind: "success",
            action: "reject",
            jobTitle: updatedJob.title,
            previousStatus: attemptedStatus,
            nextStatus: updatedJob.status,
            message: `Đã từ chối tin “${updatedJob.title}” kèm lý do phản hồi cho doanh nghiệp.`,
            nextStepHint:
              "Doanh nghiệp có thể chỉnh sửa nội dung và gửi duyệt lại bất kỳ lúc nào.",
          });
        },
        onError: (error) => {
          const errStatus = isAxiosError(error)
            ? error.response?.status
            : undefined;
          const message = extractApiErrorMessage(
            error,
            "Không thể từ chối tin tuyển dụng. Vui lòng thử lại.",
          );

          if (errStatus === 409) {
            setRejectTarget(null);
            setConflictJobId(target.id);
            setFeedback({
              kind: "conflict",
              action: "reject",
              jobTitle: target.title,
              attemptedFromStatus: attemptedStatus,
              message,
            });
            void queueQuery.refetch();
            return;
          }

          setDialogError(message);
        },
      },
    );
  };

  const handleConfirmClose = (optionalReason: string | null): void => {
    if (!closeTarget) return;
    const target = closeTarget;
    const attemptedStatus = target.status;

    setDialogError(null);
    setFeedback(null);
    setConflictJobId(null);

    closeMutation.mutate(
      {
        jobId: target.id,
        payload: optionalReason ? { reason: optionalReason } : undefined,
      },
      {
        onSuccess: (closedJob) => {
          setCloseTarget(null);
          setFeedback({
            kind: "success",
            action: "close",
            jobTitle: closedJob.title,
            previousStatus: attemptedStatus,
            nextStatus: closedJob.status,
            message: `Đã đóng tin tuyển dụng “${closedJob.title}” thành công. Tin đã ngừng hiển thị công khai và dừng nhận hồ sơ mới.`,
            nextStepHint: optionalReason
              ? "Lý do đóng tin đã được lưu nhật ký kiểm toán và gửi thông báo tới doanh nghiệp."
              : "Đã ghi nhật ký kiểm toán và thông báo tới doanh nghiệp. Phiên bản hiện tại không hỗ trợ mở lại tin đã đóng.",
          });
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
            setCloseTarget(null);
            setConflictJobId(target.id);
            setFeedback({
              kind: "conflict",
              action: "close",
              jobTitle: target.title,
              attemptedFromStatus: attemptedStatus,
              message,
            });
            void queueQuery.refetch();
            return;
          }

          setDialogError(message);
        },
      },
    );
  };

  const isForbiddenError =
    queueQuery.isError &&
    isAxiosError(queueQuery.error) &&
    queueQuery.error.response?.status === 403;

  const pageNumbers = buildPageNumbers(meta?.page ?? page, totalPages);

  return (
    <div className="mx-auto max-w-screen-2xl space-y-5">
      {/* Header trang */}
      <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-pill border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-caption font-semibold text-brand-700">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kiểm duyệt tuyển dụng</span>
          </span>

          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <h1 className="text-h1 text-ink">Hàng đợi duyệt tin tuyển dụng</h1>
            {meta && (
              <span className="rounded-pill border border-line bg-surface px-2.5 py-0.5 text-caption font-semibold tabular-nums text-ink-2 shadow-sm">
                {meta.total} tin
              </span>
            )}
          </div>

          <p className="mt-1 text-small text-ink-2">
            Thẩm định nội dung công việc và điều kiện doanh nghiệp trước khi tin
            tuyển dụng được hiển thị công khai cho sinh viên AGU.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="md"
            className="bg-surface"
            onClick={() => void queueQuery.refetch()}
            isLoading={queueQuery.isFetching && !queueQuery.isPending}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Làm mới hàng đợi</span>
          </Button>
        </div>
      </header>

      {/* Phản hồi phê duyệt / từ chối & Xung đột 409 */}
      <JobLifecycleFeedbackBanner
        feedback={feedback}
        syncedCurrentStatus={syncedConflictJobStatus}
        isSyncing={queueQuery.isFetching}
        onSyncNow={() => void queueQuery.refetch()}
        onDismiss={() => {
          setFeedback(null);
          setConflictJobId(null);
        }}
      />

      {/* Bộ lọc tìm kiếm, trạng thái, loại hình, hình thức và sắp xếp */}
      <CareerCenterJobFilterBar
        searchInput={searchInput}
        appliedSearch={searchParam}
        status={status}
        companyId={companyId}
        filteredCompanyName={filteredCompanyName}
        employmentType={employmentType}
        workMode={workMode}
        sortBy={sortBy}
        sortOrder={sortOrder}
        totalCount={meta?.total}
        hasActiveFilters={hasActiveFilters}
        onSearchInputChange={setSearchInput}
        onClearSearch={handleClearSearch}
        onStatusChange={(next) =>
          updateParams({
            status: next === DEFAULT_STATUS ? undefined : next,
          })
        }
        onClearCompanyId={() => updateParams({ companyId: undefined })}
        onEmploymentTypeChange={(next) =>
          updateParams({ employmentType: next })
        }
        onWorkModeChange={(next) => updateParams({ workMode: next })}
        onSortByChange={(next) =>
          updateParams(
            { sortBy: next === DEFAULT_SORT_BY ? undefined : next },
            true,
          )
        }
        onToggleSortOrder={() =>
          updateParams(
            {
              sortOrder: sortOrder === "asc" ? undefined : "asc",
            },
            true,
          )
        }
        onResetAllFilters={handleResetAllFilters}
      />

      {/* Bảng / Thẻ dữ liệu — đầy đủ 5 trạng thái */}
      <section
        aria-label="Danh sách tin tuyển dụng trong hàng đợi xét duyệt"
        aria-busy={queueQuery.isFetching}
        className="overflow-hidden rounded-panel border border-line bg-surface shadow-sm"
      >
        {queueQuery.isPending ? (
          <EmployerJobsSkeleton />
        ) : isForbiddenError ? (
          <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-card border border-danger-border bg-danger-bg text-danger-ink">
              <ShieldAlert className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="text-h3 text-ink">
              Không có quyền truy cập hàng đợi xét duyệt
            </h2>
            <p className="max-w-md text-small text-ink-2">
              {extractApiErrorMessage(
                queueQuery.error,
                "Chỉ tài khoản Career Center có quyền JOB_APPROVE mới được xem và xử lý hàng đợi tin tuyển dụng.",
              )}
            </p>
          </div>
        ) : queueQuery.isError ? (
          <div className="space-y-3 p-5">
            <Alert
              variant="danger"
              title="Không thể tải hàng đợi duyệt tin tuyển dụng"
            >
              {extractApiErrorMessage(
                queueQuery.error,
                "Đã xảy ra lỗi khi đồng bộ hàng đợi xét duyệt từ máy chủ.",
              )}
            </Alert>
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => void queueQuery.refetch()}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Thử tải lại</span>
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2.5 px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-card border border-line bg-canvas text-sage-ink">
              <ShieldCheck className="h-6 w-6" aria-hidden="true" />
            </div>

            <h2 className="text-h3 text-ink">
              {hasActiveFilters
                ? "Không tìm thấy tin tuyển dụng phù hợp"
                : "Hiện chưa có tin tuyển dụng nào chờ duyệt"}
            </h2>

            <p className="max-w-md text-small text-ink-2">
              {hasActiveFilters
                ? "Hãy thử đổi từ khóa (tiêu đề, tên công ty, MST) hoặc đặt lại bộ lọc về hàng đợi mặc định."
                : "Tất cả tin tuyển dụng gửi lên đã được xử lý xong. Bạn có thể chuyển sang các tab Đang tuyển, Bị từ chối hoặc Tất cả để tra cứu."}
            </p>

            {hasActiveFilters && (
              <Button
                type="button"
                variant="outline"
                size="md"
                className="mt-2 bg-surface"
                onClick={handleResetAllFilters}
              >
                <FilterX className="h-4 w-4" aria-hidden="true" />
                <span>Về hàng đợi mặc định</span>
              </Button>
            )}
          </div>
        ) : (
          <div
            className={cn(
              "transition-opacity duration-150",
              queueQuery.isFetching && "opacity-65",
            )}
          >
            <CareerCenterJobMobileList
              items={items}
              todayVn={todayVn}
              returnTo={returnTo}
              canManageJobs={canManageJobs}
              pendingJobId={pendingJobId}
              onRequestApprove={(job) => {
                setDialogError(null);
                setApproveTarget(job);
              }}
              onRequestReject={(job) => {
                setDialogError(null);
                setRejectTarget(job);
              }}
              onRequestClose={(job) => {
                setDialogError(null);
                setCloseTarget(job);
              }}
            />

            <CareerCenterJobsTable
              items={items}
              sortBy={sortBy}
              sortOrder={sortOrder}
              todayVn={todayVn}
              returnTo={returnTo}
              canManageJobs={canManageJobs}
              pendingJobId={pendingJobId}
              onSort={handleTableSort}
              onRequestApprove={(job) => {
                setDialogError(null);
                setApproveTarget(job);
              }}
              onRequestReject={(job) => {
                setDialogError(null);
                setRejectTarget(job);
              }}
              onRequestClose={(job) => {
                setDialogError(null);
                setCloseTarget(job);
              }}
            />

            {/* Thanh phân trang */}
            {meta && (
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
                    <span className="text-caption text-ink-3">Mỗi trang</span>
                    <div className="inline-flex items-center rounded-pill border border-line bg-surface p-0.5 shadow-sm">
                      {EMPLOYER_JOB_PAGE_SIZES.map((size) => {
                        const active = limit === size;
                        return (
                          <button
                            key={size}
                            type="button"
                            aria-pressed={active}
                            onClick={() =>
                              updateParams({
                                limit:
                                  size === DEFAULT_PAGE_SIZE
                                    ? undefined
                                    : String(size),
                              })
                            }
                            className={cn(
                              "min-h-[30px] rounded-pill px-2.5 py-1 text-caption font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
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

                <nav
                  aria-label="Phân trang hàng đợi duyệt tin tuyển dụng"
                  className="flex items-center justify-between gap-2 md:justify-end"
                >
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="min-h-[44px] bg-surface md:min-h-[36px]"
                    disabled={meta.page <= 1 || queueQuery.isFetching}
                    onClick={() =>
                      updateParams(
                        {
                          page:
                            meta.page - 1 <= 1
                              ? undefined
                              : String(meta.page - 1),
                        },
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
                          disabled={queueQuery.isFetching}
                          onClick={() =>
                            updateParams(
                              {
                                page: entry === 1 ? undefined : String(entry),
                              },
                              true,
                            )
                          }
                          className={cn(
                            "inline-flex h-9 min-w-[36px] items-center justify-center rounded-button border px-2.5 text-small font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-60",
                            isCurrent
                              ? "border-brand-600 bg-brand-600 text-white shadow-sm"
                              : "border-line bg-surface text-ink-2 hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700",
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
                    className="min-h-[44px] bg-surface md:min-h-[36px]"
                    disabled={meta.page >= totalPages || queueQuery.isFetching}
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

      {/* Hộp thoại Phê duyệt nhanh từ Hàng đợi (EmptyBodyPipe) */}
      <ApproveCareerCenterJobDialog
        open={approveTarget !== null}
        job={approveTarget}
        isApproving={approveMutation.isPending}
        errorMessage={dialogError}
        onClose={() => {
          setApproveTarget(null);
          setDialogError(null);
        }}
        onConfirm={handleConfirmApprove}
      />

      {/* Hộp thoại Từ chối nhanh từ Hàng đợi (lý do bắt buộc, max 2.000 ký tự) */}
      <RejectCareerCenterJobDialog
        open={rejectTarget !== null}
        job={rejectTarget}
        isRejecting={rejectMutation.isPending}
        errorMessage={dialogError}
        onClose={() => {
          setRejectTarget(null);
          setDialogError(null);
        }}
        onSubmitReason={handleConfirmReject}
      />

      {/* Hộp thoại Đóng tin đã đăng từ tab Đang tuyển / Tất cả (lý do tùy chọn, max 500 ký tự) */}
      <CloseCareerCenterJobDialog
        open={closeTarget !== null}
        job={closeTarget}
        isClosing={closeMutation.isPending}
        errorMessage={dialogError}
        onClose={() => {
          setCloseTarget(null);
          setDialogError(null);
        }}
        onConfirmClose={handleConfirmClose}
      />
    </div>
  );
}
