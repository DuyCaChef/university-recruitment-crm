import { type ReactElement } from "react";
import {
  BriefcaseBusiness,
  CalendarDays,
  ExternalLink,
  FolderKanban,
  ShieldCheck,
  UserRound,
  Wrench,
} from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { parseCommaTokens } from "@/shared/lib/format";
import { formatMonthYear } from "@/shared/lib/formatDate";
import type {
  PublicExperience,
  PublicProject,
  PublicSkill,
} from "../types";
import { getSafeHttpUrl } from "../utils/profileUtils";

interface ProficiencyBadgeStyle {
  badgeClass: string;
  dotClass: string;
}

function getProficiencyStyle(proficiency: string): ProficiencyBadgeStyle {
  const normalized = proficiency.toLowerCase();
  if (
    normalized.includes("expert") ||
    normalized.includes("chuyên sâu") ||
    normalized.includes("xuất sắc")
  ) {
    return {
      badgeClass: "bg-clay-100 text-clay-ink",
      dotClass: "bg-clay-600",
    };
  }
  if (
    normalized.includes("thành thạo") ||
    normalized.includes("advanced") ||
    normalized.includes("giỏi")
  ) {
    return {
      badgeClass: "bg-sage-100 text-sage-ink",
      dotClass: "bg-sage-600",
    };
  }
  if (
    normalized.includes("khá") ||
    normalized.includes("intermediate") ||
    normalized.includes("trung bình")
  ) {
    return {
      badgeClass: "bg-brand-50 text-brand-700",
      dotClass: "bg-brand-600",
    };
  }
  return {
    badgeClass: "bg-subtle text-ink-2",
    dotClass: "bg-sand",
  };
}

function calculateDurationLabel(
  startDate: string,
  endDate: string | null,
): string | null {
  if (!startDate || !endDate) return null;
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;

  const totalMonths =
    (end.getUTCFullYear() - start.getUTCFullYear()) * 12 +
    (end.getUTCMonth() - start.getUTCMonth()) +
    1;
  if (totalMonths <= 0) return null;
  if (totalMonths < 12) return `${totalMonths} tháng`;

  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  return months === 0 ? `${years} năm` : `${years} năm ${months} tháng`;
}

/* ── 1. Giới thiệu & Mục tiêu nghề nghiệp (Sidebar) ─────────────────── */
export function CareerProfileBioSection({
  bio,
}: {
  bio: string | null;
}): ReactElement {
  const trimmedBio = bio?.trim() ?? "";

  return (
    <section
      aria-labelledby="detail-bio-heading"
      className="rounded-card border border-line bg-surface p-5 shadow-sm"
    >
      <div className="mb-3 flex items-center gap-2 border-b border-line pb-2.5">
        <UserRound
          className="h-4 w-4 shrink-0 text-brand-600"
          aria-hidden="true"
        />
        <h2 id="detail-bio-heading" className="text-body font-bold text-ink">
          Giới thiệu
        </h2>
      </div>

      {trimmedBio ? (
        <p className="whitespace-pre-line text-small leading-relaxed text-ink-2">
          {trimmedBio}
        </p>
      ) : (
        <p className="text-caption leading-relaxed text-ink-3">
          Ứng viên chưa cập nhật giới thiệu mục tiêu nghề nghiệp.
        </p>
      )}
    </section>
  );
}

/* ── 2. Kỹ năng chuyên môn (Sidebar — danh sách sạch theo cấp độ) ───── */
export function CareerProfileSkillsSection({
  skills,
}: {
  skills: PublicSkill[];
}): ReactElement {
  return (
    <section
      aria-labelledby="detail-skills-heading"
      className="rounded-card border border-line bg-surface p-5 shadow-sm"
    >
      <div className="mb-2 flex items-center justify-between gap-2 border-b border-line pb-2.5">
        <div className="flex items-center gap-2">
          <Wrench
            className="h-4 w-4 shrink-0 text-brand-600"
            aria-hidden="true"
          />
          <h2 id="detail-skills-heading" className="text-body font-bold text-ink">
            Kỹ năng chuyên môn
          </h2>
        </div>
        <span className="text-caption font-bold tabular-nums text-ink-3">
          {skills.length}
        </span>
      </div>

      {skills.length === 0 ? (
        <p className="py-3 text-caption text-ink-3">
          Ứng viên chưa cập nhật kỹ năng chuyên môn nào.
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {skills.map((skill, index) => {
            const levelStyle = skill.proficiency
              ? getProficiencyStyle(skill.proficiency)
              : null;

            return (
              <li
                key={`${skill.skillName}-${skill.proficiency ?? ""}-${index}`}
                className="flex items-center justify-between gap-2 py-2.5 text-small"
              >
                <span className="min-w-0 truncate font-semibold text-ink">
                  {skill.skillName}
                </span>
                {skill.proficiency && levelStyle && (
                  <span
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1.5 rounded-pill px-2.5 py-0.5 text-caption font-bold",
                      levelStyle.badgeClass,
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn("h-1.5 w-1.5 rounded-pill", levelStyle.dotClass)}
                    />
                    <span>{skill.proficiency}</span>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/* ── 3. Kinh nghiệm làm việc & Thực tập (Timeline dọc chuyên nghiệp) ── */
export function CareerProfileExperiencesSection({
  experiences,
}: {
  experiences: PublicExperience[];
}): ReactElement {
  return (
    <section
      aria-labelledby="detail-experiences-heading"
      className="rounded-card border border-line bg-surface p-5 shadow-sm md:p-6"
    >
      <div className="mb-5 flex items-center justify-between gap-2 border-b border-line pb-3">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-input bg-mist-100 text-mist-ink">
            <BriefcaseBusiness className="h-4 w-4" aria-hidden="true" />
          </span>
          <h2
            id="detail-experiences-heading"
            className="text-h3 font-bold text-ink"
          >
            Kinh nghiệm làm việc &amp; Thực tập
          </h2>
        </div>
        <span className="rounded-pill border border-info-border bg-mist-100 px-2.5 py-0.5 text-caption font-bold tabular-nums text-mist-ink">
          {experiences.length} vị trí
        </span>
      </div>

      {experiences.length === 0 ? (
        <div className="rounded-card border border-dashed border-line-strong bg-canvas py-6 text-center text-small text-ink-3">
          Ứng viên chưa cập nhật kinh nghiệm làm việc hoặc thực tập.
        </div>
      ) : (
        <ol className="relative ml-2.5 space-y-6 border-l-2 border-brand-200 pl-6">
          {experiences.map((exp, index) => {
            const isCurrent = !exp.endDate;
            const duration = calculateDurationLabel(exp.startDate, exp.endDate);
            const timelineText = `${formatMonthYear(exp.startDate)} – ${formatMonthYear(exp.endDate)}`;

            return (
              <li
                key={`${exp.companyName}-${exp.position}-${exp.startDate}-${index}`}
                className="relative"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute -left-[31px] top-1 h-3 w-3 rounded-full ring-4",
                    isCurrent
                      ? "bg-sage-600 ring-sage-100"
                      : "bg-brand-400 ring-surface",
                  )}
                />

                <div className="flex flex-col gap-1.5 md:flex-row md:items-start md:justify-between md:gap-4">
                  <div className="min-w-0">
                    <h3 className="text-body font-bold text-ink">
                      {exp.position}
                    </h3>
                    <p className="mt-0.5 text-small font-semibold text-brand-text">
                      {exp.companyName}
                    </p>
                  </div>

                  <span
                    className={cn(
                      "inline-flex w-fit shrink-0 items-center gap-1.5 rounded-pill px-2.5 py-1 text-caption font-bold tabular-nums",
                      isCurrent
                        ? "bg-sage-100 text-sage-ink"
                        : "bg-subtle text-ink-2",
                    )}
                  >
                    <CalendarDays
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      {timelineText}
                      {duration ? ` · ${duration}` : ""}
                    </span>
                  </span>
                </div>

                {exp.description?.trim() && (
                  <p className="mt-2 whitespace-pre-line text-small leading-relaxed text-ink-2">
                    {exp.description.trim()}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

/* ── 4. Dự án, Đề tài & Nghiên cứu (Lưới 2 cột tự động xuống dòng) ──── */
export function CareerProfileProjectsSection({
  projects,
}: {
  projects: PublicProject[];
}): ReactElement {
  return (
    <section
      aria-labelledby="detail-projects-heading"
      className="rounded-card border border-line bg-surface p-5 shadow-sm md:p-6"
    >
      <div className="mb-4 flex items-center justify-between gap-2 border-b border-line pb-3">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-input bg-brand-50 text-brand-600">
            <FolderKanban className="h-4 w-4" aria-hidden="true" />
          </span>
          <h2
            id="detail-projects-heading"
            className="text-h3 font-bold text-ink"
          >
            Dự án, Đề tài &amp; Nghiên cứu
          </h2>
        </div>
        <span className="rounded-pill border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-caption font-bold tabular-nums text-brand-700">
          {projects.length} dự án
        </span>
      </div>

      {projects.length === 0 ? (
        <div className="rounded-card border border-dashed border-line-strong bg-canvas py-6 text-center text-small text-ink-3">
          Ứng viên chưa cập nhật dự án hoặc đề tài nghiên cứu nào.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {projects.map((project, index) => {
            const techTokens = parseCommaTokens(project.technologies);
            const safeProjectUrl = getSafeHttpUrl(project.projectUrl);
            const hasTimeline = Boolean(project.startDate || project.endDate);

            return (
              <article
                key={`${project.name}-${project.startDate ?? ""}-${index}`}
                className="flex h-full flex-col justify-between gap-3 rounded-card border border-line bg-canvas p-4 transition-colors hover:border-brand-300"
              >
                <div className="space-y-2">
                  <h3 className="text-body font-bold leading-snug text-ink">
                    {project.name}
                  </h3>

                  {(project.role || hasTimeline) && (
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-caption">
                      {project.role && (
                        <span className="font-semibold text-clay-ink">
                          {project.role}
                        </span>
                      )}
                      {project.role && hasTimeline && (
                        <span aria-hidden="true" className="text-ink-3">
                          ·
                        </span>
                      )}
                      {hasTimeline && (
                        <span className="font-medium tabular-nums text-ink-2">
                          {project.startDate
                            ? `${formatMonthYear(project.startDate)} – ${formatMonthYear(project.endDate)}`
                            : `Hoàn thành ${formatMonthYear(project.endDate)}`}
                        </span>
                      )}
                    </p>
                  )}

                  {project.description?.trim() && (
                    <p className="whitespace-pre-line text-small leading-relaxed text-ink-2">
                      {project.description.trim()}
                    </p>
                  )}

                  {techTokens.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {techTokens.map((token, tokenIdx) => (
                        <span
                          key={`${token}-${tokenIdx}`}
                          className="rounded-xs border border-brand-200 bg-brand-50 px-2 py-0.5 text-caption font-semibold text-brand-700"
                        >
                          {token}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {safeProjectUrl && (
                  <div className="border-t border-line pt-2.5">
                    <a
                      href={safeProjectUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-caption font-semibold text-brand-700 transition-colors hover:text-brand-800 hover:underline"
                    >
                      <ExternalLink
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Xem liên kết minh chứng</span>
                    </a>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

/* ── 5. Thông báo quyền riêng tư gọn trong Sidebar (BR-STU-13 / FR-SCD-02) ── */
export function CareerProfilePrivacyCard(): ReactElement {
  return (
    <section
      aria-label="Thông tin quyền riêng tư"
      className="space-y-1.5 rounded-card border border-warning-border bg-sand-100 p-4 text-caption text-sand-ink"
    >
      <p className="flex items-center gap-1.5 font-bold">
        <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Quyền riêng tư hồ sơ</span>
      </p>
      <p className="leading-relaxed">
        Email, số điện thoại, địa chỉ, MSSV, GPA và CV đính kèm được ẩn và chỉ
        mở khóa khi sinh viên chủ động ứng tuyển vào tin tuyển dụng.
      </p>
    </section>
  );
}
