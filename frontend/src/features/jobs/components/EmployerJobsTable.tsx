import type { ReactElement } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Archive,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Eye,
  Loader2,
  Lock,
  Pencil,
  Send,
} from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/formatDate";
import {
  evaluateJobLifecycleActions,
  formatJobSalaryRange,
} from "../constants/jobDisplay";
import type {
  EmployerJobItem,
  EmployerJobSortBy,
  SortOrder,
} from "../types";
import {
  JobDeadlineInfo,
  JobEmploymentMeta,
  JobStatusInline,
} from "./JobStatusIndicator";

interface SortableHeaderProps {
  label: string;
  field: EmployerJobSortBy;
  sortBy: EmployerJobSortBy;
  sortOrder: SortOrder;
  onSort: (field: EmployerJobSortBy) => void;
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
          active ? "font-bold text-brand-text" : "text-brand-text",
        )}
      >
        <span>{label}</span>
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      </button>
    </th>
  );
}

export interface EmployerJobsTableProps {
  items: EmployerJobItem[];
  sortBy: EmployerJobSortBy;
  sortOrder: SortOrder;
  todayVn: string;
  returnTo: string;
  isCompanyApproved: boolean;
  isCompanyLoading: boolean;
  canUpdatePermission: boolean;
  pendingJobId?: string | null;
  onSort: (field: EmployerJobSortBy) => void;
  onRequestSubmitJob: (job: EmployerJobItem) => void;
  onRequestCloseJob: (job: EmployerJobItem) => void;
}

export function EmployerJobsTable({
  items,
  sortBy,
  sortOrder,
  todayVn,
  returnTo,
  isCompanyApproved,
  isCompanyLoading,
  canUpdatePermission,
  pendingJobId = null,
  onSort,
  onRequestSubmitJob,
  onRequestCloseJob,
}: EmployerJobsTableProps): ReactElement {
  const navigate = useNavigate();

  return (
    <div className="hidden overflow-x-auto md:block">
      <table className="w-full min-w-[760px] border-collapse text-left text-small">
        <thead>
          <tr className="sticky top-0 z-10 border-b border-brand-200 bg-brand-50 text-caption uppercase tracking-wider text-brand-text">
            <SortableHeader
              label="Tin tuyển dụng"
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
              <tr
                key={job.id}
                onClick={() =>
                  navigate(detailPath, { state: { from: returnTo } })
                }
                className="group min-h-[56px] cursor-pointer transition-colors hover:bg-brand-50"
              >
                {/* Cột 1: Tiêu đề, loại hình, kỹ năng, phản hồi từ chối */}
                <td className="max-w-[360px] px-5 py-4 align-top desktop:min-w-[300px]">
                  <div className="space-y-1.5">
                    <Link
                      to={detailPath}
                      state={{ from: returnTo }}
                      onClick={(event) => event.stopPropagation()}
                      className="line-clamp-2 text-body font-semibold text-ink transition-colors group-hover:text-brand-text group-hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                    >
                      {job.title}
                    </Link>

                    <JobEmploymentMeta
                      employmentType={job.employmentType}
                      workMode={job.workMode}
                      location={job.location}
                    />

                    {/* Trên Tablet (ẩn cột lương riêng), hiển thị gọn mức lương ngay dưới meta */}
                    <p className="text-caption font-semibold tabular-nums text-ink-2 desktop:hidden">
                      Lương: {formatJobSalaryRange(job.salaryMin, job.salaryMax)}
                    </p>

                    {visibleSkills.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {visibleSkills.map((skill) => (
                          <span
                            key={skill.id}
                            className="inline-flex max-w-[140px] items-center truncate whitespace-nowrap rounded-xs border border-line bg-canvas px-2 py-0.5 text-caption text-ink-2"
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
                      <p
                        className="flex items-start gap-1.5 rounded-xs border border-danger-border bg-danger-bg px-2.5 py-1.5 text-caption text-danger-ink"
                        title={job.rejectionReason}
                      >
                        <AlertCircle
                          className="mt-0.5 h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span className="line-clamp-1">
                          <strong className="font-semibold">Lý do từ chối:</strong>{" "}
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

                {/* Cột 3: Trạng thái (Inline Status Indicator) */}
                <td className="px-4 py-4 align-top">
                  <JobStatusInline
                    status={job.status}
                    isExpired={job.isExpired}
                  />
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

                {/* Cột 5: Thời gian cập nhật / tạo (Desktop) */}
                <td className="hidden whitespace-nowrap px-4 py-4 align-top text-caption tabular-nums text-ink-2 desktop:table-cell">
                  <p className="font-medium text-ink">
                    {formatDate(job.updatedAt)}
                  </p>
                  <p className="mt-0.5 text-ink-2">
                    Tạo {formatDate(job.createdAt)}
                  </p>
                </td>

                {/* Cột 6: Điều hướng Chi tiết / Chỉnh sửa + Thao tác vòng đời nhanh */}
                <td
                  className="whitespace-nowrap px-5 py-4 text-right align-top"
                  onClick={(event) => event.stopPropagation()}
                >
                  <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                    <Link
                      to={detailPath}
                      state={{ from: returnTo }}
                      aria-label={`Xem chi tiết tin ${job.title}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-button border border-line-strong bg-surface px-2.5 text-caption font-semibold text-ink transition-colors hover:border-brand-500 hover:bg-brand-50 hover:text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                    >
                      <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Chi tiết</span>
                    </Link>

                    {editAccess.canEdit ? (
                      <Link
                        to={editPath}
                        state={{ from: returnTo }}
                        aria-label={`${editAccess.actionLabel} tin ${job.title}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-button border border-brand-200 bg-brand-50 px-2.5 text-caption font-semibold text-brand-text transition-colors hover:border-brand-600 hover:bg-brand-600 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                      >
                        <Pencil
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{editAccess.actionLabel}</span>
                      </Link>
                    ) : (
                      <span
                        title={editAccess.lockReason ?? undefined}
                        aria-label={`${editAccess.actionLabel} đang khóa: ${editAccess.lockReason ?? ""}`}
                        className="inline-flex h-9 cursor-not-allowed items-center gap-1.5 rounded-button border border-line bg-subtle px-2.5 text-caption font-medium text-ink-3 opacity-75"
                      >
                        <Lock
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{editAccess.actionLabel}</span>
                      </span>
                    )}

                    {/* Thao tác nhanh Gửi duyệt / Gửi lại */}
                    {lifecycle.submit.visible && (
                      <button
                        type="button"
                        disabled={!lifecycle.submit.allowed || isRowPending}
                        title={
                          lifecycle.submit.reason ??
                          `${lifecycle.submit.label} tin "${job.title}"`
                        }
                        aria-label={`${lifecycle.submit.label} tin ${job.title}`}
                        onClick={() => onRequestSubmitJob(job)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-button border border-brand-600 bg-brand-600 px-2.5 text-caption font-semibold text-white shadow-sm transition-colors hover:bg-brand-solid-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:border-line disabled:bg-subtle disabled:text-ink-3"
                      >
                        {isRowPending ? (
                          <Loader2
                            className="h-3.5 w-3.5 shrink-0 animate-spin"
                            aria-hidden="true"
                          />
                        ) : lifecycle.submit.allowed ? (
                          <Send
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <Lock
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span>
                          {lifecycle.submit.isResubmit
                            ? "Gửi lại"
                            : "Gửi duyệt"}
                        </span>
                      </button>
                    )}

                    {/* Thao tác nhanh Đóng tin (PUBLISHED -> CLOSED, kể cả khi công ty SUSPENDED) */}
                    {lifecycle.close.visible && (
                      <button
                        type="button"
                        disabled={!lifecycle.close.allowed || isRowPending}
                        title={
                          lifecycle.close.reason ??
                          `Đóng tin tuyển dụng "${job.title}"`
                        }
                        aria-label={`Đóng tin tuyển dụng ${job.title}`}
                        onClick={() => onRequestCloseJob(job)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-button border border-danger-border bg-danger-bg px-2.5 text-caption font-semibold text-danger-ink transition-colors hover:border-danger-600 hover:bg-danger-600 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isRowPending ? (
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
