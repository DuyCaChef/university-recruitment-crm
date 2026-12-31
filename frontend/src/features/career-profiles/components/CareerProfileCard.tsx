import { useState, type ReactElement } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Briefcase,
  Building2,
  FolderKanban,
  GraduationCap,
} from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { formatDate, formatMonthYear } from "@/shared/lib/formatDate";
import type {
  PublicCareerProfile,
  PublicCareerProfileListItem,
} from "../types";
import { getNameInitials } from "../utils/profileUtils";

const MAX_VISIBLE_SKILLS = 3;
const MAX_VISIBLE_PROJECTS = 2;

function getProficiencyDotClass(proficiency: string | null): string {
  if (!proficiency) return "bg-brand-400";
  const normalized = proficiency.toLowerCase();
  if (
    normalized.includes("expert") ||
    normalized.includes("chuyên sâu") ||
    normalized.includes("xuất sắc")
  ) {
    return "bg-clay-600";
  }
  if (
    normalized.includes("thành thạo") ||
    normalized.includes("advanced") ||
    normalized.includes("giỏi")
  ) {
    return "bg-sage-600";
  }
  if (
    normalized.includes("khá") ||
    normalized.includes("intermediate") ||
    normalized.includes("trung bình")
  ) {
    return "bg-brand-600";
  }
  return "bg-sand";
}

function getProjectSubtitle(
  project: PublicCareerProfile["projects"][number],
): string | null {
  if (project.role?.trim()) return project.role.trim();
  if (project.technologies?.trim()) return project.technologies.trim();
  if (project.startDate) {
    return `${formatMonthYear(project.startDate)} – ${formatMonthYear(project.endDate)}`;
  }
  return null;
}

export interface CareerProfileCardProps {
  profile: PublicCareerProfileListItem;
}

/**
 * CareerProfileCard — Phương án 1: Executive Talent Header.
 * - Loại bỏ thanh gradient ngang trên cùng.
 * - Đầu thẻ màu xanh đậm đặc trưng AGU (`--c-signature-hero-from`) tạo tương phản rõ trên nền canvas.
 * - Dải 3 chỉ số bằng chứng năng lực (`Kinh nghiệm` · `Dự án` · `Kỹ năng`) giúp HR quét nhanh trong 3 giây.
 * - Khối Dự án gần nhất tách bạch rõ nhãn, tên dự án và siêu dữ liệu riêng (vai trò, công nghệ, thời gian dự án).
 */
export function CareerProfileCard({
  profile,
}: CareerProfileCardProps): ReactElement {
  const [avatarFailed, setAvatarFailed] = useState(false);

  const visibleSkills = profile.skills.slice(0, MAX_VISIBLE_SKILLS);
  const extraSkillsCount = Math.max(
    0,
    profile.skills.length - MAX_VISIBLE_SKILLS,
  );
  const experiencesCount = profile.experiences.length;
  const projectsCount = profile.projects.length;
  const skillsCount = profile.skills.length;

  const latestExperience = profile.experiences[0] ?? null;
  const visibleProjects = profile.projects.slice(0, MAX_VISIBLE_PROJECTS);
  const extraProjectsCount = Math.max(
    0,
    profile.projects.length - MAX_VISIBLE_PROJECTS,
  );
  const hasBio = Boolean(profile.bio?.trim());

  const headline = latestExperience
    ? `${latestExperience.position} · ${latestExperience.companyName}`
    : profile.faculty
      ? profile.faculty
      : "Sinh viên Đại học An Giang";

  const footerLabel = latestExperience
    ? `Kinh nghiệm từ ${formatMonthYear(latestExperience.startDate)}`
    : profile.faculty
      ? profile.faculty
      : "Hồ sơ công khai AGU";
  const updatedAtLabel = formatDate(profile.updatedAt);

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-card border border-brand-200 bg-surface shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-500 hover:shadow-md motion-reduce:transform-none motion-reduce:transition-none">
      {/* Đầu thẻ xanh đậm AGU — PA3: Gradient sâu + Watermark GraduationCap chìm */}
      <div
        className="relative overflow-hidden px-5 py-4 text-white"
        style={{
          background:
            "radial-gradient(circle at 88% 20%, rgba(214, 169, 100, 0.16), transparent 48%), linear-gradient(130deg, #0f3340 0%, #163c4a 55%, #1d4e5f 100%)",
        }}
      >
        <GraduationCap
          aria-hidden="true"
          strokeWidth={1.4}
          className="pointer-events-none absolute -bottom-3 -right-2 h-24 w-24 -rotate-12 text-white/[0.09]"
        />

        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-sand text-small font-extrabold text-[var(--c-signature-hero-from)] ring-2 ring-white/25">
              {profile.avatarUrl && !avatarFailed ? (
                <img
                  src={profile.avatarUrl}
                  alt={profile.fullName}
                  loading="lazy"
                  onError={() => setAvatarFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span aria-hidden="true">
                  {getNameInitials(profile.fullName)}
                </span>
              )}
            </div>

            <div className="min-w-0">
              <h2 className="truncate text-body-lg font-bold leading-snug text-white">
                {profile.fullName}
              </h2>
              <p className="mt-0.5 flex items-center gap-1.5 text-caption font-medium text-white/85">
                <GraduationCap
                  className="h-3.5 w-3.5 shrink-0 text-sand"
                  aria-hidden="true"
                />
                <span className="truncate">{profile.major}</span>
              </p>
            </div>
          </div>

          {profile.academicYear != null && (
            <span className="shrink-0 rounded-pill bg-sand-100 px-2.5 py-0.5 text-caption font-bold tabular-nums text-sand-ink">
              K{profile.academicYear}
            </span>
          )}
        </div>

        <p className="relative z-10 mt-3 flex items-center gap-1.5 text-caption text-white/90">
          {latestExperience ? (
            <Briefcase
              className="h-3.5 w-3.5 shrink-0 text-sand"
              aria-hidden="true"
            />
          ) : (
            <Building2
              className="h-3.5 w-3.5 shrink-0 text-sand"
              aria-hidden="true"
            />
          )}
          <span className="truncate font-medium" title={headline}>
            {headline}
          </span>
        </p>
      </div>

      {/* Dải 3 chỉ số năng lực thực tế */}
      <div className="grid grid-cols-3 divide-x divide-line border-b border-line bg-brand-50 text-center">
        <div className="px-2 py-2.5">
          <p className="text-body font-bold tabular-nums text-ink">
            {experiencesCount}
          </p>
          <p className="text-caption font-medium text-ink-2">Kinh nghiệm</p>
        </div>
        <div className="px-2 py-2.5">
          <p className="text-body font-bold tabular-nums text-ink">
            {projectsCount}
          </p>
          <p className="text-caption font-medium text-ink-2">Dự án</p>
        </div>
        <div className="px-2 py-2.5">
          <p className="text-body font-bold tabular-nums text-ink">
            {skillsCount}
          </p>
          <p className="text-caption font-medium text-ink-2">Kỹ năng</p>
        </div>
      </div>

      {/* Thân thẻ */}
      <div className="flex flex-1 flex-col gap-4 p-5">
        {/* Dự án nổi bật — tối đa 2 dự án theo phương án C */}
        {visibleProjects.length > 0 ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-caption font-bold uppercase tracking-wide text-mist-ink">
                <FolderKanban
                  className="h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>Dự án nổi bật ({projectsCount})</span>
              </p>
              {extraProjectsCount > 0 ? (
                <span className="text-caption font-semibold tabular-nums text-ink-3">
                  +{extraProjectsCount} khác
                </span>
              ) : (
                <span className="text-caption text-ink-3">Mới nhất</span>
              )}
            </div>

            <ul className="space-y-2.5">
              {visibleProjects.map((project, index) => {
                const subtitle = getProjectSubtitle(project);
                return (
                  <li
                    key={`${project.name}-${project.startDate ?? index}`}
                    className="flex items-start gap-2.5 text-caption"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "mt-1.5 h-1.5 w-1.5 shrink-0 rounded-pill",
                        index === 0 ? "bg-brand-600" : "bg-brand-400",
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <p
                        className="truncate text-small font-semibold text-ink"
                        title={project.name}
                      >
                        {project.name}
                      </p>
                      {subtitle && (
                        <p
                          className="mt-0.5 truncate text-caption text-ink-2"
                          title={subtitle}
                        >
                          {subtitle}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : hasBio ? (
          <p className="line-clamp-3 text-small leading-relaxed text-ink-2">
            {profile.bio?.trim()}
          </p>
        ) : (
          <p className="rounded-input border border-dashed border-line bg-canvas px-3 py-2.5 text-caption text-ink-3">
            Chưa cập nhật mô tả mục tiêu hoặc dự án nổi bật.
          </p>
        )}

        {/* Kỹ năng cốt lõi — đồng nhất nền, phân biệt mức độ bằng chấm màu ngữ nghĩa */}
        <div className="space-y-2">
          <p className="text-caption font-bold uppercase tracking-wide text-ink-3">
            Kỹ năng cốt lõi
          </p>
          {profile.skills.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {visibleSkills.map((skill) => (
                <span
                  key={`${skill.skillName}-${skill.proficiency ?? ""}`}
                  className="inline-flex items-center gap-1.5 rounded-pill border border-line bg-surface px-2.5 py-1 text-caption font-semibold text-ink"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "h-1.5 w-1.5 shrink-0 rounded-pill",
                      getProficiencyDotClass(skill.proficiency),
                    )}
                  />
                  <span>{skill.skillName}</span>
                  {skill.proficiency && (
                    <span className="font-normal text-ink-2">
                      · {skill.proficiency}
                    </span>
                  )}
                </span>
              ))}
              {extraSkillsCount > 0 && (
                <span className="inline-flex items-center rounded-pill border border-brand-200 bg-brand-50 px-2.5 py-1 text-caption font-bold tabular-nums text-brand-700">
                  +{extraSkillsCount}
                </span>
              )}
            </div>
          ) : (
            <p className="text-caption text-ink-3">Chưa cập nhật kỹ năng</p>
          )}
        </div>

        {/* Chân thẻ căn đáy đồng đều */}
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3.5">
          <div className="min-w-0">
            <p
              className="truncate text-caption font-semibold text-ink-2"
              title={`Cập nhật ${updatedAtLabel}`}
            >
              Cập nhật {updatedAtLabel}
            </p>
            <p
              className="truncate text-caption text-ink-3"
              title={footerLabel}
            >
              {footerLabel}
            </p>
          </div>

          <Link
            to={profile.studentId}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-button bg-brand-600 px-3.5 text-caption font-semibold text-white transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <span>Xem hồ sơ</span>
            <ArrowRight
              className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </div>
      </div>
    </article>
  );
}

export function CareerProfileCardSkeleton(): ReactElement {
  return (
    <div
      aria-hidden="true"
      className="flex animate-pulse flex-col overflow-hidden rounded-card border border-line bg-surface shadow-sm"
    >
      <div className="bg-brand-100 px-5 py-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 shrink-0 rounded-full bg-surface" />
            <div className="space-y-2">
              <div className="h-4 w-32 rounded-xs bg-surface" />
              <div className="h-3 w-24 rounded-xs bg-surface" />
            </div>
          </div>
          <div className="h-5 w-10 rounded-pill bg-surface" />
        </div>
        <div className="mt-3 h-3 w-48 rounded-xs bg-surface" />
      </div>

      <div className="grid grid-cols-3 divide-x divide-line border-b border-line bg-subtle">
        <div className="h-12" />
        <div className="h-12" />
        <div className="h-12" />
      </div>

      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="h-16 w-full rounded-input bg-subtle" />
        <div className="space-y-2">
          <div className="h-3 w-24 rounded-xs bg-subtle" />
          <div className="flex gap-1.5">
            <div className="h-6 w-20 rounded-pill bg-subtle" />
            <div className="h-6 w-24 rounded-pill bg-subtle" />
          </div>
        </div>
        <div className="mt-auto flex items-center justify-between border-t border-line pt-3.5">
          <div className="h-3.5 w-28 rounded-xs bg-subtle" />
          <div className="h-9 w-24 rounded-button bg-subtle" />
        </div>
      </div>
    </div>
  );
}
