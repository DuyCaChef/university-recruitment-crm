import {
  useEffect,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { isAxiosError } from "axios";
import {
  ArrowLeft,
  ArrowUpRight,
  Banknote,
  Bookmark,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Copy,
  ExternalLink,
  FileText,
  Globe2,
  Laptop,
  ListChecks,
  MapPin,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import {
  getCompanyInitials,
  getSafeExternalUrl,
} from "@/features/companies/utils/verificationDisplay";
import {
  getDefaultRouteByRole,
  getStoredUser,
} from "@/features/auth/utils/authSession";
import { studentProfileApi } from "@/features/students/api/studentProfileApi";
import { STUDENT_PROFILE_QUERY_KEYS } from "@/features/students/hooks/useStudentProfileQueries";
import { usePermission } from "@/shared/hooks/usePermission";
import { extractApiErrorMessage } from "@/shared/lib/apiError";
import { cn } from "@/shared/lib/cn";
import {
  EMPLOYMENT_TYPE_LABELS,
  formatJobSalaryRange,
  getSkillLevelBadgeClass,
  WORK_MODE_LABELS,
} from "../constants/jobDisplay";
import { getPublicDeadlineMeta, formatPostedRelativeVi } from "../constants/jobDiscoveryDisplay";
import { PUBLIC_JOB_QUERY_KEYS } from "../api/queryKeys";
import { FormattedJobDescription } from "../components/JobDossierContent";
import { usePublicJobBookmark, usePublicJobDetail } from "../hooks/usePublicJobs";

interface JobDetailLocationState {
  from?: string;
}

interface ActionFeedback {
  kind: "success" | "info" | "error";
  message: string;
}

const UUID_V4_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const SAND_BOOKMARK_BUTTON_CLASS_NAME =
  "border border-sand bg-sand text-[var(--c-signature-hero-from)] hover:border-sand-100 hover:bg-sand-100 hover:text-[var(--c-signature-hero-from)]";

const VIETNAM_DATE_TIME_FORMAT = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function isUuidV4(value: string | undefined): value is string {
  return Boolean(value && UUID_V4_PATTERN.test(value));
}

function formatDateTimeVn(value: string): string {
  const timestamp = Date.parse(value);
  if (Number.isNaN(timestamp)) return "Không xác định";
  return VIETNAM_DATE_TIME_FORMAT.format(new Date(timestamp));
}

function hasMeaningfulUpdate(createdAt: string, updatedAt: string): boolean {
  const createdTime = Date.parse(createdAt);
  const updatedTime = Date.parse(updatedAt);
  return (
    Number.isFinite(createdTime) &&
    Number.isFinite(updatedTime) &&
    updatedTime - createdTime > 60_000
  );
}

function JobDetailSkeleton(): ReactElement {
  return (
    <div
      role="status"
      aria-label="Đang tải chi tiết việc làm"
      className="mx-auto max-w-7xl space-y-6"
    >
      <div className="h-8 w-52 animate-pulse rounded-button bg-subtle" />
      <div className="space-y-5 border-b border-line pb-6">
        <div className="h-4 w-44 animate-pulse rounded-button bg-subtle" />
        <div className="h-10 w-3/4 animate-pulse rounded-button bg-subtle" />
        <div className="h-5 w-1/2 animate-pulse rounded-button bg-subtle" />
      </div>
      <div className="grid grid-cols-2 gap-3 desktop:grid-cols-5">
        {Array.from({ length: 5 }, (_, index) => (
          <div
            key={index}
            className="h-20 animate-pulse rounded-card border border-line bg-surface"
          />
        ))}
      </div>
      <div className="grid gap-6 desktop:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <div className="h-[360px] animate-pulse rounded-panel border border-line bg-surface" />
          <div className="h-[190px] animate-pulse rounded-panel border border-line bg-surface" />
        </div>
        <div className="h-[360px] animate-pulse rounded-panel border border-line bg-surface" />
      </div>
    </div>
  );
}

function StateLink({
  to,
  children,
  variant = "outline",
}: {
  to: string;
  children: ReactNode;
  variant?: "primary" | "outline";
}): ReactElement {
  return (
    <Link
      to={to}
      className={cn(
        "inline-flex min-h-11 items-center justify-center rounded-button px-4 text-small font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2",
        variant === "primary"
          ? "bg-brand-600 text-white hover:bg-brand-700"
          : "border border-line-strong bg-surface text-ink hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700",
      )}
    >
      {children}
    </Link>
  );
}

function AccessDeniedState({
  homeRoute,
  message,
}: {
  homeRoute: string;
  message: string;
}): ReactElement {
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
          Bạn chưa có quyền xem tin tuyển dụng này
        </h1>
        <p className="mx-auto mt-2 max-w-md text-small text-ink-2">
          {message}
        </p>
        <div className="mt-6">
          <StateLink to={homeRoute} variant="primary">
            Về trang chính
          </StateLink>
        </div>
      </section>
    </main>
  );
}

function InvalidJobIdState({ backTo }: { backTo: string }): ReactElement {
  return (
    <main className="mx-auto max-w-3xl">
      <section
        role="alert"
        className="rounded-panel border border-warning-border bg-surface px-6 py-12 text-center shadow-sm"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-card border border-warning-border bg-warning-bg text-warning-ink">
          <BriefcaseBusiness className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-h3 font-bold text-ink">
          Đường dẫn việc làm không hợp lệ
        </h1>
        <p className="mx-auto mt-2 max-w-md text-small text-ink-2">
          Mã tin tuyển dụng trong đường dẫn không đúng định dạng. Hãy quay lại
          danh sách để chọn một tin khác.
        </p>
        <div className="mt-6">
          <StateLink to={backTo} variant="primary">
            Quay lại tìm việc làm
          </StateLink>
        </div>
      </section>
    </main>
  );
}

function UnavailableJobState({
  isStudent,
}: {
  isStudent: boolean;
}): ReactElement {
  return (
    <main className="mx-auto max-w-3xl">
      <section
        role="status"
        className="rounded-panel border border-line bg-surface px-6 py-12 text-center shadow-sm"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-card border border-line bg-subtle text-ink-2">
          <BriefcaseBusiness className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-h3 font-bold text-ink">
          Tin tuyển dụng không còn khả dụng
        </h1>
        <p className="mx-auto mt-2 max-w-md text-small text-ink-2">
          Tin tuyển dụng không tồn tại, đã đóng, hết hạn hoặc không còn khả
          dụng. Hãy khám phá những cơ hội khác.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <StateLink to="/student/jobs" variant="primary">
            Tìm việc làm
          </StateLink>
          {isStudent && (
            <StateLink to="/student/saved-jobs">Việc làm đã lưu</StateLink>
          )}
        </div>
      </section>
    </main>
  );
}

export default function StudentJobDetailPage(): ReactElement {
  const { jobId } = useParams<{ jobId: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const storedUser = getStoredUser();
  const canSearch = usePermission("JOB_SEARCH");
  const hasBookmarkPermission = usePermission("JOB_BOOKMARK");
  const isStudent = storedUser?.roles?.includes("STUDENT") ?? false;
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
  const isValidId = isUuidV4(jobId);
  const jobQuery = usePublicJobDetail(jobId, {
    enabled: canSearch && isValidId,
  });
  const bookmarkMutation = usePublicJobBookmark(jobId);
  const [failedLogoUrl, setFailedLogoUrl] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] =
    useState<ActionFeedback | null>(null);

  const routeState = location.state as JobDetailLocationState | null;
  const backTo =
    routeState?.from && routeState.from.split("?")[0] === "/student/jobs"
      ? routeState.from
      : "/student/jobs";
  const homeRoute = getDefaultRouteByRole(storedUser?.roles);

  useEffect(() => {
    const title = jobQuery.data?.title;
    if (!title) return;

    const previousTitle = document.title;
    document.title = `Chi tiết việc làm • ${title}`;
    return () => {
      document.title = previousTitle;
    };
  }, [jobQuery.data?.title]);

  const syncBookmarkState = (isBookmarked: boolean): void => {
    if (!jobId) return;
    queryClient.setQueryData(
      PUBLIC_JOB_QUERY_KEYS.detail(jobId),
      (current: typeof jobQuery.data) =>
        current ? { ...current, isBookmarked } : current,
    );
  };

  const handleBookmarkToggle = (): void => {
    const shouldBookmark = !jobQuery.data?.isBookmarked;
    if (!jobId || !jobQuery.data) return;

    setActionFeedback(null);
    bookmarkMutation.mutate(shouldBookmark, {
      onSuccess: (result) => {
        setActionFeedback({
          kind: "success",
          message: result.isBookmarked
            ? "Đã lưu tin tuyển dụng."
            : "Đã bỏ lưu tin tuyển dụng.",
        });
      },
      onError: (error) => {
        const status = isAxiosError(error)
          ? error.response?.status
          : undefined;

        if (status === 409 && shouldBookmark) {
          syncBookmarkState(true);
          setActionFeedback({
            kind: "info",
            message: "Tin này đã được lưu trước đó.",
          });
          return;
        }

        if (status === 404 && !shouldBookmark) {
          syncBookmarkState(false);
          setActionFeedback({
            kind: "info",
            message: "Tin này đã được bỏ lưu trước đó.",
          });
          return;
        }

        if (status === 404 && shouldBookmark) {
          setActionFeedback({
            kind: "error",
            message: "Tin tuyển dụng không còn khả dụng.",
          });
          void jobQuery.refetch();
          return;
        }

        if (status === 401) {
          navigate("/login", { replace: true, state: { from: location } });
          return;
        }

        setActionFeedback({
          kind: "error",
          message: extractApiErrorMessage(
            error,
            status === 403
              ? "Tài khoản hiện chưa đủ điều kiện để lưu tin tuyển dụng."
              : "Chưa thể cập nhật danh sách việc làm đã lưu. Vui lòng thử lại.",
          ),
        });
      },
    });
  };

  const handleCopyLink = (): void => {
    const clipboard = navigator.clipboard;
    if (!clipboard?.writeText) {
      setActionFeedback({
        kind: "error",
        message:
          "Trình duyệt không hỗ trợ sao chép tự động. Bạn có thể sao chép đường dẫn trên thanh địa chỉ.",
      });
      return;
    }

    void clipboard.writeText(window.location.href).then(
      () => {
        setActionFeedback({
          kind: "success",
          message: "Đã sao chép liên kết tin tuyển dụng.",
        });
      },
      () => {
        setActionFeedback({
          kind: "error",
          message:
            "Không thể sao chép liên kết. Bạn có thể sao chép đường dẫn trên thanh địa chỉ.",
        });
      },
    );
  };

  if (!canSearch) {
    return (
      <AccessDeniedState
        homeRoute={homeRoute}
        message="Tài khoản hiện không có quyền tìm kiếm việc làm. Vui lòng quay về không gian làm việc của bạn."
      />
    );
  }

  if (!isValidId) {
    return <InvalidJobIdState backTo={backTo} />;
  }

  if (jobQuery.isPending) {
    return <JobDetailSkeleton />;
  }

  if (jobQuery.isError || !jobQuery.data) {
    const status = isAxiosError(jobQuery.error)
      ? jobQuery.error.response?.status
      : undefined;

    if (status === 401) {
      return <Navigate to="/login" replace state={{ from: location }} />;
    }

    if (status === 400) {
      return <InvalidJobIdState backTo={backTo} />;
    }

    if (status === 403) {
      return (
        <AccessDeniedState
          homeRoute={homeRoute}
          message={extractApiErrorMessage(
            jobQuery.error,
            "Tài khoản hiện không có quyền xem tin tuyển dụng này.",
          )}
        />
      );
    }

    if (status === 404) {
      return <UnavailableJobState isStudent={isStudent} />;
    }

    return (
      <main className="mx-auto max-w-3xl space-y-4">
        <Link
          to={backTo}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-button border border-line-strong bg-surface px-3.5 text-small font-semibold text-ink transition-colors hover:border-brand-500 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Quay lại danh sách việc làm</span>
        </Link>

        <div className="space-y-3">
          <Alert variant="danger" title="Không thể tải chi tiết việc làm">
            {extractApiErrorMessage(
              jobQuery.error,
              "Đã xảy ra lỗi kết nối hoặc lỗi máy chủ. Vui lòng thử lại.",
            )}
          </Alert>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void jobQuery.refetch()}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Thử tải lại</span>
          </Button>
        </div>
      </main>
    );
  }

  const job = jobQuery.data;
  const companyName = job.company.name.trim() || "Doanh nghiệp đối tác AGU";
  const showLogo =
    Boolean(job.company.logoUrl) && job.company.logoUrl !== failedLogoUrl;
  const safeWebsiteUrl = getSafeExternalUrl(job.company.website);
  const deadlineMeta = getPublicDeadlineMeta(job.deadline);
  const deadlineTone =
    deadlineMeta.urgency === "critical"
      ? "border-danger-border bg-danger-bg text-danger-ink"
      : deadlineMeta.urgency === "soon"
        ? "border-warning-border bg-warning-bg text-warning-ink"
        : "border-line bg-canvas text-ink-2";
  const quickFacts = [
    {
      label: "Mức lương",
      value: formatJobSalaryRange(job.salaryMin, job.salaryMax),
      icon: Banknote,
      highlighted: true,
    },
    {
      label: "Địa điểm",
      value: job.location || "Chưa cập nhật",
      icon: MapPin,
      highlighted: false,
    },
    {
      label: "Loại hình",
      value: EMPLOYMENT_TYPE_LABELS[job.employmentType],
      icon: BriefcaseBusiness,
      highlighted: false,
    },
    {
      label: "Hình thức",
      value: job.workMode ? WORK_MODE_LABELS[job.workMode] : "Chưa chỉ định",
      icon: Laptop,
      highlighted: false,
    },
    {
      label: "Hạn nộp hồ sơ",
      value: deadlineMeta.label,
      icon: CalendarDays,
      highlighted: false,
    },
  ];

  return (
    <main className="mx-auto max-w-7xl space-y-5 pb-16 md:space-y-6 desktop:pb-0">
      <nav aria-label="Đường dẫn trang">
        <ol className="hidden items-center gap-2 text-small desktop:flex">
          <li>
            <Link
              to={backTo}
              className="font-semibold text-brand-700 hover:underline"
            >
              Tìm việc làm
            </Link>
          </li>
          <li aria-hidden="true" className="text-ink-3">
            /
          </li>
          <li
            aria-current="page"
            className="max-w-[34rem] truncate text-ink-2"
          >
            {job.title}
          </li>
        </ol>
        <Link
          to={backTo}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-button px-2 text-small font-semibold text-brand-700 transition-colors hover:text-brand-900 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus desktop:hidden"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Quay lại danh sách việc làm</span>
        </Link>
      </nav>

      <header className="relative border-b border-line pb-5 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-pill border border-line-strong bg-subtle px-2.5 py-1 text-caption font-bold uppercase tracking-wider text-ink-2">
              <BriefcaseBusiness
                className="h-3.5 w-3.5 shrink-0 text-brand-600"
                aria-hidden="true"
              />
              Cơ hội việc làm
            </span>
            <span className="inline-flex items-center gap-1.5 text-small font-semibold text-success-ink">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Đang tuyển
            </span>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopyLink}
            className="bg-surface"
          >
            <Copy className="h-4 w-4" aria-hidden="true" />
            <span>Sao chép liên kết</span>
          </Button>
        </div>

        <div className="mt-5 flex items-start gap-4">
          <span
            aria-hidden="true"
            className="mt-1 h-14 w-1 shrink-0 rounded-pill bg-brand-600 md:h-16"
          />
          {showLogo && (
            <img
              src={job.company.logoUrl ?? ""}
              alt={`Logo ${companyName}`}
              onError={() => setFailedLogoUrl(job.company.logoUrl)}
              className="hidden h-16 w-16 shrink-0 rounded-full border border-line bg-surface object-cover shadow-sm md:block"
            />
          )}
          <div className="min-w-0 flex-1">
            <h1 className="text-display leading-tight text-ink">{job.title}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-small">
              <Building2
                className="h-4 w-4 shrink-0 text-brand-600"
                aria-hidden="true"
              />
              <Link
                to={`/student/jobs?companyId=${encodeURIComponent(job.company.id)}`}
                className="font-semibold text-ink hover:text-brand-700 hover:underline"
              >
                {companyName}
              </Link>
              {job.company.industry && (
                <span className="text-ink-2">· {job.company.industry}</span>
              )}
              {job.company.companySize && (
                <span className="text-ink-3">· {job.company.companySize}</span>
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-ink-2">
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Clock3
                  className="h-3.5 w-3.5 shrink-0 text-ink-3"
                  aria-hidden="true"
                />
                Đăng {formatDateTimeVn(job.createdAt)}
              </span>
              {hasMeaningfulUpdate(job.createdAt, job.updatedAt) && (
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <RefreshCw
                    className="h-3.5 w-3.5 shrink-0 text-ink-3"
                    aria-hidden="true"
                  />
                  Cập nhật {formatDateTimeVn(job.updatedAt)}
                </span>
              )}
              <span className="text-ink-3">
                {formatPostedRelativeVi(job.createdAt)}
              </span>
            </div>
          </div>
        </div>

        {isStudent && (
          <div className="mt-5 hidden items-start justify-end gap-3 desktop:flex">
            <div className="text-right">
              <Button type="button" disabled aria-describedby="apply-notice">
                Ứng tuyển ngay
              </Button>
              <p className="mt-1 text-caption text-ink-3">
                Tính năng ứng tuyển sẽ sớm được mở.
              </p>
            </div>
            {canBookmark && (
              <Button
                type="button"
                variant={job.isBookmarked ? "outline" : "secondary"}
                aria-pressed={job.isBookmarked}
                disabled={bookmarkMutation.isPending}
                isLoading={bookmarkMutation.isPending}
                onClick={handleBookmarkToggle}
                className={
                  job.isBookmarked
                    ? undefined
                    : SAND_BOOKMARK_BUTTON_CLASS_NAME
                }
              >
                <Bookmark
                  className={cn(
                    "h-4 w-4",
                    job.isBookmarked && "fill-current",
                  )}
                  aria-hidden="true"
                />
                <span>{job.isBookmarked ? "Đã lưu" : "Lưu tin"}</span>
              </Button>
            )}
          </div>
        )}
      </header>

      {actionFeedback && (
        <p
          role={actionFeedback.kind === "error" ? "alert" : "status"}
          aria-live="polite"
          className={cn(
            "hidden rounded-card border px-3 py-2 text-small desktop:block",
            actionFeedback.kind === "error"
              ? "border-danger-border bg-danger-bg text-danger-ink"
              : actionFeedback.kind === "success"
                ? "border-success-border bg-success-bg text-success-ink"
                : "border-info-border bg-info-bg text-info-ink",
          )}
        >
          {actionFeedback.message}
        </p>
      )}

      <section
        aria-label="Thông tin nhanh về việc làm"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 desktop:grid-cols-5"
      >
        {quickFacts.map((fact) => {
          const Icon = fact.icon;
          const isDeadline = fact.label === "Hạn nộp hồ sơ";
          return (
            <div
              key={fact.label}
              className={cn(
                "flex min-w-0 items-start gap-3 rounded-card border bg-surface p-4 shadow-sm",
                fact.highlighted
                  ? "border-brand-200 bg-brand-50/60 text-brand-800"
                  : isDeadline
                    ? deadlineTone
                    : "border-line text-ink",
              )}
            >
              <Icon
                className={cn(
                  "mt-0.5 h-5 w-5 shrink-0",
                  fact.highlighted
                    ? "text-brand-600"
                    : isDeadline
                      ? "text-current"
                      : "text-brand-600",
                )}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-caption font-medium opacity-80">
                  {fact.label}
                </p>
                <p className="mt-1 break-words text-small font-semibold">
                  {fact.value}
                </p>
              </div>
            </div>
          );
        })}
      </section>

      <div className="grid items-start gap-5 desktop:grid-cols-[minmax(0,1fr)_340px] desktop:gap-6">
        <div className="min-w-0 space-y-5">
          <section
            id="job-description"
            className="rounded-panel border border-line bg-surface p-5 shadow-sm md:p-6"
          >
            <div className="mb-4 flex items-center gap-2.5 border-b border-line pb-4">
              <FileText
                className="h-5 w-5 shrink-0 text-brand-600"
                aria-hidden="true"
              />
              <div>
                <h2 className="text-h3 font-bold text-ink">
                  Mô tả &amp; yêu cầu công việc
                </h2>
                <p className="mt-0.5 text-caption text-ink-2">
                  Nội dung chi tiết do doanh nghiệp cung cấp
                </p>
              </div>
            </div>
            <FormattedJobDescription
              description={job.description}
              headingLevel={3}
            />
          </section>

          <section className="rounded-panel border border-line bg-surface p-5 shadow-sm md:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
              <div className="flex items-center gap-2.5">
                <ListChecks
                  className="h-5 w-5 shrink-0 text-brand-600"
                  aria-hidden="true"
                />
                <div>
                  <h2 className="text-h3 font-bold text-ink">
                    Kỹ năng yêu cầu
                  </h2>
                  <p className="mt-0.5 text-caption text-ink-2">
                    Năng lực được doanh nghiệp đề cập cho vị trí này
                  </p>
                </div>
              </div>
              <span className="rounded-pill border border-line bg-canvas px-2.5 py-1 text-caption font-semibold tabular-nums text-ink-2">
                {job.skills.length} kỹ năng
              </span>
            </div>

            {job.skills.length > 0 ? (
              <ul className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {job.skills.map((skill) => (
                  <li
                    key={skill.id}
                    className="flex min-w-0 items-center justify-between gap-3 rounded-card border border-line bg-canvas/70 px-4 py-3"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 shrink-0 rounded-pill bg-mauve-ink"
                      />
                      <span className="truncate text-small font-semibold text-ink">
                        {skill.skillName}
                      </span>
                    </span>
                    {skill.requiredLevel && (
                      <span
                        className={cn(
                          "shrink-0 whitespace-nowrap rounded-pill border px-2.5 py-0.5 text-caption font-semibold",
                          getSkillLevelBadgeClass(skill.requiredLevel),
                        )}
                      >
                        {skill.requiredLevel}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-card border border-dashed border-line-strong bg-canvas px-4 py-5 text-center text-small text-ink-2">
                Không yêu cầu kỹ năng cụ thể cho vị trí này.
              </p>
            )}
          </section>
        </div>

        <aside className="space-y-5 desktop:sticky desktop:top-24">
          <section className="overflow-hidden rounded-panel border border-line bg-surface shadow-sm">
            <div className="border-b border-line bg-canvas px-5 py-4">
              <h2 className="text-body font-bold text-ink">
                Hồ sơ doanh nghiệp
              </h2>
            </div>
            <div className="space-y-4 p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-mist-100 text-small font-bold text-mist-ink">
                  {showLogo ? (
                    <img
                      src={job.company.logoUrl ?? ""}
                      alt=""
                      aria-hidden="true"
                      onError={() => setFailedLogoUrl(job.company.logoUrl)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    getCompanyInitials(companyName)
                  )}
                </div>
                <div className="min-w-0">
                  <Link
                    to={`/student/jobs?companyId=${encodeURIComponent(job.company.id)}`}
                    className="truncate text-small font-bold text-ink hover:text-brand-700 hover:underline"
                  >
                    {companyName}
                  </Link>
                  {job.company.industry && (
                    <p className="mt-0.5 truncate text-caption text-ink-2">
                      {job.company.industry}
                    </p>
                  )}
                  <p className="mt-1 inline-flex items-center gap-1 text-caption font-semibold text-success-ink">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Doanh nghiệp đã xác thực
                  </p>
                </div>
              </div>

              {job.company.description ? (
                <p className="whitespace-pre-line text-small leading-relaxed text-ink-2">
                  {job.company.description}
                </p>
              ) : (
                <p className="text-small text-ink-3">
                  Doanh nghiệp chưa cập nhật phần giới thiệu.
                </p>
              )}

              <dl className="space-y-2 border-t border-line pt-3">
                {job.company.companySize && (
                  <div className="flex items-start gap-2 text-small text-ink-2">
                    <Users
                      className="mt-0.5 h-4 w-4 shrink-0 text-ink-3"
                      aria-hidden="true"
                    />
                    <div>
                      <dt className="sr-only">Quy mô doanh nghiệp</dt>
                      <dd>{job.company.companySize}</dd>
                    </div>
                  </div>
                )}
                {job.company.address && (
                  <div className="flex items-start gap-2 text-small text-ink-2">
                    <MapPin
                      className="mt-0.5 h-4 w-4 shrink-0 text-ink-3"
                      aria-hidden="true"
                    />
                    <div>
                      <dt className="sr-only">Địa chỉ doanh nghiệp</dt>
                      <dd>{job.company.address}</dd>
                    </div>
                  </div>
                )}
              </dl>

              <div className="space-y-2 border-t border-line pt-4">
                {safeWebsiteUrl && (
                  <a
                    href={safeWebsiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-button border border-line-strong bg-surface px-3 text-small font-semibold text-ink transition-colors hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                  >
                    <Globe2 className="h-4 w-4" aria-hidden="true" />
                    <span>Truy cập website doanh nghiệp</span>
                    <ExternalLink
                      className="h-3.5 w-3.5"
                      aria-hidden="true"
                    />
                  </a>
                )}
                <Link
                  to={`/student/jobs?companyId=${encodeURIComponent(job.company.id)}`}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-button bg-brand-600 px-3 text-small font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
                >
                  <span>Xem việc làm khác từ doanh nghiệp</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </section>
        </aside>
      </div>

      {isStudent && (
        <div className="fixed inset-x-0 bottom-[84px] z-20 border-t border-line bg-surface/95 px-4 py-3 shadow-lg backdrop-blur-md md:bottom-3 desktop:hidden">
          <div className="mx-auto flex max-w-7xl items-center gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-caption text-ink-2">Mức lương</p>
              <p className="truncate text-small font-bold text-brand-700">
                {formatJobSalaryRange(job.salaryMin, job.salaryMax)}
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              disabled
              aria-describedby="apply-notice"
              title="Tính năng ứng tuyển sẽ sớm được mở"
              className="shrink-0"
            >
              Ứng tuyển
            </Button>
            {canBookmark && (
              <Button
                type="button"
                variant={job.isBookmarked ? "outline" : "secondary"}
                size="sm"
                aria-label={job.isBookmarked ? "Bỏ lưu tin" : "Lưu tin"}
                aria-pressed={job.isBookmarked}
                disabled={bookmarkMutation.isPending}
                isLoading={bookmarkMutation.isPending}
                onClick={handleBookmarkToggle}
                className={cn(
                  !job.isBookmarked && SAND_BOOKMARK_BUTTON_CLASS_NAME,
                  "shrink-0 px-3",
                )}
              >
                <Bookmark
                  className={cn(
                    "h-4 w-4",
                    job.isBookmarked && "fill-current",
                  )}
                  aria-hidden="true"
                />
                <span className="sr-only">
                  {job.isBookmarked ? "Đã lưu" : "Lưu tin"}
                </span>
              </Button>
            )}
          </div>
          <p className="mx-auto mt-1 max-w-7xl text-caption text-ink-3">
            Ứng tuyển sẽ sớm được mở.
          </p>
          {actionFeedback && (
            <p
              role={actionFeedback.kind === "error" ? "alert" : "status"}
              aria-live="polite"
              className={cn(
                "mx-auto mt-1 max-w-7xl text-caption",
                actionFeedback.kind === "error"
                  ? "text-danger-ink"
                  : actionFeedback.kind === "success"
                    ? "text-success-ink"
                    : "text-info-ink",
              )}
            >
              {actionFeedback.message}
            </p>
          )}
        </div>
      )}

      {isStudent && (
        <p id="apply-notice" className="sr-only">
          Tính năng ứng tuyển sẽ sớm được mở.
        </p>
      )}
    </main>
  );
}
