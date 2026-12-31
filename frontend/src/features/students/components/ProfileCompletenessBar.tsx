import type { ReactElement } from "react";
import { ArrowUpRight, CheckCircle2 } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import type { CapabilityTab, StudentProfile } from "../types";

export interface ProfileCompletenessBarProps {
  profile: StudentProfile;
  skillsCount: number;
  experiencesCount: number;
  projectsCount: number;
  cvsCount: number;
  onJumpToSection: (sectionId: string, tab?: CapabilityTab) => void;
}

interface CompletenessCheckItem {
  key: string;
  label: string;
  completed: boolean;
  sectionId: string;
  tab?: CapabilityTab;
}

export function ProfileCompletenessBar({
  profile,
  skillsCount,
  experiencesCount,
  projectsCount,
  cvsCount,
  onJumpToSection,
}: ProfileCompletenessBarProps): ReactElement {
  const items: CompletenessCheckItem[] = [
    {
      key: "avatar",
      label: "Ảnh đại diện",
      completed: Boolean(profile.avatarUrl),
      sectionId: "academic-info-section",
    },
    {
      key: "phone",
      label: "Số điện thoại liên hệ",
      completed: Boolean(profile.phone?.trim()),
      sectionId: "personal-info-section",
    },
    {
      key: "bio",
      label: "Giới thiệu & mục tiêu",
      completed: Boolean(profile.bio?.trim()),
      sectionId: "personal-info-section",
    },
    {
      key: "skills",
      label: "Kỹ năng chuyên môn",
      completed: skillsCount > 0,
      sectionId: "capability-section",
      tab: "skills",
    },
    {
      key: "exp-or-proj",
      label: "Kinh nghiệm hoặc Dự án",
      completed: experiencesCount > 0 || projectsCount > 0,
      sectionId: "capability-section",
      tab: experiencesCount > 0 ? "experiences" : "projects",
    },
    {
      key: "cvs",
      label: "Bản CV PDF",
      completed: cvsCount > 0,
      sectionId: "cvs-section",
    },
  ];

  const completedCount = items.filter((item) => item.completed).length;
  const totalCount = items.length;
  const percent = Math.round((completedCount / totalCount) * 100);
  const missingItems = items.filter((item) => !item.completed);
  const isComplete = missingItems.length === 0;

  return (
    <section
      aria-label="Mức độ hoàn thiện hồ sơ"
      className="rounded-card border border-line bg-surface p-4 shadow-sm"
    >
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-2">
          {isComplete && (
            <CheckCircle2
              className="h-4 w-4 shrink-0 text-success-ink"
              aria-hidden="true"
            />
          )}
          <span className="text-small font-semibold text-ink">
            Mức độ hoàn thiện hồ sơ
          </span>
        </div>

        <span
          className={cn(
            "text-small font-semibold tabular-nums",
            isComplete ? "text-success-ink" : "text-sand-ink",
          )}
        >
          {completedCount}/{totalCount} hạng mục ({percent}%)
        </span>
      </div>

      <div
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Tiến độ hoàn thiện hồ sơ"
        className="mt-2.5 h-2 w-full overflow-hidden rounded-pill bg-subtle"
      >
        <div
          className={cn(
            "h-full rounded-pill transition-all duration-300",
            isComplete ? "bg-sage-600" : "bg-sand",
          )}
          style={{ width: `${percent}%` }}
        />
      </div>

      {isComplete ? (
        <p className="mt-2.5 text-caption text-ink-2">
          Hồ sơ của bạn đã đầy đủ các hạng mục cơ bản để sẵn sàng ứng tuyển và
          hiển thị nổi bật với Nhà tuyển dụng.
        </p>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-caption text-ink-3">
            Cần bổ sung:
          </span>
          {missingItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => onJumpToSection(item.sectionId, item.tab)}
              className="inline-flex min-h-8 items-center gap-1 rounded-pill border border-line-strong bg-canvas px-2.5 py-1 text-caption font-medium text-ink transition-colors hover:border-brand-400 hover:bg-brand-50 hover:text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <span>{item.label}</span>
              <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
