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
  RefreshCw,
  RotateCcw,
  ShieldAlert,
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
import { Toast } from "@/components/ui/Toast";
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

interface UndoEntry {
  jobId: string;
  title: string;
}

interface ToastState {
  id: number;
  kind: "success" | "info" | "error";
  message: string;
  undoJobId?: string;
}

const TOAST_AUTO_DISMISS_MS = 6000;
const ERROR_TOAST_AUTO_DISMISS_MS = 0;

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
 * StudentSavedJobsPage — Trang Việc làm đã lưu (/student/saved-jobs, Module 07 — P1).
 * Quyền truy cập: Chỉ tài khoản vai trò STUDENT có quyền JOB_BOOKMARK.
 */
export default function StudentSavedJobsPage(): ReactElement {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const storedUser = useMemo(() => getStoredUser(), []);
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
  const [undoingJobId, setUndoingJobId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const undoQueueRef = useRef<UndoEntry[]>([]);
  const pendingJobIdsRef = useRef<Set<string>>(new Set());
  const liveRemainingIdsRef = useRef<Set<string>>(new Set());
  const undoingJobIdRef = useRef<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const toastStartedAtRef = useRef<number | null>(null);
  const toastRemainingMsRef = useRef<number>(0);
  const toastPausedRef = useRef<boolean>(false);
  const toastSeqRef = useRef(0);
  const resultsTopRef = useRef<HTMLDivElement>(null);

  const clearToastTimer = useCallback((): void => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    toastStartedAtRef.current = null;
  }, []);

  const scheduleToastTimer = useCallback(
    (durationMs: number): void => {
      clearToastTimer();
      toastRemainingMsRef.current = durationMs;
      if (durationMs <= 0 || toastPausedRef.current || undoingJobIdRef.current) {
        return;
      }
      toastStartedAtRef.current = Date.now();
      toastTimerRef.current = window.setTimeout(() => {
        toastTimerRef.current = null;
        toastStartedAtRef.current = null;
        toastRemainingMsRef.current = 0;
        undoQueueRef.current = [];
        setToast(null);
      }, durationMs);
    },
    [clearToastTimer],
  );

  const pauseToastTimer = useCallback((): void => {
    toastPausedRef.current = true;
    if (toastTimerRef.current !== null && toastStartedAtRef.current !== null) {
      const elapsed = Date.now() - toastStartedAtRef.current;
      toastRemainingMsRef.current = Math.max(
        1500,
        toastRemainingMsRef.current - elapsed,
      );
    }
    clearToastTimer();
  }, [clearToastTimer]);

  const resumeToastTimer = useCallback((): void => {
    toastPausedRef.current = false;
    if (toastRemainingMsRef.current > 0 && !undoingJobIdRef.current) {
      scheduleToastTimer(toastRemainingMsRef.current);
    }
  }, [scheduleToastTimer]);

  const dismissToast = useCallback((): void => {
    clearToastTimer();
    toastRemainingMsRef.current = 0;
    toastPausedRef.current = false;
    undoQueueRef.current = [];
    setToast(null);
  }, [clearToastTimer]);

  const showToast = useCallback(
    (next: Omit<ToastState, "id">, durationMs = TOAST_AUTO_DISMISS_MS): void => {
      toastSeqRef.current += 1;
      toastPausedRef.current = false;
      setToast({ ...next, id: toastSeqRef.current });
      scheduleToastTimer(
        next.kind === "error" ? ERROR_TOAST_AUTO_DISMISS_MS : durationMs,
      );
    },
    [scheduleToastTimer],
  );

  useEffect(() => {
    if (!toast) return;
    const handleEscape = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        dismissToast();
      }
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [dismissToast, toast]);

  useEffect(() => {
    return () => {
      clearToastTimer();
    };
  }, [clearToastTimer]);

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
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("page");
        const parsedCheck = parseSavedJobsSearchParams(next);
        if (parsedCheck.isInvalid) {
          next.delete("limit");
        }
        return next;
      },
      { replace: true },
    );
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
  const availableOnPage = useMemo(
    () => items.filter((entry) => entry.isAvailable).length,
    [items],
  );
  const unavailableOnPage = Math.max(0, items.length - availableOnPage);
  const hasUnavailableInPage = unavailableOnPage > 0;
  const todayVn = getTodayVnDateString();

  // Đồng bộ tập ID còn lại trên trang hiện tại để tránh stale closure khi bỏ lưu đồng thời nhiều tin cuối trang
  useEffect(() => {
    liveRemainingIdsRef.current = new Set(items.map((entry) => entry.jobId));
  }, [items]);

  const handleRemoveBookmark = useCallback(
    async (item: SavedJobItem): Promise<void> => {
      const targetJobId = item.jobId;
      if (pendingJobIdsRef.current.has(targetJobId)) return;

      pendingJobIdsRef.current.add(targetJobId);
      setPendingJobIds(new Set(pendingJobIdsRef.current));

      try {
        await jobDiscoveryApi.removePublicJobBookmark(targetJobId);

        liveRemainingIdsRef.current.delete(targetJobId);
        const shouldStepBack =
          liveRemainingIdsRef.current.size === 0 && currentPage > 1;
        if (shouldStepBack) {
          goToPage(currentPage - 1);
        }
        await invalidateRelatedQueries(targetJobId);

        if (item.isAvailable) {
          const nextQueue = [
            ...undoQueueRef.current.filter((entry) => entry.jobId !== targetJobId),
            { jobId: targetJobId, title: item.job.title },
          ].slice(-5);
          undoQueueRef.current = nextQueue;
          showToast({
            kind: "success",
            message:
              nextQueue.length > 1
                ? `Đã bỏ lưu "${item.job.title}" (${nextQueue.length} tin có thể hoàn tác).`
                : `Đã bỏ lưu "${item.job.title}".`,
            undoJobId: targetJobId,
          });
        } else {
          showToast({
            kind: "success",
            message: `Đã bỏ lưu "${item.job.title}".`,
          });
        }
      } catch (error) {
        const status = isAxiosError(error)
          ? error.response?.status
          : undefined;

        if (status === 401) {
          navigate("/login", { replace: true, state: { from: location } });
          return;
        }

        if (status === 404) {
          liveRemainingIdsRef.current.delete(targetJobId);
          const shouldStepBack =
            liveRemainingIdsRef.current.size === 0 && currentPage > 1;
          if (shouldStepBack) {
            goToPage(currentPage - 1);
          }
          await invalidateRelatedQueries(targetJobId);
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
        pendingJobIdsRef.current.delete(targetJobId);
        setPendingJobIds(new Set(pendingJobIdsRef.current));
      }
    },
    [currentPage, goToPage, invalidateRelatedQueries, location, navigate, showToast],
  );

  const handleUndoRemove = useCallback(
    async (jobId: string): Promise<void> => {
      if (undoingJobIdRef.current) return;
      undoingJobIdRef.current = jobId;
      setUndoingJobId(jobId);
      clearToastTimer();

      try {
        await jobDiscoveryApi.createPublicJobBookmark(jobId);
        await invalidateRelatedQueries(jobId);

        const nextQueue = undoQueueRef.current.filter(
          (entry) => entry.jobId !== jobId,
        );
        undoQueueRef.current = nextQueue;
        const remainingUndo = nextQueue[nextQueue.length - 1];

        showToast(
          remainingUndo
            ? {
                kind: "success",
                message: `Đã lưu lại tin. Bạn vẫn có thể hoàn tác "${remainingUndo.title}".`,
                undoJobId: remainingUndo.jobId,
              }
            : {
                kind: "success",
                message: "Đã lưu lại tin tuyển dụng.",
              },
        );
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
          undoQueueRef.current = undoQueueRef.current.filter(
            (entry) => entry.jobId !== jobId,
          );
          showToast({
            kind: "info",
            message: "Tin này đã có trong danh sách đã lưu.",
          });
          return;
        }

        if (status === 404) {
          await invalidateRelatedQueries(jobId);
          undoQueueRef.current = undoQueueRef.current.filter(
            (entry) => entry.jobId !== jobId,
          );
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
        undoingJobIdRef.current = null;
        setUndoingJobId(null);
      }
    },
    [clearToastTimer, invalidateRelatedQueries, location, navigate, showToast],
  );

  // ── RBAC guard 403 trên tầng giao diện ──
  if (!canAccess) {
    return (
      <div className="mx-auto max-w-3xl">
        <section
          role="alert"
          className="rounded-panel border border-warning-border bg-surface px-6 py-12 text-center shadow-sm"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-pill bg-warning-bg text-warning-ink">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-h3 font-bold text-ink">
            Không có quyền truy cập danh sách việc làm đã lưu
          </h2>
          <p className="mx-auto mt-2 max-w-md text-small text-ink-2">
            Tính năng Việc làm đã lưu chỉ dành cho tài khoản sinh viên có quyền
            lưu tin tuyển dụng. Vui lòng quay về không gian làm việc của bạn.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to={homeRoute}
              className="inline-flex h-11 items-center justify-center rounded-button bg-brand-600 px-4 text-small font-semibold text-white transition-colors hover:bg-brand-solid-hover active:bg-brand-solid-active focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus desktop:h-10"
            >
              Về trang chính
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const queryErrorStatus =
    savedJobsQuery.isError && isAxiosError(savedJobsQuery.error)
      ? savedJobsQuery.error.response?.status
      : undefined;

  if (queryErrorStatus === 401) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  const displayPage = meta?.page ?? currentPage;
  const startIndex = total > 0 ? (displayPage - 1) * currentLimit + 1 : 0;
  const endIndex =
    total > 0 ? Math.min(total, startIndex + Math.max(0, items.length - 1)) : 0;
  const effectiveTotalPages = Math.max(totalPages, 1);
  const visiblePageNumbers = buildPageNumbers(currentPage, effectiveTotalPages);

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-12">
      {/* ── A. Thanh tóm tắt & điều hướng (không lặp thẻ <h1> "Việc làm đã lưu" của AppHeader) ── */}
      <header
        ref={resultsTopRef}
        className="scroll-mt-20 border-b border-line pb-5"
      >
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-h1 font-bold tracking-tight text-ink">
              Theo dõi các cơ hội đã đánh dấu
            </h2>
            <p className="mt-1 text-small text-ink-2">
              Quản lý các cơ hội việc làm bạn đã đánh dấu để theo dõi và ứng
              tuyển sau
            </p>
          </div>

          <Link
            to="/student/jobs"
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 self-start rounded-button border border-line-strong bg-surface px-4 text-small font-semibold text-ink transition-colors hover:border-brand-400 hover:bg-brand-50 hover:text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus md:self-auto desktop:h-10"
          >
            <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Tìm thêm việc làm</span>
          </Link>
        </div>

        {/* Hàng metadata & tóm tắt số tin đang mở / không còn tuyển */}
        {!parsedQuery.isInvalid && !savedJobsQuery.isError && (
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-small text-ink-2">
            <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums text-ink">
              <Bookmark
                className="h-4 w-4 shrink-0 text-brand-text"
                aria-hidden="true"
              />
              {savedJobsQuery.isPending ? (
                <span className="inline-block h-4 w-28 animate-pulse rounded-button bg-subtle" />
              ) : (
                <span>{total} việc làm đã lưu</span>
              )}
            </span>

            {!savedJobsQuery.isPending && items.length > 0 && (
              <>
                <span
                  aria-hidden="true"
                  className="hidden h-3.5 w-px bg-line-strong md:inline-block"
                />
                <span className="inline-flex items-center gap-1.5 rounded-pill border border-success-border bg-success-bg px-2.5 py-0.5 text-caption font-semibold tabular-nums text-success-ink">
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-pill bg-success-ink"
                  />
                  <span>
                    {availableOnPage} đang mở
                    {totalPages > 1 ? " (trang này)" : ""}
                  </span>
                </span>
                {unavailableOnPage > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-pill border border-neutral-border bg-neutral-bg px-2.5 py-0.5 text-caption font-semibold tabular-nums text-neutral-ink">
                    <span>
                      {unavailableOnPage} không còn tuyển
                      {totalPages > 1 ? " (trang này)" : ""}
                    </span>
                  </span>
                )}
              </>
            )}

            <span aria-hidden="true" className="text-line-strong">
              ·
            </span>

            <span className="text-ink-2">
              Đang hiển thị theo thứ tự mới lưu gần đây
            </span>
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
            className="flex items-start gap-2.5 rounded-card border border-line bg-subtle px-4 py-2.5 text-caption text-ink-2"
          >
            <Info
              className="mt-0.5 h-4 w-4 shrink-0 text-ink-2"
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
              to={homeRoute}
              className="inline-flex h-11 items-center justify-center rounded-button bg-brand-600 px-4 text-small font-semibold text-white transition-colors hover:bg-brand-solid-hover active:bg-brand-solid-active focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus desktop:h-10"
            >
              Về trang chính
            </Link>
            <Link
              to="/student/profile"
              className="inline-flex h-11 items-center justify-center rounded-button border border-line-strong bg-surface px-4 text-small font-semibold text-ink transition-colors hover:border-brand-400 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus desktop:h-10"
            >
              Kiểm tra hồ sơ sinh viên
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
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-pill bg-brand-50 text-brand-text">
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
              className="inline-flex h-11 items-center justify-center gap-2 rounded-button bg-brand-600 px-5 text-small font-semibold text-white transition-colors hover:bg-brand-solid-hover active:bg-brand-solid-active focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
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

          {/* ── C. Thanh phân trang (luôn hiển thị khi có kết quả, đồng bộ /student/jobs) ── */}
          {meta && (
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

              <nav
                aria-label="Phân trang việc làm đã lưu"
                className="flex flex-wrap items-center justify-center gap-1.5"
              >
                <button
                  type="button"
                  disabled={currentPage <= 1 || savedJobsQuery.isFetching}
                  onClick={() => goToPage(currentPage - 1)}
                  aria-label="Trang trước"
                  className="inline-flex h-11 min-w-11 items-center justify-center gap-1 rounded-input border border-line-strong bg-surface px-2.5 text-caption font-semibold text-ink transition-colors hover:border-brand-400 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-45 desktop:h-9 desktop:min-w-9"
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
                      disabled={savedJobsQuery.isFetching}
                      onClick={() => goToPage(entry)}
                      className={cn(
                        "inline-flex h-11 min-w-11 items-center justify-center rounded-input border px-2.5 text-caption font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-60 desktop:h-9 desktop:min-w-9",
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
                    savedJobsQuery.isFetching
                  }
                  onClick={() => goToPage(currentPage + 1)}
                  aria-label="Trang tiếp theo"
                  className="inline-flex h-11 min-w-11 items-center justify-center gap-1 rounded-input border border-line-strong bg-surface px-2.5 text-caption font-semibold text-ink transition-colors hover:border-brand-400 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-45 desktop:h-9 desktop:min-w-9"
                >
                  <span className="hidden md:inline">Sau</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </nav>
            </div>
          )}
        </>
      )}

      {/* ── D. Toast phản hồi (tái sử dụng components/ui/Toast.tsx, tạm dừng khi hover/focus & hỗ trợ Hoàn tác) ── */}
      {toast && (
        <Toast
          key={toast.id}
          kind={toast.kind}
          message={toast.message}
          onDismiss={dismissToast}
          actionLabel={toast.undoJobId ? "Hoàn tác" : undefined}
          actionIcon={
            toast.undoJobId ? (
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            ) : undefined
          }
          actionLoading={
            Boolean(toast.undoJobId) && undoingJobId === toast.undoJobId
          }
          actionDisabled={
            Boolean(toast.undoJobId) &&
            undoingJobId !== null &&
            undoingJobId !== toast.undoJobId
          }
          onAction={
            toast.undoJobId
              ? () => void handleUndoRemove(toast.undoJobId as string)
              : undefined
          }
          onMouseEnter={pauseToastTimer}
          onMouseLeave={resumeToastTimer}
          onFocusCapture={pauseToastTimer}
          onBlurCapture={(event) => {
            // Chỉ tiếp tục đếm giờ khi focus thực sự rời khỏi toàn bộ Toast
            if (
              !event.currentTarget.contains(event.relatedTarget as Node | null)
            ) {
              resumeToastTimer();
            }
          }}
        />
      )}
    </div>
  );
}
