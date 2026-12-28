import { useEffect, useState, type ReactElement } from "react";
import { isAxiosError } from "axios";
import {
  ArrowLeft,
  ArrowUpRight,
  Banknote,
  BadgeCheck,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  ExternalLink,
  Globe2,
  Laptop,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Link, Navigate, useLocation, useParams } from "react-router-dom";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import {
  getCompanyInitials,
  getSafeExternalUrl,
} from "@/features/companies/utils/verificationDisplay";
import { usePermission } from "@/shared/hooks/usePermission";
import { extractApiErrorMessage } from "@/shared/lib/apiError";
import { cn } from "@/shared/lib/cn";
import {
  EMPLOYMENT_TYPE_LABELS,
  formatDateOnlyVi,
  formatJobSalaryRange,
  getSkillLevelBadgeClass,
  WORK_MODE_LABELS,
} from "../constants/jobDisplay";
import { FormattedJobDescription } from "../components/JobDossierContent";
import {
  formatPostedRelativeVi,
  getPublicDeadlineMeta,
} from "../constants/jobDiscoveryDisplay";
import { usePublicJobDetail } from "../hooks/usePublicJobs";

interface JobDetailLocationState {
  from?: string;
}

function JobDetailSkeleton(): ReactElement {
  return (
    <div
      role="status"
      aria-label="Đang tải chi tiết việc làm"
      className="mx-auto max-w-7xl space-y-6"
    >
      <div className="h-10 w-44 animate-pulse rounded-button bg-subtle" />
      <div className="h-64 animate-pulse rounded-panel border border-line bg-surface" />
      <div className="grid gap-6 desktop:grid-cols-[minmax(0,1fr)_340px]">
        <div className="h-[420px] animate-pulse rounded-panel border border-line bg-surface" />
        <div className="h-[300px] animate-pulse rounded-panel border border-line bg-surface" />
      </div>
    </div>
  );
}

export default function StudentJobDetailPage(): ReactElement {
  const { jobId } = useParams<{ jobId: string }>();
  const location = useLocation();
  const canSearch = usePermission("JOB_SEARCH");
  const jobQuery = usePublicJobDetail(jobId, { enabled: canSearch });
  const [failedLogoUrl, setFailedLogoUrl] = useState<string | null>(null);

  const routeState = location.state as JobDetailLocationState | null;
  const backTo =
    routeState?.from && routeState.from.split("?")[0] === "/student/jobs"
      ? routeState.from
      : "/student/jobs";

  useEffect(() => {
    const title = jobQuery.data?.title;
    if (!title) return;

    const previousTitle = document.title;
    document.title = `Chi tiết việc làm • ${title}`;
    return () => {
      document.title = previousTitle;
    };
  }, [jobQuery.data?.title]);

  if (!canSearch) {
    return <Navigate to="/forbidden" replace state={{ from: location }} />;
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

    const isNotFound = status === 404;
    return (
      <main className="mx-auto max-w-3xl space-y-4">
        <Link
          to={backTo}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-button border border-line-strong bg-surface px-3.5 text-small font-semibold text-ink transition-colors hover:border-brand-500 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Quay lại danh sách việc làm</span>
        </Link>

        {isNotFound ? (
          <section className="rounded-panel border border-line bg-surface px-6 py-12 text-center shadow-sm">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-card border border-warning-border bg-warning-bg text-warning-ink">
              <BriefcaseBusiness className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="mt-4 text-h3 text-ink">
              Tin tuyển dụng không còn khả dụng
            </h1>
            <p className="mx-auto mt-2 max-w-md text-small text-ink-2">
              Tin có thể đã đóng hoặc không còn trong danh sách tuyển dụng.
              Hãy quay lại để khám phá những cơ hội khác.
            </p>
          </section>
        ) : (
          <div className="space-y-3">
            <Alert variant="danger" title="Không thể tải chi tiết việc làm">
              {extractApiErrorMessage(
                jobQuery.error,
                "Đã xảy ra lỗi khi tải tin tuyển dụng. Vui lòng thử lại.",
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
        )}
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
      label: "Địa điểm",
      value: job.location || "Chưa cập nhật",
      icon: MapPin,
    },
    {
      label: "Loại hình",
      value: EMPLOYMENT_TYPE_LABELS[job.employmentType],
      icon: BriefcaseBusiness,
    },
    {
      label: "Hình thức",
      value: job.workMode ? WORK_MODE_LABELS[job.workMode] : "Chưa chỉ định",
      icon: Laptop,
    },
    {
      label: "Hạn nộp hồ sơ",
      value: deadlineMeta.label,
      icon: CalendarDays,
    },
  ];

  return (
    <main className="mx-auto max-w-7xl space-y-5 md:space-y-6">
      <Link
        to={backTo}
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-button px-2 text-small font-semibold text-brand-700 transition-colors hover:text-brand-900 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
      >
        <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Quay lại danh sách việc làm</span>
      </Link>

      <header className="agu-signature-hero relative isolate overflow-hidden rounded-panel border border-brand-700/20 p-5 text-white shadow-lg md:p-7">
        <div className="relative flex flex-col gap-6 desktop:flex-row desktop:items-start desktop:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex items-start gap-3.5">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-card border border-white/20 bg-white p-1 shadow-sm md:h-16 md:w-16">
                {showLogo ? (
                  <img
                    src={job.company.logoUrl ?? ""}
                    alt={`Logo ${companyName}`}
                    onError={() => setFailedLogoUrl(job.company.logoUrl)}
                    className="h-full w-full rounded-[10px] object-cover"
                  />
                ) : (
                  <span className="text-h4 font-bold text-brand-700">
                    {getCompanyInitials(companyName)}
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-body font-semibold text-white">
                    {companyName}
                  </p>
                  <span className="inline-flex items-center gap-1 rounded-pill border border-sage-200 bg-sage-50 px-2 py-1 text-caption font-semibold text-sage-800">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Đối tác đã xác thực</span>
                  </span>
                </div>
                {(job.company.industry || job.company.companySize) && (
                  <p className="mt-1 text-small text-white/75">
                    {[job.company.industry, job.company.companySize]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
              </div>
            </div>

            <h1 className="mt-5 max-w-4xl text-h2 font-bold leading-tight text-white md:text-h1">
              {job.title}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-small text-white/75">
              <span className="inline-flex items-center gap-1.5 rounded-pill border border-white/20 bg-white/10 px-2.5 py-1 font-semibold text-white">
                <BadgeCheck className="h-4 w-4 text-sand" aria-hidden="true" />
                <span>Đang tuyển</span>
              </span>
              <span>{formatPostedRelativeVi(job.createdAt)}</span>
            </div>
          </div>

          <div className="shrink-0 rounded-card border border-sand/40 bg-white/5 px-4 py-3 desktop:min-w-[230px] desktop:text-right">
            <p className="text-caption font-semibold uppercase tracking-wide text-white/70">
              Mức lương
            </p>
            <p className="mt-1 text-h3 font-bold leading-snug text-sand">
              {formatJobSalaryRange(job.salaryMin, job.salaryMax)}
            </p>
            <p className="mt-1 text-caption text-white/65">
              Theo thông tin từ doanh nghiệp
            </p>
          </div>
        </div>
      </header>

      <section
        aria-label="Thông tin nhanh về việc làm"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 desktop:grid-cols-4"
      >
        {quickFacts.map((fact) => {
          const Icon = fact.icon;
          const isDeadline = fact.label === "Hạn nộp hồ sơ";
          return (
            <div
              key={fact.label}
              className={cn(
                "flex min-w-0 items-start gap-3 rounded-card border bg-surface p-4 shadow-sm",
                isDeadline ? deadlineTone : "border-line",
              )}
            >
              <span
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-input",
                  isDeadline ? "bg-white/60" : "bg-brand-50 text-brand-700",
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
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
            <div className="mb-4 flex items-start gap-2.5 border-b border-line pb-4">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-input bg-brand-50 text-brand-700">
                <BriefcaseBusiness className="h-4 w-4" aria-hidden="true" />
              </span>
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
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-input bg-mist-100 text-mist-ink">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                </span>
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
                    <span
                      className={cn(
                        "shrink-0 whitespace-nowrap rounded-pill border px-2.5 py-0.5 text-caption font-semibold",
                        getSkillLevelBadgeClass(skill.requiredLevel),
                      )}
                    >
                      {skill.requiredLevel || "Yêu cầu"}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-card border border-dashed border-line-strong bg-canvas px-4 py-5 text-center text-small text-ink-2">
                Doanh nghiệp chưa liệt kê kỹ năng cụ thể cho vị trí này.
              </p>
            )}
          </section>
        </div>

        <aside className="space-y-5 desktop:sticky desktop:top-24">
          <section className="overflow-hidden rounded-panel border border-line bg-surface shadow-sm">
            <div className="border-b border-line bg-canvas px-5 py-4">
              <h2 className="text-body font-bold text-ink">Về doanh nghiệp</h2>
            </div>
            <div className="space-y-4 p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-input border border-line bg-surface">
                  {showLogo ? (
                    <img
                      src={job.company.logoUrl ?? ""}
                      alt=""
                      aria-hidden="true"
                      onError={() => setFailedLogoUrl(job.company.logoUrl)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Building2
                      className="h-5 w-5 text-brand-600"
                      aria-hidden="true"
                    />
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="truncate text-small font-bold text-ink">
                    {companyName}
                  </h3>
                  {job.company.industry && (
                    <p className="mt-0.5 truncate text-caption text-ink-2">
                      {job.company.industry}
                    </p>
                  )}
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
                    className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-button border border-line-strong bg-surface px-3 text-small font-semibold text-ink transition-colors hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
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
                  className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-button bg-brand-600 px-3 text-small font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
                >
                  <span>Xem việc làm khác từ doanh nghiệp</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </section>

          <section className="rounded-panel border border-brand-200 bg-brand-50 p-4">
            <div className="flex items-start gap-2.5">
              <Banknote
                className="mt-0.5 h-4 w-4 shrink-0 text-brand-700"
                aria-hidden="true"
              />
              <p className="text-small leading-relaxed text-brand-900">
                Thông tin về mức lương, yêu cầu và thời hạn được cung cấp bởi
                doanh nghiệp tuyển dụng.
              </p>
            </div>
          </section>
        </aside>
      </div>

      <footer className="border-t border-line pt-4 text-caption text-ink-3">
        <span>Đăng tuyển {formatDateOnlyVi(job.createdAt)}</span>
      </footer>
    </main>
  );
}
