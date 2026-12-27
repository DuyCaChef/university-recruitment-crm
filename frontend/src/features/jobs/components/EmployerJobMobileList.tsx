import type { ReactElement } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  Archive,
  Banknote,
  Eye,
  Loader2,
  Lock,
  Pencil,
  Send,
} from "lucide-react";
import { formatDate } from "@/shared/lib/formatDate";
import {
  evaluateJobLifecycleActions,
  formatJobSalaryRange,
} from "../constants/jobDisplay";
import type { EmployerJobItem } from "../types";
import {
  JobDeadlineInfo,
  JobEmploymentMeta,
  JobStatusInline,
} from "./JobStatusIndicator";

export interface EmployerJobMobileListProps {
  items: EmployerJobItem[];
  todayVn: string;
  returnTo: string;
  isCompanyApproved: boolean;
  isCompanyLoading: boolean;
  canUpdatePermission: boolean;
  pendingJobId?: string | null;
  onRequestSubmitJob: (job: EmployerJobItem) => void;
  onRequestCloseJob: (job: EmployerJobItem) => void;
}

/**
 * Danh sách thẻ trên Mobile (< 768px) tuân thủ DESIGN_SYSTEM.md Mục 5.3 & 5.4:
 * Không cuộn ngang, vùng chạm hành động tối thiểu 44x44px.
 */
export function EmployerJobMobileList({
  items,
  todayVn,
  returnTo,
  isCompanyApproved,
  isCompanyLoading,
  canUpdatePermission,
  pendingJobId = null,
  onRequestSubmitJob,
  onRequestCloseJob,
}: EmployerJobMobileListProps): ReactElement {
  return (
    <ul className="space-y-3 bg-canvas p-3.5 md:hidden">
      {items.map((job) => {
        const detailPath = `/employer/jobs/${job.id}`;
        const editPath = `/employer/jobs/${job.id}/edit`;
        const lifecycle = evaluateJobLifecycleActions(job, {
          isCompanyApproved,
          isCompanyLoading,
          canUpdatePermission,
          todayVn,
        });
        const editAccess = lifecycle.edit;
        const isRowPending = pendingJobId === job.id;
        const visibleSkills = job.skills.slice(0, 3);
        const remainingSkillsCount = Math.max(
          job.skills.length - visibleSkills.length,
          0,
        );

        return (
          <li
            key={job.id}
            className="rounded-card border border-line bg-surface p-4 shadow-sm"
          >
            <div className="flex items-start justify-between gap-3">
              <Link
                to={detailPath}
                state={{ from: returnTo }}
                className="min-w-0 flex-1 text-body-lg font-semibold text-ink hover:text-brand-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <span className="line-clamp-2">{job.title}</span>
              </Link>

              <JobStatusInline status={job.status} isExpired={job.isExpired} />
            </div>

            <div className="mt-2.5">
              <JobEmploymentMeta
                employmentType={job.employmentType}
                workMode={job.workMode}
                location={job.location}
              />
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 rounded-input border border-line bg-canvas p-3 text-small">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-caption text-ink-3">
                  <Banknote className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Mức lương</span>
                </span>
                <span className="font-semibold tabular-nums text-ink">
                  {formatJobSalaryRange(job.salaryMin, job.salaryMax)}
                </span>
              </div>

              <div className="flex items-start justify-between gap-2 border-t border-line pt-2">
                <span className="text-caption text-ink-3">Hạn nộp</span>
                <div className="text-right">
                  <JobDeadlineInfo
                    deadline={job.deadline}
                    status={job.status}
                    isExpired={job.isExpired}
                    todayVn={todayVn}
                  />
                </div>
              </div>
            </div>

            {visibleSkills.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {visibleSkills.map((skill) => (
                  <span
                    key={skill.id}
                    className="inline-flex max-w-[150px] items-center truncate whitespace-nowrap rounded-xs border border-line bg-subtle px-2 py-0.5 text-caption text-ink-2"
                  >
                    {skill.skillName}
                  </span>
                ))}
                {remainingSkillsCount > 0 && (
                  <span className="inline-flex items-center whitespace-nowrap rounded-xs border border-line bg-subtle px-1.5 py-0.5 text-caption font-semibold tabular-nums text-ink-2">
                    +{remainingSkillsCount}
                  </span>
                )}
              </div>
            )}

            {job.status === "REJECTED" && job.rejectionReason && (
              <div className="mt-3 flex items-start gap-2 rounded-input border border-danger-border bg-danger-bg p-2.5 text-caption text-danger-ink">
                <AlertCircle
                  className="mt-0.5 h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                <p className="line-clamp-2">
                  <strong className="font-semibold">Lý do từ chối:</strong>{" "}
                  {job.rejectionReason}
                </p>
              </div>
            )}

            <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-caption tabular-nums text-ink-3">
              <span>Cập nhật {formatDate(job.updatedAt)}</span>
              <span>Tạo {formatDate(job.createdAt)}</span>
            </div>

            {/* Nhóm nút chạm >= 44px trên mobile */}
            <div className="mt-3 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to={detailPath}
                  state={{ from: returnTo }}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-button border border-line-strong bg-surface px-3 text-small font-semibold text-ink transition-colors hover:border-brand-500 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                >
                  <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Xem chi tiết</span>
                </Link>

                {editAccess.canEdit ? (
                  <Link
                    to={editPath}
                    state={{ from: returnTo }}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-button border border-brand-200 bg-brand-50 px-3 text-small font-semibold text-brand-700 transition-colors hover:border-brand-600 hover:bg-brand-600 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                  >
                    <Pencil className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{editAccess.actionLabel}</span>
                  </Link>
                ) : (
                  <span
                    title={editAccess.lockReason ?? undefined}
                    aria-label={`${editAccess.actionLabel} đang khóa: ${editAccess.lockReason ?? ""}`}
                    className="inline-flex min-h-[44px] cursor-not-allowed items-center justify-center gap-1.5 rounded-button border border-line bg-subtle px-3 text-small font-medium text-ink-3 opacity-75"
                  >
                    <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{editAccess.actionLabel}</span>
                  </span>
                )}
              </div>

              {lifecycle.submit.visible && (
                <button
                  type="button"
                  disabled={!lifecycle.submit.allowed || isRowPending}
                  title={lifecycle.submit.reason ?? lifecycle.submit.label}
                  onClick={() => onRequestSubmitJob(job)}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-button border border-brand-600 bg-brand-600 px-3 text-small font-semibold text-surface shadow-xs transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:border-line disabled:bg-subtle disabled:text-ink-3"
                >
                  {isRowPending ? (
                    <Loader2
                      className="h-4 w-4 shrink-0 animate-spin"
                      aria-hidden="true"
                    />
                  ) : lifecycle.submit.allowed ? (
                    <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{lifecycle.submit.label}</span>
                </button>
              )}

              {lifecycle.close.visible && (
                <button
                  type="button"
                  disabled={!lifecycle.close.allowed || isRowPending}
                  title={lifecycle.close.reason ?? lifecycle.close.label}
                  onClick={() => onRequestCloseJob(job)}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-button border border-danger-border bg-danger-bg px-3 text-small font-semibold text-danger-ink transition-colors hover:border-[var(--c-danger-600)] hover:bg-[var(--c-danger-600)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isRowPending ? (
                    <Loader2
                      className="h-4 w-4 shrink-0 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Archive className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{lifecycle.close.label}</span>
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
