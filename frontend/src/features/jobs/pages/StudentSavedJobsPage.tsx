import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
} from "react";
import { isAxiosError } from "axios";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Compass,
  Info,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  X,
} from "lucide-react";
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import {
  getDefaultRouteByRole,
  getStoredUser,
} from "@/features/auth/utils/authSession";
import { usePermission } from "@/shared/hooks/usePermission";
import { extractApiErrorMessage } from "@/shared/lib/apiError";
import { cn } from "@/shared/lib/cn";
import { jobDiscoveryApi } from "../api/jobsApi";
import { PUBLIC_JOB_QUERY_KEYS } from "../api/queryKeys";
import { SavedJobCard } from "../components/SavedJobCard";
import { SavedJobsSkeleton } from "../components/SavedJobsSkeleton";
import { getTodayVnDateString } from "../constants/jobDisplay";
import {
  parseSavedJobsSearchParams,
  SAVED_JOBS_DEFAULT_LIMIT,
} from "../constants/savedJobsDisplay";
import { useSavedJobs } from "../hooks/useSavedJobs";
import type { SavedJobItem } from "../types";

interface ToastState {
  id: number;
  kind: "success" | "info" | "error";
  message: string;
  undoJobId?: string;
}

const TOAST_AUTO_DISMISS_MS = 6000;

function getVisiblePageNumbers(
  currentPage: number,
  totalPages: number,
): number[] {
  const maxVisible = 5;
  if (totalPages <= maxVisible) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  const half = Math.floor(maxVisible / 2);
  let start = Math.max(1, currentPage - half);
  const end = Math.min(totalPages, start + maxVisible - 1);
  start = Math.max(1, end - maxVisible + 1);
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

/**
 * StudentSavedJobsPage — Trang Việc làm đã lưu (/student/saved-jobs, Module 07 — P1).
 * Quyền truy cập: Chỉ tài khoản vai trò STUDENT có quyền JOB_BOOKMARK.
 */
export default function StudentSavedJobsPage(): ReactElement {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const storedUser = getStoredUser();
  const isStudent = storedUser?.roles?.includes("STUDENT") ?? false;
  const hasBookmarkPermission = usePermission("JOB_BOOKMARK");
  const canAccess = isStudent && hasBookmarkPermission;
  const homeRoute = getDefaultRouteByRole(storedUser?.roles);

  const searchParamsString = searchParams.toString();
  const parsedQuery = useMemo(
    () => parseSavedJobsSearchParams(new URLSearchParams(searchParamsString)),
    [searchParamsString],
  );

  const currentPage = parsedQuery.page;
  const currentLimit = parsedQuery.limit;
  const fromUrl = searchParamsString
    ? `/student/saved-jobs?${searchParamsString}`
    : "/student/saved-jobs";

  const savedJobsQuery = useSavedJobs(
    { page: currentPage, limit: currentLimit },
    { enabled: canAccess && !parsedQuery.isInvalid },
  );

  const [pendingJobIds, setPendingJobIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [isUndoing, setIsUndoing] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const toastSeqRef = useRef(0);
  const resultsTopRef = useRef<HTMLDivElement>(null);

  const dismissToast = useCallback((): void => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback(
    (next: Omit<ToastState, "id">): void => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastSeqRef.current += 1;
      setToast({ ...next, id: toastSeqRef.current });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
        toastTimerRef.current = null;
      }, TOAST_AUTO_DISMISS_MS);
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = "Việc làm đã lưu • Cổng Việc làm AGU";
    return () => {
      document.title = previousTitle;
    };
  }, []);

  const goToPage = useCallback(
    (nextPage: number): void => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (nextPage <= 1) {
            next.delete("page");
          } else {
            next.set("page", String(nextPage));
          }
          if (currentLimit === SAVED_JOBS_DEFAULT_LIMIT) {
            next.delete("limit");
          }
          return next;
        },
        { replace: false },
      );
      resultsTopRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    },
    [currentLimit, setSearchParams],
  );

  const resetToFirstPage = useCallback((): void => {
    setSearchParams(new URLSearchParams(), { replace: true });
  }, [setSearchParams]);

  const invalidateRelatedQueries = useCallback(
    async (jobId: string): Promise<void> => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: PUBLIC_JOB_QUERY_KEYS.bookmarks(),
        }),
        queryClient.invalidateQueries({
          queryKey: PUBLIC_JOB_QUERY_KEYS.lists(),
        }),
        queryClient.invalidateQueries({
          queryKey: PUBLIC_JOB_QUERY_KEYS.detail(jobId),
        }),
      ]);
    },
    [queryClient],
  );

  const items = useMemo(
    () => savedJobsQuery.data?.items ?? [],
    [savedJobsQuery.data?.items],
  );
  const meta = savedJobsQuery.data?.meta;
  const total = meta?.total ?? 0;
  const totalPages = meta?.totalPages ?? 0;
  const hasUnavailableInPage = useMemo(
    () => items.some((entry) => !entry.isAvailable),
    [items],
  );
  const todayVn = getTodayVnDateString();

  const handleRemoveBookmark = useCallback(
    async (item: SavedJobItem): Promise<void> => {
      const targetJobId = item.jobId;
      if (pendingJobIds.has(targetJobId)) return;

      setPendingJobIds((prev) => {
        const next = new Set(prev);
        next.add(targetJobId);
        return next;
      });

      const isLastItemOnCurrentPage = items.length === 1 && currentPage > 1;

      try {
        await jobDiscoveryApi.removePublicJobBookmark(targetJobId);
        await invalidateRelatedQueries(targetJobId);

        if (isLastItemOnCurrentPage) {
          goToPage(currentPage - 1);
        }

        showToast({
          kind: "success",
          message: `Đã bỏ lưu "${item.job.title}".`,
          undoJobId: item.isAvailable ? targetJobId : undefined,
        });
      } catch (error) {
        const status = isAxiosError(error)
          ? error.response?.status
          : undefined;

        if (status === 401) {
          navigate("/login", { replace: true, state: { from: location } });
          return;
        }

        if (status === 404) {
          await invalidateRelatedQueries(targetJobId);
          if (isLastItemOnCurrentPage) {
            goToPage(currentPage - 1);
          }
          showToast({
            kind: "info",
            message: "Tin này đã được bỏ lưu trước đó.",
          });
          return;
        }

        showToast({
          kind: "error",
          message: extractApiErrorMessage(
            error,
            "Không thể bỏ lưu tin tuyển dụng. Vui lòng thử lại.",
          ),
        });
      } finally {
        setPendingJobIds((prev) => {
          const next = new Set(prev);
          next.delete(targetJobId);
          return next;
        });
      }
    },
    [
      currentPage,
      goToPage,
      invalidateRelatedQueries,
      items.length,
      location,
      navigate,
      pendingJobIds,
      showToast,
    ],
  );

  const handleUndoRemove = useCallback(
    async (jobId: string): Promise<void> => {
      if (isUndoing) return;
      setIsUndoing(true);

      try {
        await jobDiscoveryApi.createPublicJobBookmark(jobId);
        await invalidateRelatedQueries(jobId);
        showToast({
          kind: "success",
          message: "Đã lưu lại tin tuyển dụng.",
        });
      } catch (error) {
        const status = isAxiosError(error)
          ? error.response?.status
          : undefined;

        if (status === 401) {
          navigate("/login", { replace: true, state: { from: location } });
          return;
        }

        if (status === 409) {
          await invalidateRelatedQueries(jobId);
          showToast({
            kind: "info",
            message: "Tin này đã có trong danh sách đã lưu.",
          });
          return;
        }

        if (status === 404) {
          await invalidateRelatedQueries(jobId);
          showToast({
            kind: "info",
            message: "Tin tuyển dụng không còn khả dụng để lưu lại.",
          });
          return;
        }

        showToast({
          kind: "error",
          message: extractApiErrorMessage(
            error,
            "Chưa thể hoàn tác bỏ lưu. Vui lòng thử lại.",
          ),
        });
      } finally {
        setIsUndoing(false);
      }
    },
    [invalidateRelatedQueries, isUndoing, location, navigate, showToast],
  );

  // ── RBAC guard 403 trên tầng giao diện ──
  if (!canAccess) {
    return (
      <main className="mx-auto max-w-3xl">
        <section
          role="alert"
          className="rounded-panel border border-warning-border bg-surface px-6 py-12 text-center shadow-sm"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-pill bg-warning-bg text-warning-ink">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-h3 font-bold text-ink">
            Không có quyền truy cập danh sách việc làm đã lưu
          </h1>
          <p className="mx-auto mt-2 max-w-md text-small text-ink-2">
            Tính năng Việc làm đã lưu chỉ dành cho tài khoản sinh viên có quyền
            lưu tin tuyển dụng. Vui lòng quay về không gian làm việc của bạn.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to={homeRoute}
              className="inline-flex h-10 items-center justify-center rounded-button bg-brand-600 px-4 text-small font-semibold text-white transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              Về trang chính
            </Link>
          </div>
        </section>
      </main>
    );
  }

  const queryErrorStatus =
    savedJobsQuery.isError && isAxiosError(savedJobsQuery.error)
      ? savedJobsQuery.error.response?.status
      : undefined;

  if (queryErrorStatus === 401) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  const startIndex = total > 0 ? (currentPage - 1) * currentLimit + 1 : 0;
  const endIndex =
    total > 0 ? Math.min(total, startIndex + Math.max(0, items.length - 1)) : 0;
  const visiblePageNumbers = getVisiblePageNumbers(currentPage, totalPages);

  return (
    <main className="mx-auto max-w-5xl space-y-5 pb-12">
      {/* ── A. Header trang ── */}
      <header
        ref={resultsTopRef}
        className="border-b border-line pb-5"
      >
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-h1 font-bold tracking-tight text-ink">
              Việc làm đã lưu
            </h1>
            <p className="mt-1 text-small text-ink-2">
              Quản lý các cơ hội việc làm bạn đã đánh dấu để theo dõi và ứng
              tuyển sau
            </p>
          </div>

          <Link
            to="/student/jobs"
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 self-start rounded-button border border-line-strong bg-surface px-4 text-small font-semibold text-ink transition-colors hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus md:self-auto"
          >
            <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Tìm thêm việc làm</span>
          </Link>
        </div>

        {/* Hàng metadata tĩnh */}
        {!parsedQuery.isInvalid && !savedJobsQuery.isError && (
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-small text-ink-2">
            <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums text-ink">
              <Bookmark
                className="h-4 w-4 shrink-0 text-brand-600"
                aria-hidden="true"
              />
              {savedJobsQuery.isPending ? (
                <span className="inline-block h-4 w-28 animate-pulse rounded-button bg-subtle" />
              ) : (
                <span>{total} việc làm đã lưu</span>
              )}
            </span>

            <span aria-hidden="true" className="text-line-strong">
              ·
            </span>

            <span className="text-ink-2">Sắp xếp: Mới lưu gần đây</span>
          </div>
        )}
      </header>

      {/* Thanh thông tin mảnh khi trong trang hiện tại có tin không còn khả dụng */}
      {!savedJobsQuery.isPending &&
        !savedJobsQuery.isError &&
        !parsedQuery.isInvalid &&
        hasUnavailableInPage && (
          <div
            role="note"
            className="flex items-start gap-2.5 rounded-card border border-line bg-subtle px-4 py-2.5 text-xs text-ink-2"
          >
            <Info
              className="mt-0.5 h-4 w-4 shrink-0 text-ink-3"
              aria-hidden="true"
            />
            <p>
              Một số tin tuyển dụng đã đóng hoặc hết hạn vẫn được giữ lại để
              bạn tiện đối chiếu. Bạn có thể bỏ lưu các tin này bất cứ lúc nào.
            </p>
          </div>
        )}

      {/* ── B. Các trạng thái nội dung ── */}
      {parsedQuery.isInvalid || queryErrorStatus === 400 ? (
        <section
          role="alert"
          className="rounded-panel border border-warning-border bg-surface px-6 py-12 text-center shadow-sm"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-pill bg-warning-bg text-warning-ink">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-h3 font-semibold text-ink">
            Tham số trang không hợp lệ
          </h2>
          <p className="mx-auto mt-2 max-w-md text-small text-ink-2">
            Số trang hoặc giới hạn hiển thị trên đường dẫn không nằm trong phạm
            vi hỗ trợ. Hãy quay về trang 1 để xem danh sách việc làm đã lưu.
          </p>
          <div className="mt-5">
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={resetToFirstPage}
            >
              Quay về trang 1
            </Button>
          </div>
        </section>
      ) : queryErrorStatus === 403 ? (
        <section
          role="alert"
          className="rounded-panel border border-warning-border bg-surface px-6 py-12 text-center shadow-sm"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-pill bg-warning-bg text-warning-ink">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-h3 font-semibold text-ink">
            Bạn chưa có quyền xem danh sách này
          </h2>
          <p className="mx-auto mt-2 max-w-md text-small text-ink-2">
            {extractApiErrorMessage(
              savedJobsQuery.error,
              "Tài khoản hiện tại không có quyền xem việc làm đã lưu hoặc chưa hoàn thiện hồ sơ sinh viên.",
            )}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to="/student/profile"
              className="inline-flex h-10 items-center justify-center rounded-button bg-brand-600 px-4 text-small font-semibold text-white transition-colors hover:bg-brand-700"
            >
              Kiểm tra hồ sơ sinh viên
            </Link>
            <Link
              to={homeRoute}
              className="inline-flex h-10 items-center justify-center rounded-button border border-line-strong bg-surface px-4 text-small font-semibold text-ink transition-colors hover:border-brand-400 hover:bg-brand-50"
            >
              Về trang chính
            </Link>
          </div>
        </section>
      ) : savedJobsQuery.isPending ? (
        <SavedJobsSkeleton count={4} />
      ) : savedJobsQuery.isError ? (
        <div className="space-y-3">
          <Alert
            variant="danger"
            title="Không thể tải danh sách việc làm đã lưu"
          >
            {extractApiErrorMessage(
              savedJobsQuery.error,
              "Đã xảy ra lỗi kết nối hoặc lỗi máy chủ. Vui lòng thử lại.",
            )}
          </Alert>
          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void savedJobsQuery.refetch()}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Thử lại</span>
            </Button>
          </div>
        </div>
      ) : items.length === 0 && total === 0 ? (
        <section className="rounded-panel border border-line bg-surface px-6 py-14 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-pill bg-brand-50 text-brand-600">
            <Bookmark className="h-7 w-7" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-h3 font-semibold text-ink">
            Bạn chưa lưu việc làm nào
          </h2>
          <p className="mx-auto mt-2 max-w-md text-small text-ink-2">
            Hãy khám phá các cơ hội thực tập và việc làm mới nhất từ doanh
            nghiệp đối tác AGU, sau đó đánh dấu để dễ dàng theo dõi tại đây.
          </p>
          <div className="mt-6">
            <Link
              to="/student/jobs"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-button bg-brand-600 px-5 text-small font-semibold text-white transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <Compass className="h-4 w-4" aria-hidden="true" />
              <span>Khám phá việc làm</span>
            </Link>
          </div>
        </section>
      ) : items.length === 0 && total > 0 ? (
        <section className="rounded-panel border border-line bg-surface px-6 py-12 text-center shadow-sm">
          <h2 className="text-h3 font-semibold text-ink">
            Trang này không có dữ liệu
          </h2>
          <p className="mx-auto mt-2 max-w-md text-small text-ink-2">
            Số lượng việc làm đã lưu đã thay đổi. Hãy quay về trang 1 để xem
            danh sách mới nhất.
          </p>
          <div className="mt-5">
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={resetToFirstPage}
            >
              Quay về trang 1
            </Button>
          </div>
        </section>
      ) : (
        <>
          <section
            aria-label="Danh sách việc làm đã lưu"
            className={cn(
              "space-y-3 transition-opacity duration-150",
              savedJobsQuery.isPlaceholderData && "opacity-65",
            )}
          >
            {items.map((item) => (
              <SavedJobCard
                key={item.id}
                item={item}
                fromUrl={fromUrl}
                todayVn={todayVn}
                isRemoving={pendingJobIds.has(item.jobId)}
                onRemove={(target) => void handleRemoveBookmark(target)}
              />
            ))}
          </section>

          {/* ── C. Thanh phân trang ── */}
          <div className="flex flex-col items-center justify-between gap-3 rounded-card border border-line bg-surface px-4 py-3 shadow-sm md:flex-row">
            <p className="text-caption tabular-nums text-ink-2">
              Hiển thị{" "}
              <span className="font-semibold text-ink">
                {startIndex}–{endIndex}
              </span>{" "}
              trên tổng{" "}
              <span className="font-semibold text-ink">{total}</span> việc làm
              đã lưu
            </p>

            {totalPages > 1 && (
              <nav
                aria-label="Phân trang việc làm đã lưu"
                className="flex items-center gap-1.5"
              >
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => goToPage(currentPage - 1)}
                  aria-label="Trang trước"
                  className="inline-flex h-9 items-center gap-1 rounded-input border border-line-strong bg-surface px-2.5 text-caption font-semibold text-ink transition-colors hover:border-brand-400 hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden md:inline">Trước</span>
                </button>

                {visiblePageNumbers.map((pageNum) => {
                  const active = pageNum === currentPage;
                  return (
                    <button
                      key={pageNum}
                      type="button"
                      aria-current={active ? "page" : undefined}
                      onClick={() => goToPage(pageNum)}
                      className={cn(
                        "inline-flex h-9 min-w-9 items-center justify-center rounded-input border px-2.5 text-caption font-semibold tabular-nums transition-colors",
                        active
                          ? "border-brand-600 bg-brand-600 text-white"
                          : "border-line-strong bg-surface text-ink hover:border-brand-400 hover:bg-brand-50",
                      )}
                    >
                      {pageNum}
                    </button>
                  );
                })}

                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => goToPage(currentPage + 1)}
                  aria-label="Trang tiếp theo"
                  className="inline-flex h-9 items-center gap-1 rounded-input border border-line-strong bg-surface px-2.5 text-caption font-semibold text-ink transition-colors hover:border-brand-400 hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <span className="hidden md:inline">Sau</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </nav>
            )}
          </div>
        </>
      )}

      {/* ── D. Toast phản hồi (kèm nút Hoàn tác chỉ khi tin vừa bỏ lưu còn khả dụng) ── */}
      {toast && (
        <div
          role={toast.kind === "error" ? "alert" : "status"}
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-3 rounded-card border border-line-strong bg-surface px-4 py-3 shadow-lg"
        >
          <p
            className={cn(
              "min-w-0 flex-1 text-small font-medium",
              toast.kind === "error"
                ? "text-danger-ink"
                : toast.kind === "info"
                  ? "text-ink-2"
                  : "text-ink",
            )}
          >
            {toast.message}
          </p>

          {toast.undoJobId && (
            <button
              type="button"
              disabled={isUndoing}
              onClick={() => void handleUndoRemove(toast.undoJobId as string)}
              className="inline-flex shrink-0 items-center gap-1 rounded-button border border-brand-200 bg-brand-50 px-2.5 py-1 text-caption font-semibold text-brand-700 transition-colors hover:border-brand-400 hover:bg-brand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-60"
            >
              {isUndoing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Hoàn tác</span>
            </button>
          )}

          <button
            type="button"
            onClick={dismissToast}
            aria-label="Đóng thông báo"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-button text-ink-3 transition-colors hover:bg-subtle hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </main>
  );
}
