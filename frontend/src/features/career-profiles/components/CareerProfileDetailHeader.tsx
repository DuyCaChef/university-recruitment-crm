import { useState, type ReactElement } from "react";
import {
  BriefcaseBusiness,
  Building2,
  Eye,
  GraduationCap,
  LockKeyhole,
} from "lucide-react";
import type { PublicCareerProfile } from "../types";
import { getNameInitials } from "../utils/profileUtils";

export interface CareerProfileDetailHeaderProps {
  profile: PublicCareerProfile;
}

/**
 * CareerProfileDetailHeader — Header hồ sơ ứng viên gọn & đậm bản sắc AGU (PA1).
 * Đưa vị trí kinh nghiệm gần nhất làm headline nổi bật; tách thông báo quyền riêng tư sang sidebar.
 */
export function CareerProfileDetailHeader({
  profile,
}: CareerProfileDetailHeaderProps): ReactElement {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const latestExperience = profile.experiences[0] ?? null;

  return (
    <section
      aria-label="Thông tin định danh ứng viên"
      className="relative overflow-hidden rounded-panel bg-[var(--c-signature-hero-from)] px-5 py-5 text-white shadow-md md:px-7 md:py-6"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -top-32 h-72 w-72 rounded-full border-[38px] border-white/[0.06]"
      />

      <div className="relative z-10 flex flex-col gap-5 desktop:flex-row desktop:items-center desktop:justify-between">
        <div className="flex min-w-0 flex-1 items-start gap-4 md:items-center">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-sand text-h3 font-extrabold text-[var(--c-signature-hero-from)] ring-4 ring-white/15 md:h-20 md:w-20 md:text-h2">
            {profile.avatarUrl && !avatarFailed ? (
              <img
                src={profile.avatarUrl}
                alt={profile.fullName}
                onError={() => setAvatarFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <span aria-hidden="true">
                {getNameInitials(profile.fullName)}
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-h2 font-bold tracking-tight text-white">
                {profile.fullName}
              </h1>
              {profile.academicYear !== null && (
                <span className="rounded-pill bg-sand-100 px-2.5 py-0.5 text-caption font-bold tabular-nums text-sand-ink">
                  Khóa {profile.academicYear}
                </span>
              )}
              <span className="inline-flex items-center gap-1 rounded-pill bg-sage-100 px-2.5 py-0.5 text-caption font-bold text-sage-ink">
                <Eye className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Công khai</span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-pill border border-white/25 bg-white/10 px-2.5 py-0.5 text-caption font-semibold text-white">
                <LockKeyhole className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Chỉ đọc</span>
              </span>
            </div>

            {latestExperience && (
              <p className="flex flex-wrap items-center gap-1.5 text-small text-white/90">
                <BriefcaseBusiness
                  className="h-4 w-4 shrink-0 text-sand"
                  aria-hidden="true"
                />
                <span>
                  {latestExperience.position} tại{" "}
                  <strong className="font-semibold text-white">
                    {latestExperience.companyName}
                  </strong>
                </span>
              </p>
            )}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-white/80">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <GraduationCap
                  className="h-3.5 w-3.5 shrink-0 text-sand"
                  aria-hidden="true"
                />
                <span>{profile.major}</span>
              </span>
              {profile.faculty && (
                <span className="inline-flex items-center gap-1.5">
                  <Building2
                    className="h-3.5 w-3.5 shrink-0 text-sand"
                    aria-hidden="true"
                  />
                  <span>{profile.faculty}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Summary Counters */}
        <div className="grid grid-cols-3 divide-x divide-white/15 rounded-card border border-white/15 bg-white/10 px-2 py-3 text-center backdrop-blur-sm desktop:w-[290px] desktop:shrink-0">
          <div className="px-2">
            <p className="text-h3 font-bold tabular-nums text-white">
              {profile.experiences.length}
            </p>
            <p className="text-caption text-white/80">Kinh nghiệm</p>
          </div>
          <div className="px-2">
            <p className="text-h3 font-bold tabular-nums text-white">
              {profile.projects.length}
            </p>
            <p className="text-caption text-white/80">Dự án</p>
          </div>
          <div className="px-2">
            <p className="text-h3 font-bold tabular-nums text-white">
              {profile.skills.length}
            </p>
            <p className="text-caption text-white/80">Kỹ năng</p>
          </div>
        </div>
      </div>
    </section>
  );
}
