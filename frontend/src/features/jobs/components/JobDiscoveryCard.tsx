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
  ShieldCheck,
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

const MAX_VISIBLE_SKILLS = 3;

/**
 * JobDiscoveryCard — Thẻ việc làm công khai (Module 07).
 * - Click toàn thẻ thông qua stretched link trên tiêu đề.
 * - Khóa nhịp chiều cao vùng header để dải lương thẳng hàng giữa các thẻ cùng hàng.
 * - Phân cấp màu sắc hạn nộp: critical (đỏ), soon (vàng cam), normal, open.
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
  const companyMetaLine = [job.company.industry, job.company.companySize]
    .filter(Boolean)
    .join(" • ");

  return (
    <article
      className={cn(
        "group relative flex h-full cursor-pointer flex-col rounded-card border border-line-strong bg-surface p-4 shadow-sm md:p-5",
        "transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-500 hover:bg-brand-50/40 hover:shadow-lg motion-reduce:transform-none motion-reduce:transition-none",
        "focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100",
      )}
    >
      {/* Hàng đầu: Logo + Tiêu đề (stretched link) + Công ty + Nhãn đã lưu */}
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-input border border-line bg-subtle md:h-12 md:w-12">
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
            <h3 className="min-h-[2.75rem] min-w-0 text-h4 font-semibold leading-snug text-ink transition-colors group-hover:text-brand-700">
              <Link
                to={`/student/jobs/${job.id}`}
                state={{ from: fromUrl }}
                className="line-clamp-2 after:absolute after:inset-0 focus-visible:outline-none"
              >
                {job.title}
              </Link>
            </h3>

            {showBookmarkIndicator && job.isBookmarked && (
              <span
                title="Bạn đã lưu tin tuyển dụng này"
                className="relative z-10 inline-flex shrink-0 items-center gap-1 rounded-pill border border-brand-200 bg-brand-50 px-2 py-0.5 text-caption font-semibold text-brand-700"
              >
                <Bookmark
                  className="h-3 w-3 shrink-0 fill-brand-600 text-brand-600"
                  aria-hidden="true"
                />
                <span>Đã lưu</span>
              </span>
            )}
          </div>

          <p className="mt-0.5 truncate text-small font-medium text-ink-2">
            {job.company.name}
          </p>
          <div className="mt-0.5 flex min-h-[1rem] items-center gap-1.5 text-caption">
            <span className="min-w-0 flex-1 truncate text-ink-3">
              {companyMetaLine || "Doanh nghiệp đối tác"}
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-pill border border-sage-200 bg-sage-50 px-1.5 py-0.5 font-semibold text-sage-800">
              <ShieldCheck
                className="h-3 w-3 shrink-0"
                aria-hidden="true"
              />
              <span>Đã xác thực</span>
            </span>
          </div>
        </div>
      </div>

      {/* Dải lương nổi bật & Hạn nộp phân cấp khẩn cấp */}
      <div
        className={cn(
          "mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-input border px-3 py-2",
          isNegotiableSalary
            ? "border-line bg-canvas"
            : "border-brand-200/80 bg-brand-50/70",
        )}
      >
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <Wallet
            className={cn(
              "h-4 w-4 shrink-0",
              isNegotiableSalary ? "text-ink-3" : "text-brand-600",
            )}
            aria-hidden="true"
          />
          <span
            className={cn(
              "truncate tabular-nums",
              isNegotiableSalary
                ? "text-small font-medium text-ink-2"
                : "text-body font-bold text-brand-700",
            )}
          >
            {salaryText}
          </span>
        </span>

        {deadlineMeta.urgency === "critical" ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-pill border border-danger-border bg-danger-bg px-2 py-0.5 text-caption font-bold text-danger-ink">
            <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{deadlineMeta.label}</span>
          </span>
        ) : deadlineMeta.urgency === "soon" ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-pill border border-warning-border bg-warning-bg px-2 py-0.5 text-caption font-semibold tabular-nums text-warning-ink">
            <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{deadlineMeta.label}</span>
          </span>
        ) : (
          <span
            className={cn(
              "inline-flex shrink-0 items-center gap-1 text-caption font-medium tabular-nums",
              deadlineMeta.urgency === "open" ? "text-ink-3" : "text-ink-2",
            )}
          >
            <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{deadlineMeta.label}</span>
          </span>
        )}
      </div>

      {/* Loại hình và hình thức cùng hàng; địa điểm có hàng riêng để dễ quét */}
      <div className="mt-3 min-w-0 space-y-1.5 text-caption text-ink-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1 font-semibold text-ink">
            <Briefcase
              className="h-3.5 w-3.5 shrink-0 text-brand-600"
              aria-hidden="true"
            />
            <span>{EMPLOYMENT_TYPE_LABELS[job.employmentType]}</span>
          </span>

          {job.workMode && (
            <span className="inline-flex items-center gap-1">
              {job.workMode === "ONSITE" ? (
                <Building2
                  className="h-3.5 w-3.5 shrink-0 text-ink-3"
                  aria-hidden="true"
                />
              ) : (
                <Laptop
                  className="h-3.5 w-3.5 shrink-0 text-ink-3"
                  aria-hidden="true"
                />
              )}
              <span>{WORK_MODE_LABELS[job.workMode]}</span>
            </span>
          )}
        </div>

        <div className="flex min-w-0 items-center gap-1">
          <MapPin
            className="h-3.5 w-3.5 shrink-0 text-ink-3"
            aria-hidden="true"
          />
          <span
            className="truncate"
            title={job.location ?? "Chưa cập nhật địa điểm"}
          >
            {job.location ?? "Chưa cập nhật địa điểm"}
          </span>
        </div>
      </div>

      {/* Hiển thị tối đa 3 kỹ năng; gom phần còn lại để giữ thẻ gọn */}
      {job.skills.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {visibleSkills.map((skill) => (
            <span
              key={skill.id}
              title={skill.skillName}
              className="max-w-[9rem] truncate whitespace-nowrap rounded-pill border border-line bg-subtle px-2.5 py-0.5 text-caption font-medium text-ink-2"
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
      <div className="mt-auto flex items-center justify-between gap-3 pt-3.5">
        <div className="flex w-full items-center justify-between border-t border-line pt-3 text-caption text-ink-3">
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{postedLabel}</span>
          </span>

          <span className="inline-flex items-center gap-1 font-semibold text-brand-700 transition-colors group-hover:text-brand-800 group-hover:underline group-focus-within:underline">
            <span>Xem chi tiết</span>
            <ArrowUpRight
              className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-1 group-hover:-translate-y-0.5"
              aria-hidden="true"
            />
          </span>
        </div>
      </div>
    </article>
  );
}
