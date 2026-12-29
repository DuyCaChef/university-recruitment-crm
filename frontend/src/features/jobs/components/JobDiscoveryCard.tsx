import { useState, type ReactElement } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Bookmark,
  Building2,
  CalendarClock,
  Check,
  Clock,
  Laptop,
  Loader2,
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
  formatSalaryShortVi,
  getPublicDeadlineMeta,
  isRecentlyPostedJob,
  PUBLIC_JOB_TYPE_BAR_STYLE,
} from "../constants/jobDiscoveryDisplay";
import type { PublicJobListItem } from "../types";

export interface JobDiscoveryCardProps {
  job: PublicJobListItem;
  fromUrl: string;
  todayVn: string;
  showBookmarkAction?: boolean;
  isBookmarkPending?: boolean;
  onToggleBookmark?: (job: PublicJobListItem) => void;
}

const MAX_VISIBLE_SKILLS = 3;

function SavedBookmarkIcon(): ReactElement {
  return (
    <span
      aria-hidden="true"
      className="relative inline-flex h-5 w-5 shrink-0 items-center justify-center"
    >
      <Bookmark
        className="h-5 w-5 fill-[var(--c-sage-600)] text-[var(--c-sage-600)]"
        strokeWidth={1.75}
      />
      <Check
        className="absolute h-2.5 w-2.5 -translate-y-[1.5px] text-white"
        strokeWidth={3.25}
      />
    </span>
  );
}

/**
 * JobDiscoveryCard — Thẻ việc làm dạng lưới 2 cột tối giản (Phương án B — Editorial Clean Card).
 * - Loại bỏ hộp lồng hộp: tách riêng mức lương rút gọn làm điểm neo thị giác, bỏ pill viền "Đã xác thực" lặp lại.
 * - Sửa chuẩn typography `text-body-lg font-bold` và token `sage-ink` / `sage-100`.
 * - Hỗ trợ click toàn thẻ (stretched link) mở `/student/jobs/:jobId` + nút Bookmark độc lập ở góc trên phải.
 */
export function JobDiscoveryCard({
  job,
  fromUrl,
  todayVn,
  showBookmarkAction = false,
  isBookmarkPending = false,
  onToggleBookmark,
}: JobDiscoveryCardProps): ReactElement {
  const [logoFailed, setLogoFailed] = useState(false);

  const shortSalary = formatSalaryShortVi(job.salaryMin, job.salaryMax);
  const fullSalary = formatJobSalaryRange(job.salaryMin, job.salaryMax);
  const isNegotiableSalary =
    job.salaryMin === null && job.salaryMax === null;
  const deadlineMeta = getPublicDeadlineMeta(job.deadline, todayVn);
  const isNew = isRecentlyPostedJob(job.createdAt);
  const postedLabel = formatPostedRelativeVi(job.createdAt);

  const visibleSkills = job.skills.slice(0, MAX_VISIBLE_SKILLS);
  const hiddenSkillCount = Math.max(0, job.skills.length - MAX_VISIBLE_SKILLS);
  const showLogo = Boolean(job.company.logoUrl) && !logoFailed;

  return (
    <article
      className={cn(
        "group relative flex h-full cursor-pointer flex-col rounded-card border border-line bg-surface p-5 shadow-sm",
        "transition-all duration-150 motion-reduce:transform-none motion-reduce:transition-none",
        "hover:-translate-y-0.5 hover:border-brand-400 hover:shadow-md",
        "focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100",
      )}
    >
      {/* Tầng 1: Registry Stamp — Loại hình (vạch dọc mảnh, không hộp) + Mới + Tem hạn gấp + Bookmark */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={cn(
                "h-3.5 w-0.5 shrink-0 rounded-pill",
                PUBLIC_JOB_TYPE_BAR_STYLE[job.employmentType].bar,
              )}
            />
            <span
              className={cn(
                "text-[11px] font-bold uppercase tracking-[0.06em]",
                PUBLIC_JOB_TYPE_BAR_STYLE[job.employmentType].text,
              )}
            >
              {EMPLOYMENT_TYPE_LABELS[job.employmentType]}
            </span>
          </span>

          {isNew && (
            <>
              <span aria-hidden="true" className="text-line-strong">
                ·
              </span>
              <span className="text-caption font-semibold text-sage-ink">
                Mới
              </span>
            </>
          )}

          {deadlineMeta.urgency === "critical" ? (
            <span
              title={deadlineMeta.label}
              className="inline-flex shrink-0 items-center rounded-xs border border-danger-border bg-danger-bg px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider tabular-nums text-danger-ink"
            >
              {deadlineMeta.label.split("·")[0].trim()}
            </span>
          ) : (
            deadlineMeta.urgency === "soon" && (
              <span
                title={deadlineMeta.label}
                className="inline-flex shrink-0 items-center rounded-xs border border-warning-border bg-warning-bg px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider tabular-nums text-warning-ink"
              >
                {deadlineMeta.label.split("·")[0].trim()}
              </span>
            )
          )}
        </div>

        {showBookmarkAction && onToggleBookmark ? (
          <button
            type="button"
            disabled={isBookmarkPending}
            aria-pressed={job.isBookmarked}
            aria-label={
              job.isBookmarked
                ? `Bỏ lưu tin ${job.title}`
                : `Lưu tin ${job.title}`
            }
            title={job.isBookmarked ? "Bỏ lưu tin" : "Lưu tin"}
            onClick={(event) => {
              event.stopPropagation();
              onToggleBookmark(job);
            }}
            className={cn(
              "relative z-10 inline-flex h-8 shrink-0 items-center gap-1 rounded-button border border-transparent px-2 text-caption font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-60",
              job.isBookmarked
                ? "text-sage-ink hover:border-success-border hover:bg-sage-100"
                : "text-ink-3 hover:border-success-border hover:bg-sage-100 hover:text-sage-ink",
            )}
          >
            {isBookmarkPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : job.isBookmarked ? (
              <>
                <SavedBookmarkIcon />
                <span>Đã lưu</span>
              </>
            ) : (
              <Bookmark className="h-5 w-5 shrink-0" aria-hidden="true" />
            )}
          </button>
        ) : (
          job.isBookmarked && (
            <span
              title="Bạn đã lưu tin tuyển dụng này"
              className="relative z-10 inline-flex shrink-0 items-center gap-1 text-caption font-semibold text-sage-ink"
            >
              <SavedBookmarkIcon />
              <span>Đã lưu</span>
            </span>
          )
        )}
      </div>

      {/* Tầng 2: Logo + Tiêu đề (stretched link) + Công ty + icon xác thực */}
      <div className="mt-3.5 flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-subtle">
          {showLogo ? (
            <img
              src={job.company.logoUrl as string}
              alt={`Logo ${job.company.name}`}
              loading="lazy"
              onError={() => setLogoFailed(true)}
              className="h-full w-full rounded-full object-cover"
            />
          ) : (
            <Building2 className="h-5 w-5 text-brand-600" aria-hidden="true" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="min-h-[2.75rem] text-body-lg font-bold leading-snug text-ink transition-colors group-hover:text-brand-700">
            <Link
              to={`/student/jobs/${job.id}`}
              state={{ from: fromUrl }}
              className="line-clamp-2 after:absolute after:inset-0 focus-visible:outline-none"
            >
              {job.title}
            </Link>
          </h3>

          <div className="mt-0.5 flex min-w-0 items-center gap-1 text-small text-ink-2">
            <span className="truncate font-medium">{job.company.name}</span>
            <span
              title="Doanh nghiệp đối tác đã xác thực AGU"
              className="inline-flex shrink-0 items-center text-sage-ink"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sr-only">Doanh nghiệp đã xác thực AGU</span>
            </span>
          </div>
        </div>
      </div>

      {/* Tầng 3: Mức lương rút gọn nổi bật (không đóng hộp lồng hộp) + Hạn thường */}
      <div className="mt-3.5 flex flex-wrap items-baseline justify-between gap-2">
        <span
          title={fullSalary}
          className={cn(
            "inline-flex items-center gap-1.5 tabular-nums",
            isNegotiableSalary
              ? "text-small font-semibold text-ink-2"
              : "text-body-lg font-bold text-brand-700",
          )}
        >
          <Wallet
            className={cn(
              "h-4 w-4 shrink-0",
              isNegotiableSalary ? "text-ink-3" : "text-brand-600",
            )}
            aria-hidden="true"
          />
          <span>{shortSalary}</span>
        </span>

        {(deadlineMeta.urgency === "normal" ||
          deadlineMeta.urgency === "open") && (
          <span
            className={cn(
              "inline-flex shrink-0 items-center gap-1 text-caption tabular-nums",
              deadlineMeta.urgency === "open" ? "text-ink-3" : "text-ink-2",
            )}
          >
            <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{deadlineMeta.label}</span>
          </span>
        )}
      </div>

      {/* Địa điểm & Hình thức làm việc trên 1 hàng thoáng */}
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-ink-2">
        {job.workMode && (
          <span className="inline-flex shrink-0 items-center gap-1">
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

        <span className="inline-flex min-w-0 items-center gap-1">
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
        </span>
      </div>

      {/* Kỹ năng (tag phẳng tinh gọn, không viền nặng) */}
      {job.skills.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {visibleSkills.map((skill) => (
            <span
              key={skill.id}
              title={skill.skillName}
              className="rounded-pill bg-subtle px-2.5 py-0.5 text-caption font-medium text-ink-2"
            >
              {skill.skillName}
            </span>
          ))}
          {hiddenSkillCount > 0 && (
            <span className="rounded-pill bg-brand-50 px-2 py-0.5 text-caption font-semibold text-brand-700">
              +{hiddenSkillCount}
            </span>
          )}
        </div>
      )}

      {/* Chân thẻ căn đáy đồng đều giữa các thẻ cùng hàng */}
      <div className="mt-auto pt-4">
        <div className="flex items-center justify-between gap-2 border-t border-line pt-3 text-caption text-ink-3">
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{postedLabel}</span>
          </span>

          <span className="inline-flex items-center gap-1 font-semibold text-brand-700 transition-colors group-hover:text-brand-800 group-hover:underline">
            <span>Xem chi tiết</span>
            <ArrowUpRight
              className="h-3.5 w-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              aria-hidden="true"
            />
          </span>
        </div>
      </div>
    </article>
  );
}
