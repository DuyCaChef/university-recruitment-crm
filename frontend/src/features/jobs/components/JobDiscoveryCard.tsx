import { useState, type ReactElement } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Bookmark,
  Briefcase,
  Building2,
  CalendarClock,
  Clock,
  Laptop,
  MapPin,
  Wallet,
} from "lucide-react";
import { cn } from "@/shared/lib/cn";
import {
  EMPLOYMENT_TYPE_LABELS,
  formatJobSalaryRange,
  WORK_MODE_LABELS,
} from "../constants/jobDisplay";
import {
  formatPostedRelativeVi,
  getPublicDeadlineMeta,
} from "../constants/jobDiscoveryDisplay";
import type { PublicJobListItem } from "../types";

export interface JobDiscoveryCardProps {
  job: PublicJobListItem;
  fromUrl: string;
  todayVn: string;
  showBookmarkIndicator?: boolean;
}

const MAX_VISIBLE_SKILLS = 4;

/**
 * JobDiscoveryCard — Thẻ việc làm công khai (Module 07).
 * Chỉ hiển thị các trường trong allowlist công khai; không dùng monogram viết tắt tự động.
 */
export function JobDiscoveryCard({
  job,
  fromUrl,
  todayVn,
  showBookmarkIndicator = true,
}: JobDiscoveryCardProps): ReactElement {
  const [logoFailed, setLogoFailed] = useState(false);

  const salaryText = formatJobSalaryRange(job.salaryMin, job.salaryMax);
  const isNegotiableSalary =
    job.salaryMin === null && job.salaryMax === null;
  const deadlineMeta = getPublicDeadlineMeta(job.deadline, todayVn);
  const postedLabel = formatPostedRelativeVi(job.createdAt);

  const visibleSkills = job.skills.slice(0, MAX_VISIBLE_SKILLS);
  const hiddenSkillCount = Math.max(0, job.skills.length - MAX_VISIBLE_SKILLS);
  const showLogo = Boolean(job.company.logoUrl) && !logoFailed;

  return (
    <article
      className={cn(
        "group relative flex h-full flex-col rounded-card border border-line bg-surface p-5 shadow-sm",
        "transition-all duration-150 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md",
      )}
    >
      {/* Hàng đầu: Logo + Tiêu đề + Công ty + Nhãn đã lưu */}
      <div className="flex items-start gap-3.5">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-input border border-line bg-subtle">
          {showLogo ? (
            <img
              src={job.company.logoUrl as string}
              alt={`Logo ${job.company.name}`}
              loading="lazy"
              onError={() => setLogoFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <Building2 className="h-5 w-5 text-brand-600" aria-hidden="true" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="min-w-0 text-h4 font-semibold leading-snug text-ink transition-colors group-hover:text-brand-700">
              <Link
                to={`/student/jobs/${job.id}`}
                state={{ from: fromUrl }}
                className="line-clamp-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                {job.title}
              </Link>
            </h3>

            {showBookmarkIndicator && job.isBookmarked && (
              <span
                title="Bạn đã lưu tin tuyển dụng này"
                className="inline-flex shrink-0 items-center gap-1 rounded-pill border border-brand-200 bg-brand-50 px-2 py-0.5 text-caption font-semibold text-brand-700"
              >
                <Bookmark
                  className="h-3 w-3 shrink-0 fill-brand-600 text-brand-600"
                  aria-hidden="true"
                />
                <span>Đã lưu</span>
              </span>
            )}
          </div>

          <p className="mt-1 truncate text-small font-medium text-ink-2">
            {job.company.name}
          </p>
          {(job.company.industry || job.company.companySize) && (
            <p className="mt-0.5 truncate text-caption text-ink-3">
              {[job.company.industry, job.company.companySize]
                .filter(Boolean)
                .join(" • ")}
            </p>
          )}
        </div>
      </div>

      {/* Mức lương nổi bật */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-input border border-line bg-canvas px-3 py-2">
        <span className="inline-flex min-w-0 items-center gap-1.5 text-small">
          <Wallet
            className="h-4 w-4 shrink-0 text-brand-600"
            aria-hidden="true"
          />
          <span
            className={cn(
              "truncate tabular-nums",
              isNegotiableSalary
                ? "font-medium text-ink-2"
                : "font-bold text-brand-700",
            )}
          >
            {salaryText}
          </span>
        </span>

        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1 text-caption font-semibold tabular-nums",
            deadlineMeta.isUrgent
              ? "text-warning-ink"
              : deadlineMeta.isOpenEnded
                ? "text-ink-3"
                : "text-ink-2",
          )}
        >
          <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{deadlineMeta.label}</span>
        </span>
      </div>

      {/* Thuộc tính nhanh: Loại hình, Hình thức, Địa điểm */}
      <div className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-caption text-ink-2">
        <span className="inline-flex items-center gap-1 font-semibold text-ink">
          <Briefcase
            className="h-3.5 w-3.5 shrink-0 text-brand-600"
            aria-hidden="true"
          />
          <span>{EMPLOYMENT_TYPE_LABELS[job.employmentType]}</span>
        </span>

        {job.workMode && (
          <span className="inline-flex items-center gap-1">
            <Laptop
              className="h-3.5 w-3.5 shrink-0 text-ink-3"
              aria-hidden="true"
            />
            <span>{WORK_MODE_LABELS[job.workMode]}</span>
          </span>
        )}

        <span className="inline-flex min-w-0 items-center gap-1">
          <MapPin
            className="h-3.5 w-3.5 shrink-0 text-ink-3"
            aria-hidden="true"
          />
          <span className="truncate">
            {job.location ?? "Chưa cập nhật địa điểm"}
          </span>
        </span>
      </div>

      {/* Nhóm chip kỹ năng (flex-wrap, không cắt nhãn) */}
      {job.skills.length > 0 && (
        <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
          {visibleSkills.map((skill) => (
            <span
              key={skill.id}
              className="rounded-pill border border-line bg-subtle px-2.5 py-0.5 text-caption font-medium text-ink-2"
            >
              {skill.skillName}
            </span>
          ))}
          {hiddenSkillCount > 0 && (
            <span className="rounded-pill border border-brand-200 bg-brand-50 px-2 py-0.5 text-caption font-semibold text-brand-700">
              +{hiddenSkillCount}
            </span>
          )}
        </div>
      )}

      {/* Chân thẻ */}
      <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-3.5 text-caption text-ink-3">
        <span className="inline-flex items-center gap-1 tabular-nums">
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{postedLabel}</span>
        </span>

        <Link
          to={`/student/jobs/${job.id}`}
          state={{ from: fromUrl }}
          className="inline-flex items-center gap-1 rounded-button px-2 py-1 text-caption font-semibold text-brand-700 transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <span>Xem chi tiết</span>
          <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
