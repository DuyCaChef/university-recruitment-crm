import { useState, type ReactElement } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  BookmarkX,
  BriefcaseBusiness,
  Building2,
  CalendarClock,
  Clock,
  Laptop,
  Loader2,
  MapPin,
  Wallet,
} from "lucide-react";
import { cn } from "@/shared/lib/cn";
import {
  EMPLOYMENT_TYPE_LABELS,
  formatJobSalaryRange,
  WORK_MODE_LABELS,
} from "../constants/jobDisplay";
import { formatSalaryShortVi } from "../constants/jobDiscoveryDisplay";
import {
  AVAILABILITY_META,
  formatSavedAtVn,
  formatSavedJobSalary,
  getCompanyInitials,
  getSavedJobDeadlineMeta,
} from "../constants/savedJobsDisplay";
import type { SavedJobItem } from "../types";

export interface SavedJobCardProps {
  item: SavedJobItem;
  fromUrl: string;
  todayVn: string;
  isRemoving: boolean;
  onRemove: (item: SavedJobItem) => void;
}

const MAX_VISIBLE_SKILLS = 4;

/**
 * SavedJobCard — Thẻ việc làm đã lưu (bố cục 1 cột thoáng trên Desktop, xếp dọc trên Mobile).
 * Phân cấp thị giác rõ giữa tin đang mở tuyển (AVAILABLE) và tin không còn khả dụng.
 */
export function SavedJobCard({
  item,
  fromUrl,
  todayVn,
  isRemoving,
  onRemove,
}: SavedJobCardProps): ReactElement {
  const [failedLogoUrl, setFailedLogoUrl] = useState<string | null>(null);

  const { job, isAvailable, availabilityStatus, savedAt } = item;
  const statusMeta = AVAILABILITY_META[availabilityStatus];
  const companyName = job.company.name.trim() || "Doanh nghiệp đối tác AGU";
  const showLogo =
    Boolean(job.company.logoUrl) && job.company.logoUrl !== failedLogoUrl;
  const initials = getCompanyInitials(companyName);

  const salaryShort = formatSavedJobSalary(
    job.salaryMin,
    job.salaryMax,
    formatSalaryShortVi,
  );
  const salaryFull = formatSavedJobSalary(
    job.salaryMin,
    job.salaryMax,
    formatJobSalaryRange,
  ).label;

  const deadlineMeta = getSavedJobDeadlineMeta(
    job.deadline,
    isAvailable,
    todayVn,
  );
  const savedAtLabel = formatSavedAtVn(savedAt);
  const canLinkCompany = availabilityStatus !== "UNAVAILABLE";

  const visibleSkills = job.skills.slice(0, MAX_VISIBLE_SKILLS);
  const hiddenSkillCount = Math.max(0, job.skills.length - MAX_VISIBLE_SKILLS);
  const WorkModeIcon = job.workMode === "ONSITE" ? Building2 : Laptop;

  return (
    <article
      className={cn(
        "rounded-card border p-5 shadow-sm transition-colors duration-150",
        isAvailable
          ? "border-line bg-surface hover:border-line-strong"
          : "border-line/80 bg-surface/70",
      )}
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-stretch md:justify-between md:gap-6">
        {/* Cột trái: Logo + Thông tin chính */}
        <div className="flex min-w-0 flex-1 items-start gap-4">
          <div
            className={cn(
              "flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-surface p-1.5",
              !isAvailable && "opacity-70 grayscale-[40%]",
            )}
          >
            {showLogo ? (
              <img
                src={job.company.logoUrl as string}
                alt={`Logo ${companyName}`}
                loading="lazy"
                onError={() => setFailedLogoUrl(job.company.logoUrl)}
                className="h-full w-full rounded-full object-contain"
              />
            ) : (
              <span
                aria-hidden="true"
                className="flex h-full w-full items-center justify-center rounded-full bg-brand-50 text-small font-bold tracking-tight text-brand-text"
              >
                {initials}
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            {/* Tiêu đề */}
            {isAvailable ? (
              <h2 className="text-body-lg font-bold leading-snug text-ink">
                <Link
                  to={`/student/jobs/${item.jobId}`}
                  state={{ from: fromUrl }}
                  className="line-clamp-2 transition-colors hover:text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                >
                  {job.title}
                </Link>
              </h2>
            ) : (
              <h2 className="line-clamp-2 text-body-lg font-semibold leading-snug text-ink-2">
                {job.title}
              </h2>
            )}

            {/* Tên công ty & lĩnh vực */}
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-small">
              {canLinkCompany ? (
                <Link
                  to={`/student/jobs?companyId=${encodeURIComponent(job.company.id)}`}
                  className={cn(
                    "font-medium transition-colors hover:text-brand-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                    isAvailable ? "text-ink" : "text-ink-2",
                  )}
                >
                  {companyName}
                </Link>
              ) : (
                <span className="font-medium text-ink-2">{companyName}</span>
              )}

              {job.company.industry && (
                <span className="text-ink-2">· {job.company.industry}</span>
              )}
            </div>

            {/* Dải metadata tóm tắt */}
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-small text-ink-2">
              <span
                title={salaryFull}
                className={cn(
                  "inline-flex items-center gap-1.5 tabular-nums",
                  isAvailable && !salaryShort.isNegotiable
                    ? "font-semibold text-brand-text"
                    : "text-ink-2",
                )}
              >
                <Wallet
                  className={cn(
                    "h-4 w-4 shrink-0",
                    isAvailable && !salaryShort.isNegotiable
                      ? "text-brand-text"
                      : "text-ink-2",
                  )}
                  aria-hidden="true"
                />
                <span>{salaryShort.label}</span>
              </span>

              {job.location && (
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <MapPin
                    className="h-4 w-4 shrink-0 text-ink-2"
                    aria-hidden="true"
                  />
                  <span className="truncate">{job.location}</span>
                </span>
              )}

              <span className="inline-flex items-center gap-1.5">
                <BriefcaseBusiness
                  className="h-4 w-4 shrink-0 text-ink-2"
                  aria-hidden="true"
                />
                <span>{EMPLOYMENT_TYPE_LABELS[job.employmentType]}</span>
              </span>

              {job.workMode && (
                <span className="inline-flex items-center gap-1.5">
                  <WorkModeIcon
                    className="h-4 w-4 shrink-0 text-ink-2"
                    aria-hidden="true"
                  />
                  <span>{WORK_MODE_LABELS[job.workMode]}</span>
                </span>
              )}

              <span
                className={cn(
                  "inline-flex items-center gap-1.5 tabular-nums",
                  deadlineMeta.isUrgent
                    ? "font-semibold text-warning-ink"
                    : "text-ink-2",
                )}
              >
                <CalendarClock
                  className={cn(
                    "h-4 w-4 shrink-0",
                    deadlineMeta.isUrgent ? "text-warning-ink" : "text-ink-2",
                  )}
                  aria-hidden="true"
                />
                <span>{deadlineMeta.label}</span>
              </span>
            </div>

            {/* Kỹ năng (tối đa 4 chip + badge +N) */}
            {job.skills.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {visibleSkills.map((skill) =>
                  isAvailable ? (
                    <Link
                      key={skill.id}
                      to={`/student/jobs?skills=${encodeURIComponent(skill.skillName)}`}
                      title={`Tìm việc với kỹ năng ${skill.skillName}`}
                      className="inline-flex min-h-8 items-center rounded-pill border border-line bg-subtle px-3 py-1 text-caption font-medium text-ink-2 transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus desktop:min-h-7 desktop:px-2.5 desktop:py-0.5"
                    >
                      {skill.skillName}
                    </Link>
                  ) : (
                    <span
                      key={skill.id}
                      className="inline-flex min-h-7 items-center rounded-pill border border-line/80 bg-subtle/80 px-2.5 py-0.5 text-caption font-medium text-ink-2"
                    >
                      {skill.skillName}
                    </span>
                  ),
                )}
                {hiddenSkillCount > 0 && (
                  <span className="inline-flex min-h-8 items-center rounded-pill border border-line bg-subtle px-2.5 py-0.5 text-caption font-semibold text-ink-2 desktop:min-h-7">
                    +{hiddenSkillCount}
                  </span>
                )}
              </div>
            )}

            {/* Mốc thời gian lưu */}
            <p
              title={`Đã lưu lúc ${savedAtLabel} (giờ Việt Nam UTC+7)`}
              className="mt-3 inline-flex items-center gap-1.5 text-caption tabular-nums text-ink-2"
            >
              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Đã lưu lúc {savedAtLabel}</span>
            </p>
          </div>
        </div>

        {/* Cột phải: Badge trạng thái & Hành động */}
        <div className="flex flex-col gap-3 border-t border-line pt-3 md:w-[228px] md:shrink-0 md:items-end md:justify-between md:border-t-0 md:pt-0">
          <div className="flex flex-wrap items-center justify-between gap-2 md:flex-col md:items-end md:gap-1.5">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-1 text-caption font-semibold",
                statusMeta.badgeClass,
              )}
            >
              {statusMeta.dotClass && (
                <span
                  aria-hidden="true"
                  className={cn("h-1.5 w-1.5 rounded-pill", statusMeta.dotClass)}
                />
              )}
              <span>{statusMeta.label}</span>
            </span>

            {!isAvailable && (
              <p className="text-caption text-ink-2 md:text-right">
                Tin không còn nhận hồ sơ
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 md:justify-end">
            {isAvailable && (
              <Link
                to={`/student/jobs/${item.jobId}`}
                state={{ from: fromUrl }}
                className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-button bg-brand-600 px-3.5 text-small font-semibold text-white shadow-sm transition-colors hover:bg-brand-solid-hover active:bg-brand-solid-active focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 desktop:h-9 desktop:flex-none desktop:px-3"
              >
                <span>Xem chi tiết</span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </Link>
            )}

            <button
              type="button"
              disabled={isRemoving}
              onClick={() => onRemove(item)}
              aria-label={`Bỏ lưu tin ${job.title}`}
              className={cn(
                "inline-flex h-11 items-center justify-center gap-1.5 rounded-button border px-3 text-small font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-60 desktop:h-9",
                isAvailable
                  ? "border-transparent bg-transparent text-ink-2 hover:border-danger-border hover:bg-danger-bg hover:text-danger-ink"
                  : "border-line-strong bg-surface text-ink hover:border-danger-border hover:bg-danger-bg hover:text-danger-ink",
              )}
            >
              {isRemoving ? (
                <Loader2
                  className="h-4 w-4 shrink-0 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <BookmarkX className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{isRemoving ? "Đang bỏ lưu..." : "Bỏ lưu"}</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
