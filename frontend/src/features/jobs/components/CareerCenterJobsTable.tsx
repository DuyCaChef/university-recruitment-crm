import type { ReactElement } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Building2,
  CheckCircle2,
  Eye,
  Loader2,
  Lock,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/formatDate";
import { formatJobSalaryRange } from "../constants/jobDisplay";
import type {
  ApproveBlockReason,
  CareerCenterJobItem,
  CareerCenterJobSortBy,
  SortOrder,
} from "../types";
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

interface SortableHeaderProps {
  label: string;
  field: CareerCenterJobSortBy;
  sortBy: CareerCenterJobSortBy;
  sortOrder: SortOrder;
  onSort: (field: CareerCenterJobSortBy) => void;
  className?: string;
}

function SortableHeader({
  label,
  field,
  sortBy,
  sortOrder,
  onSort,
  className,
}: SortableHeaderProps): ReactElement {
  const active = sortBy === field;
  const Icon = !active
    ? ArrowUpDown
    : sortOrder === "asc"
      ? ArrowUp
      : ArrowDown;

  return (
    <th
      scope="col"
      aria-sort={
        active ? (sortOrder === "asc" ? "ascending" : "descending") : "none"
      }
      className={cn("px-4 py-3 font-semibold", className)}
    >
      <button
        type="button"
        onClick={() => onSort(field)}
        className={cn(
          "inline-flex items-center gap-1 rounded-xs uppercase tracking-wider transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
          active ? "text-brand-700" : "text-ink-3",
        )}
      >
        <span>{label}</span>
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      </button>
    </th>
  );
}

export interface CareerCenterJobsTableProps {
  items: CareerCenterJobItem[];
  sortBy: CareerCenterJobSortBy;
  sortOrder: SortOrder;
  todayVn: string;
  returnTo: string;
  canManageJobs: boolean;
  pendingJobId: string | null;
  onSort: (field: CareerCenterJobSortBy) => void;
  onRequestApprove: (job: CareerCenterJobItem) => void;
  onRequestReject: (job: CareerCenterJobItem) => void;
  onRequestClose: (job: CareerCenterJobItem) => void;
}

export function CareerCenterJobsTable({
  items,
  sortBy,
  sortOrder,
  todayVn,
  returnTo,
  canManageJobs,
  pendingJobId,
  onSort,
  onRequestApprove,
  onRequestReject,
  onRequestClose,
}: CareerCenterJobsTableProps): ReactElement {
  const navigate = useNavigate();

  return (
    <div className="hidden overflow-x-auto md:block">
      <table className="w-full min-w-[780px] border-collapse text-left text-small">
        <thead>
          <tr className="sticky top-0 z-10 border-b border-brand-200 bg-brand-50 text-caption uppercase tracking-wider text-brand-800">
            <SortableHeader
              label="Tin tuyển dụng & Doanh nghiệp"
              field="title"
              sortBy={sortBy}
              sortOrder={sortOrder}
              onSort={onSort}
              className="px-5"
            />
            <th
              scope="col"
              className="hidden px-4 py-3 font-semibold desktop:table-cell"
            >
              Mức lương
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              Trạng thái
            </th>
            <SortableHeader
              label="Hạn nộp"
              field="deadline"
              sortBy={sortBy}
              sortOrder={sortOrder}
              onSort={onSort}
            />
            <SortableHeader
              label="Cập nhật"
              field="updatedAt"
              sortBy={sortBy}
              sortOrder={sortOrder}
              onSort={onSort}
              className="hidden desktop:table-cell"
            />
            <th scope="col" className="px-5 py-3 text-right font-semibold">
              Thao tác
            </th>
          </tr>
        </thead>

        <tbody className="divide-y divide-line">
          {items.map((job) => {
            const detailPath = `/career-center/approvals/jobs/${job.id}`;
            const isPendingReview = job.status === "PENDING_APPROVAL";
            const isPublished = job.status === "PUBLISHED";
            const isCompanySuspended =
              job.company.verificationStatus === "SUSPENDED";
            const isResubmit = isPendingReview && Boolean(job.rejectionReason);
            const isRowBusy = pendingJobId === job.id;

            return (
              <tr
                key={job.id}
                onClick={() =>
                  navigate(detailPath, { state: { from: returnTo } })
                }
                className="group min-h-[60px] cursor-pointer transition-colors hover:bg-brand-50"
              >
                {/* Cột 1: Tiêu đề, Resubmit, Doanh nghiệp, MST, Meta */}
                <td className="max-w-[380px] px-5 py-4 align-top desktop:min-w-[320px]">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-start gap-2">
                      <Link
                        to={detailPath}
                        state={{ from: returnTo }}
                        onClick={(event) => event.stopPropagation()}
                        className="line-clamp-2 text-body font-semibold text-ink transition-colors group-hover:text-brand-text group-hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                      >
                        {job.title}
                      </Link>
                      {isResubmit && (
                        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-pill border border-warning-border bg-warning-bg px-2 py-0.5 text-caption font-semibold text-warning-ink">
                          <RotateCcw className="h-3 w-3" aria-hidden="true" />
                          <span>Gửi duyệt lại</span>
                        </span>
                      )}
                    </div>

                    <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-caption text-ink-2">
                      <Building2
                        className="h-3.5 w-3.5 shrink-0 text-brand-600"
                        aria-hidden="true"
                      />
                      <span className="font-semibold text-ink">
                        {job.company.name}
                      </span>
                      {job.company.taxCode && (
                        <span className="font-mono text-ink-3">
                          • MST {job.company.taxCode}
                        </span>
                      )}
                    </p>

                    <JobEmploymentMeta
                      employmentType={job.employmentType}
                      workMode={job.workMode}
                      location={job.location}
                    />

                    <p className="text-caption font-semibold tabular-nums text-ink-2 desktop:hidden">
                      Lương: {formatJobSalaryRange(job.salaryMin, job.salaryMax)}
                    </p>

                    {job.status === "REJECTED" && job.rejectionReason && (
                      <p
                        className="flex items-start gap-1.5 rounded-xs border border-danger-border bg-danger-bg px-2.5 py-1.5 text-caption text-danger-ink"
                        title={job.rejectionReason}
                      >
                        <AlertCircle
                          className="mt-0.5 h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span className="line-clamp-1">
                          {job.rejectionReason}
                        </span>
                      </p>
                    )}
                  </div>
                </td>

                {/* Cột 2: Mức lương (Desktop) */}
                <td className="hidden whitespace-nowrap px-4 py-4 align-top font-medium tabular-nums text-ink desktop:table-cell">
                  {formatJobSalaryRange(job.salaryMin, job.salaryMax)}
                </td>

                {/* Cột 3: Trạng thái + Điều kiện duyệt */}
                <td className="px-4 py-4 align-top">
                  <div className="space-y-1.5">
                    <JobStatusInline
                      status={job.status}
                      isExpired={job.isExpired}
                    />

                    {isPendingReview && job.canApprove && (
                      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-pill border border-success-border bg-success-bg px-2 py-0.5 text-caption font-semibold text-success-ink">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        <span>Đủ điều kiện</span>
                      </span>
                    )}

                    {isPendingReview &&
                      !job.canApprove &&
                      job.approveBlockReasons.map((reason) => (
                        <span
                          key={reason}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-pill border border-warning-border bg-warning-bg px-2 py-0.5 text-caption font-semibold text-warning-ink"
                        >
                          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          <span>{BLOCK_CHIP_LABELS[reason]}</span>
                        </span>
                      ))}

                    {isPublished && isCompanySuspended && (
                      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-pill border border-danger-border bg-danger-bg px-2 py-0.5 text-caption font-semibold text-danger-ink">
                        <AlertCircle className="h-3 w-3" aria-hidden="true" />
                        <span>DN tạm ngưng</span>
                      </span>
                    )}
                  </div>
                </td>

                {/* Cột 4: Hạn nộp */}
                <td className="px-4 py-4 align-top">
                  <JobDeadlineInfo
                    deadline={job.deadline}
                    status={job.status}
                    isExpired={job.isExpired}
                    todayVn={todayVn}
                  />
                </td>

                {/* Cột 5: Thời gian cập nhật / duyệt (Desktop) */}
                <td className="hidden whitespace-nowrap px-4 py-4 align-top text-caption tabular-nums text-ink-2 desktop:table-cell">
                  <p className="font-medium text-ink">
                    {formatDate(job.updatedAt)}
                  </p>
                  <p className="mt-0.5 text-ink-3">
                    {job.reviewedAt
                      ? `Duyệt ${formatDate(job.reviewedAt)}`
                      : `Tạo ${formatDate(job.createdAt)}`}
                  </p>
                </td>

                {/* Cột 6: Xem & duyệt + Phê duyệt / Từ chối nhanh */}
                <td
                  className="whitespace-nowrap px-5 py-4 text-right align-top"
                  onClick={(event) => event.stopPropagation()}
                >
                  <div className="inline-flex items-center justify-end gap-1.5">
                    <Link
                      to={detailPath}
                      state={{ from: returnTo }}
                      aria-label={`Xem chi tiết và xét duyệt tin ${job.title}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-button border border-line-strong bg-surface px-2.5 text-caption font-semibold text-ink transition-colors hover:border-brand-500 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                    >
                      <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{isPendingReview ? "Xem & duyệt" : "Chi tiết"}</span>
                    </Link>

                    {isPendingReview && canManageJobs && (
                      <>
                        <button
                          type="button"
                          disabled={!job.canApprove || isRowBusy}
                          aria-label={`Phê duyệt tin ${job.title}`}
                          title={
                            job.canApprove
                              ? "Phê duyệt & đăng công khai (empty body)"
                              : `Chặn duyệt: ${job.approveBlockReasons.map((r) => BLOCK_CHIP_LABELS[r]).join(", ")}`
                          }
                          onClick={() => onRequestApprove(job)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-button border border-[var(--c-sage-600)] bg-[var(--c-sage-600)] text-white shadow-xs transition-colors hover:border-[var(--c-sage-700)] hover:bg-[var(--c-sage-700)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:border-line disabled:bg-subtle disabled:text-ink-3"
                        >
                          {isRowBusy ? (
                            <Loader2
                              className="h-4 w-4 animate-spin"
                              aria-hidden="true"
                            />
                          ) : job.canApprove ? (
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Lock className="h-4 w-4" aria-hidden="true" />
                          )}
                        </button>

                        <button
                          type="button"
                          disabled={isRowBusy}
                          aria-label={`Từ chối tin ${job.title}`}
                          title="Từ chối kèm lý do (vẫn mở với tin quá hạn / công ty tạm ngưng)"
                          onClick={() => onRequestReject(job)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-button border border-danger-border bg-danger-bg text-danger-ink transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {isRowBusy ? (
                            <Loader2
                              className="h-4 w-4 animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <XCircle className="h-4 w-4" aria-hidden="true" />
                          )}
                        </button>
                      </>
                    )}

                    {isPublished && canManageJobs && (
                      <button
                        type="button"
                        disabled={isRowBusy}
                        aria-label={`Đóng tin tuyển dụng ${job.title}`}
                        title="Đóng tin đang đăng (hỗ trợ nhập lý do tùy chọn)"
                        onClick={() => onRequestClose(job)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-button border border-danger-border bg-danger-bg px-2.5 text-caption font-semibold text-danger-ink transition-colors hover:border-[var(--c-danger-600)] hover:bg-[var(--c-danger-600)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isRowBusy ? (
                          <Loader2
                            className="h-3.5 w-3.5 shrink-0 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <Archive
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span>Đóng tin</span>
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
