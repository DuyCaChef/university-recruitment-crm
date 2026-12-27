import type { ReactElement } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  Banknote,
  Building2,
  CheckCircle2,
  Eye,
  Loader2,
  Lock,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { formatDate } from "@/shared/lib/formatDate";
import { formatJobSalaryRange } from "../constants/jobDisplay";
import type { ApproveBlockReason, CareerCenterJobItem } from "../types";
import {
  JobDeadlineInfo,
  JobEmploymentMeta,
  JobStatusInline,
} from "./JobStatusIndicator";

const BLOCK_CHIP_LABELS: Record<ApproveBlockReason, string> = {
  COMPANY_NOT_ELIGIBLE: "DN chưa hợp lệ",
  DEADLINE_EXPIRED: "Quá hạn nộp",
  INVALID_CONTENT: "Nội dung lỗi",
};

export interface CareerCenterJobMobileListProps {
  items: CareerCenterJobItem[];
  todayVn: string;
  returnTo: string;
  canManageJobs: boolean;
  pendingJobId: string | null;
  onRequestApprove: (job: CareerCenterJobItem) => void;
  onRequestReject: (job: CareerCenterJobItem) => void;
  onRequestClose: (job: CareerCenterJobItem) => void;
}

/**
 * Danh sách thẻ trên Mobile (< 768px) cho hàng đợi duyệt tin Career Center:
 * Không cuộn ngang, các nút chạm tối thiểu 44×44px.
 */
export function CareerCenterJobMobileList({
  items,
  todayVn,
  returnTo,
  canManageJobs,
  pendingJobId,
  onRequestApprove,
  onRequestReject,
  onRequestClose,
}: CareerCenterJobMobileListProps): ReactElement {
  return (
    <ul className="space-y-3 bg-canvas p-3.5 md:hidden">
      {items.map((job) => {
        const detailPath = `/career-center/approvals/jobs/${job.id}`;
        const isPendingReview = job.status === "PENDING_APPROVAL";
        const isPublished = job.status === "PUBLISHED";
        const isCompanySuspended =
          job.company.verificationStatus === "SUSPENDED";
        const isResubmit = isPendingReview && Boolean(job.rejectionReason);
        const isRowBusy = pendingJobId === job.id;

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

            {isPendingReview && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {isResubmit && (
                  <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-pill border border-warning-border bg-warning-bg px-2 py-0.5 text-caption font-semibold text-warning-ink">
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>Gửi duyệt lại</span>
                  </span>
                )}
                {job.canApprove ? (
                  <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-pill border border-success-border bg-success-bg px-2 py-0.5 text-caption font-semibold text-success-ink">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    <span>Đủ điều kiện</span>
                  </span>
                ) : (
                  job.approveBlockReasons.map((reason) => (
                    <span
                      key={reason}
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded-pill border border-warning-border bg-warning-bg px-2 py-0.5 text-caption font-semibold text-warning-ink"
                    >
                      <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                      <span>{BLOCK_CHIP_LABELS[reason]}</span>
                    </span>
                  ))
                )}
              </div>
            )}

            {isPublished && isCompanySuspended && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-pill border border-danger-border bg-danger-bg px-2 py-0.5 text-caption font-semibold text-danger-ink">
                  <AlertCircle className="h-3 w-3" aria-hidden="true" />
                  <span>DN tạm ngưng</span>
                </span>
              </div>
            )}

            <p className="mt-2.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-caption text-ink-2">
              <Building2
                className="h-3.5 w-3.5 shrink-0 text-brand-600"
                aria-hidden="true"
              />
              <span className="font-semibold text-ink">{job.company.name}</span>
              {job.company.taxCode && (
                <span className="font-mono text-ink-3">
                  • MST {job.company.taxCode}
                </span>
              )}
            </p>

            <div className="mt-2">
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

            <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-caption tabular-nums text-ink-3">
              <span>Cập nhật {formatDate(job.updatedAt)}</span>
              <span>
                {job.reviewedAt
                  ? `Duyệt ${formatDate(job.reviewedAt)}`
                  : `Tạo ${formatDate(job.createdAt)}`}
              </span>
            </div>

            <div className="mt-3 space-y-2">
              <Link
                to={detailPath}
                state={{ from: returnTo }}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-button border border-line-strong bg-surface px-3 text-small font-semibold text-ink transition-colors hover:border-brand-500 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{isPendingReview ? "Xem & xét duyệt" : "Xem chi tiết"}</span>
              </Link>

              {isPendingReview && canManageJobs && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!job.canApprove || isRowBusy}
                    onClick={() => onRequestApprove(job)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-button border border-[var(--c-sage-600)] bg-[var(--c-sage-600)] px-3 text-small font-semibold text-white shadow-xs transition-colors hover:border-[var(--c-sage-700)] hover:bg-[var(--c-sage-700)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:border-line disabled:bg-subtle disabled:text-ink-3"
                  >
                    {isRowBusy ? (
                      <Loader2
                        className="h-4 w-4 shrink-0 animate-spin"
                        aria-hidden="true"
                      />
                    ) : job.canApprove ? (
                      <CheckCircle2
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>Phê duyệt</span>
                  </button>

                  <button
                    type="button"
                    disabled={isRowBusy}
                    onClick={() => onRequestReject(job)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-button border border-danger-border bg-danger-bg px-3 text-small font-semibold text-danger-ink transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isRowBusy ? (
                      <Loader2
                        className="h-4 w-4 shrink-0 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <XCircle
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <span>Từ chối</span>
                  </button>
                </div>
              )}

              {isPublished && canManageJobs && (
                <button
                  type="button"
                  disabled={isRowBusy}
                  onClick={() => onRequestClose(job)}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-button border border-danger-border bg-danger-bg px-3 text-small font-semibold text-danger-ink transition-colors hover:border-[var(--c-danger-600)] hover:bg-[var(--c-danger-600)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isRowBusy ? (
                    <Loader2
                      className="h-4 w-4 shrink-0 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Archive className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>Đóng tin tuyển dụng</span>
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
