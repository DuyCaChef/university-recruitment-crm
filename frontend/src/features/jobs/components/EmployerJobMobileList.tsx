import { useEffect, useRef, useState, type ReactElement } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  Archive,
  Briefcase,
  Eye,
  Loader2,
  MapPin,
  MoreHorizontal,
  Pencil,
  Send,
} from "lucide-react";
import { cn } from "@/shared/lib/cn";
import {
  EMPLOYMENT_TYPE_LABELS,
  evaluateJobLifecycleActions,
  formatJobSalaryRange,
} from "../constants/jobDisplay";
import type { EmployerJobItem } from "../types";
import { JobDeadlineInfo, JobStatusInline } from "./JobStatusIndicator";
import { LockedEditButton } from "./LockedEditButton";

interface MobileOverflowActionProps {
  job: EmployerJobItem;
  editPath: string;
  returnTo: string;
  showEdit: boolean;
  editLabel: string;
  editCanEdit: boolean;
  editLockReason: string | null;
  showClose: boolean;
  closeAllowed: boolean;
  closeReason: string | null;
  isRowPending: boolean;
  onRequestCloseJob: (job: EmployerJobItem) => void;
}

/**
 * Menu phụ trên thẻ mobile giúp giữ mỗi thẻ gọn 1 hàng hành động (2 nút chính + ⋯)
 * với đầy đủ vùng chạm 44×44px.
 */
function MobileOverflowAction({
  job,
  editPath,
  returnTo,
  showEdit,
  editLabel,
  editCanEdit,
  editLockReason,
  showClose,
  closeAllowed,
  closeReason,
  isRowPending,
  onRequestCloseJob,
}: MobileOverflowActionProps): ReactElement {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent): void => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  return (
    <div ref={wrapperRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        disabled={isRowPending}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Thêm thao tác cho tin ${job.title}`}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          "inline-flex h-11 w-11 items-center justify-center rounded-button border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-60",
          open
            ? "border-brand-500 bg-brand-50 text-brand-text"
            : "border-line-strong bg-surface text-ink-2 hover:border-brand-400 hover:bg-brand-50 hover:text-brand-text",
        )}
      >
        <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={`Thao tác thêm cho tin ${job.title}`}
          className="absolute bottom-[calc(100%+6px)] right-0 z-30 min-w-[196px] rounded-card border border-line bg-surface p-1.5 shadow-lg"
        >
          {showEdit &&
            (editCanEdit ? (
              <Link
                to={editPath}
                state={{ from: returnTo }}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex min-h-[44px] w-full items-center gap-2 rounded-button px-3 text-small font-semibold text-brand-text hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <Pencil className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{editLabel}</span>
              </Link>
            ) : (
              <div className="px-3 py-2 text-caption text-ink-2">
                <p className="font-semibold text-ink">
                  {editLabel} đang tạm khóa
                </p>
                {editLockReason && (
                  <p className="mt-0.5 leading-snug">{editLockReason}</p>
                )}
              </div>
            ))}

          {showClose && (
            <div>
              <button
                type="button"
                role="menuitem"
                disabled={!closeAllowed || isRowPending}
                onClick={() => {
                  setOpen(false);
                  onRequestCloseJob(job);
                }}
                className="flex min-h-[44px] w-full items-center gap-2 rounded-button px-3 text-left text-small font-semibold text-danger-ink hover:bg-danger-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Archive className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Đóng tin</span>
              </button>
              {!closeAllowed && closeReason && (
                <p className="px-3 pb-1.5 text-caption leading-snug text-ink-2">
                  {closeReason}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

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
 * Danh sách thẻ gọn trên Mobile (< 768px):
 * Chỉ giữ thông tin thiết yếu để quét nhanh và 1 hàng nút chính (tối thiểu 44×44px).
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
    <ul className="space-y-2.5 bg-canvas p-3 md:hidden">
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
        const hasSubmitPrimary = lifecycle.submit.visible;
        const showOverflowMenu = hasSubmitPrimary || lifecycle.close.visible;

        return (
          <li
            key={job.id}
            className="rounded-card border border-line bg-surface p-3.5 shadow-sm"
          >
            {/* Dòng 1: Tiêu đề + Trạng thái */}
            <div className="flex items-start justify-between gap-2.5">
              <Link
                to={detailPath}
                state={{ from: returnTo }}
                className="min-w-0 flex-1 text-body-lg font-semibold leading-snug text-ink hover:text-brand-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <span className="line-clamp-2">{job.title}</span>
              </Link>

              <JobStatusInline status={job.status} isExpired={job.isExpired} />
            </div>

            {/* Dòng 2: Loại hình & địa điểm gọn 1 dòng */}
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-ink-2">
              <span className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-brand-text">
                <Briefcase className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{EMPLOYMENT_TYPE_LABELS[job.employmentType]}</span>
              </span>
              {job.location && (
                <span className="inline-flex min-w-0 items-center gap-1 truncate">
                  <MapPin
                    className="h-3 w-3 shrink-0 text-ink-3"
                    aria-hidden="true"
                  />
                  <span className="truncate">{job.location}</span>
                </span>
              )}
            </div>

            {/* Dòng 3: Mức lương & Hạn nộp gọn trên 1 hàng */}
            <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-input border border-line bg-canvas px-3 py-2 text-caption">
              <div className="min-w-0">
                <p className="text-ink-2">Mức lương</p>
                <p className="mt-0.5 truncate text-small font-semibold tabular-nums text-ink">
                  {formatJobSalaryRange(job.salaryMin, job.salaryMax)}
                </p>
              </div>
              <div className="min-w-0 border-l border-line pl-2.5">
                <p className="text-ink-2">Hạn nộp</p>
                <div className="mt-0.5">
                  <JobDeadlineInfo
                    deadline={job.deadline}
                    status={job.status}
                    isExpired={job.isExpired}
                    todayVn={todayVn}
                  />
                </div>
              </div>
            </div>

            {job.status === "REJECTED" && job.rejectionReason && (
              <div className="mt-2.5 flex items-start gap-2 rounded-input border border-danger-border bg-danger-bg px-2.5 py-2 text-caption text-danger-ink">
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

            {/* Dòng 4: 1 hàng nút chính (2 nút + menu ⋯ khi có thao tác phụ) */}
            <div className="mt-3 flex items-center gap-2">
              <Link
                to={detailPath}
                state={{ from: returnTo }}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-button border border-line-strong bg-surface px-3 text-small font-semibold text-ink transition-colors hover:border-brand-500 hover:bg-brand-50 hover:text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Chi tiết</span>
              </Link>

              {hasSubmitPrimary ? (
                <button
                  type="button"
                  disabled={!lifecycle.submit.allowed || isRowPending}
                  title={lifecycle.submit.reason ?? lifecycle.submit.label}
                  onClick={() => onRequestSubmitJob(job)}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-button border border-brand-600 bg-brand-600 px-3 text-small font-semibold text-white shadow-sm transition-colors hover:bg-brand-solid-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:border-line disabled:bg-subtle disabled:text-ink-3"
                >
                  {isRowPending ? (
                    <Loader2
                      className="h-4 w-4 shrink-0 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    {lifecycle.submit.isResubmit ? "Gửi lại" : "Gửi duyệt"}
                  </span>
                </button>
              ) : editAccess.canEdit ? (
                <Link
                  to={editPath}
                  state={{ from: returnTo }}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-button border border-brand-200 bg-brand-50 px-3 text-small font-semibold text-brand-text transition-colors hover:border-brand-600 hover:bg-brand-600 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                >
                  <Pencil className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{editAccess.actionLabel}</span>
                </Link>
              ) : (
                <LockedEditButton
                  label={editAccess.actionLabel}
                  lockReason={editAccess.lockReason}
                  className="min-h-[44px] flex-1 justify-center px-3 text-small"
                  iconClassName="h-4 w-4 shrink-0"
                />
              )}

              {showOverflowMenu && (
                <MobileOverflowAction
                  job={job}
                  editPath={editPath}
                  returnTo={returnTo}
                  showEdit={hasSubmitPrimary}
                  editLabel={editAccess.actionLabel}
                  editCanEdit={editAccess.canEdit}
                  editLockReason={editAccess.lockReason}
                  showClose={lifecycle.close.visible}
                  closeAllowed={lifecycle.close.allowed}
                  closeReason={lifecycle.close.reason}
                  isRowPending={isRowPending}
                  onRequestCloseJob={onRequestCloseJob}
                />
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
