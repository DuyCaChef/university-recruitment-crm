import type { ReactElement } from "react";
import {
  AlertTriangle,
  Archive,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileEdit,
  Laptop,
  MapPin,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/shared/lib/cn";
import {
  EMPLOYMENT_TYPE_LABELS,
  formatDateOnlyVi,
  isDeadlinePastInVn,
  JOB_STATUS_META,
  WORK_MODE_LABELS,
} from "../constants/jobDisplay";
import type { EmploymentType, JobStatus, WorkMode } from "../types";

export function JobStatusIcon({
  status,
  className = "h-3.5 w-3.5 shrink-0",
}: {
  status: JobStatus;
  className?: string;
}): ReactElement {
  switch (status) {
    case "PUBLISHED":
      return <CheckCircle2 className={className} aria-hidden="true" />;
    case "PENDING_APPROVAL":
      return <Clock className={className} aria-hidden="true" />;
    case "REJECTED":
      return <XCircle className={className} aria-hidden="true" />;
    case "CLOSED":
      return <Archive className={className} aria-hidden="true" />;
    case "DRAFT":
    default:
      return <FileEdit className={className} aria-hidden="true" />;
  }
}

/**
 * Inline Status Indicator cho bảng & thẻ danh sách (DESIGN_SYSTEM.md Mục 6.3 & 6.5):
 * Không dùng nền và viền bao quanh, chỉ dùng icon ngữ nghĩa + chữ màu semantic.
 */
export function JobStatusInline({
  status,
  isExpired = false,
}: {
  status: JobStatus;
  isExpired?: boolean;
}): ReactElement {
  const meta = JOB_STATUS_META[status];

  return (
    <div className="flex flex-col items-start gap-1">
      <span
        className={cn(
          "inline-flex items-center gap-1.5 whitespace-nowrap text-small font-semibold",
          meta.textClass,
        )}
      >
        <JobStatusIcon status={status} />
        <span>{meta.label}</span>
      </span>

      {isExpired && (
        <span className="inline-flex items-center gap-1 whitespace-nowrap text-caption font-semibold text-warning-ink">
          <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Quá hạn nộp</span>
        </span>
      )}
    </div>
  );
}

/**
 * Badge đầy đủ cho Header / Chi tiết tin (DESIGN_SYSTEM.md Mục 6.3)
 */
export function JobStatusHeroBadge({
  status,
}: {
  status: JobStatus;
}): ReactElement {
  const meta = JOB_STATUS_META[status];
  return (
    <Badge
      variant={meta.variant}
      className="px-3 py-1 normal-case tracking-normal shadow-sm"
      icon={<JobStatusIcon status={status} />}
    >
      {meta.label}
    </Badge>
  );
}

/**
 * Dải thông tin loại hình tuyển dụng, hình thức làm việc và địa điểm.
 */
export function JobEmploymentMeta({
  employmentType,
  workMode,
  location,
}: {
  employmentType: EmploymentType;
  workMode: WorkMode | null;
  location: string | null;
}): ReactElement {
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-caption text-ink-2">
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-pill border border-brand-200 bg-brand-50 px-2 py-0.5 font-semibold text-brand-text">
        <Briefcase className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{EMPLOYMENT_TYPE_LABELS[employmentType]}</span>
      </span>

      {workMode && (
        <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-pill border border-line bg-subtle px-2 py-0.5 font-medium text-ink-2">
          <Laptop className="h-3 w-3 shrink-0 text-ink-3" aria-hidden="true" />
          <span>{WORK_MODE_LABELS[workMode]}</span>
        </span>
      )}

      {location && (
        <span className="inline-flex min-w-0 items-center gap-1 text-caption text-ink-2">
          <MapPin className="h-3 w-3 shrink-0 text-ink-3" aria-hidden="true" />
          <span className="truncate">{location}</span>
        </span>
      )}
    </div>
  );
}

/**
 * Hiển thị hạn nộp hồ sơ kèm cảnh báo ngữ cảnh theo múi giờ Việt Nam (UTC+7).
 */
export function JobDeadlineInfo({
  deadline,
  status,
  isExpired,
  todayVn,
}: {
  deadline: string | null;
  status: JobStatus;
  isExpired: boolean;
  todayVn: string;
}): ReactElement {
  if (!deadline) {
    return (
      <span className="inline-flex items-center gap-1.5 text-small text-ink-3">
        <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Không giới hạn</span>
      </span>
    );
  }

  const needsRenewalBeforeSubmit =
    (status === "DRAFT" || status === "REJECTED") &&
    isDeadlinePastInVn(deadline, todayVn);

  return (
    <div className="space-y-0.5">
      <p
        className={cn(
          "inline-flex items-center gap-1.5 whitespace-nowrap text-small font-medium tabular-nums",
          isExpired || needsRenewalBeforeSubmit
            ? "text-warning-ink"
            : "text-ink",
        )}
      >
        <CalendarClock
          className="h-3.5 w-3.5 shrink-0 text-ink-3"
          aria-hidden="true"
        />
        <span>{formatDateOnlyVi(deadline)}</span>
      </p>

      {isExpired && (
        <p className="text-caption font-medium text-warning-ink">
          Hệ thống sẽ tự đóng tin
        </p>
      )}

      {needsRenewalBeforeSubmit && (
        <p className="text-caption font-medium text-danger-ink">
          Cần gia hạn trước khi gửi
        </p>
      )}
    </div>
  );
}
