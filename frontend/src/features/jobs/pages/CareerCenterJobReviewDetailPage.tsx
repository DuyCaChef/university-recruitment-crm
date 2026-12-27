import { useEffect, useState, type ReactElement } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  ArrowLeft,
  Banknote,
  Briefcase,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  History,
  Info,
  Laptop,
  ListChecks,
  Loader2,
  Lock,
  Mail,
  MapPin,
  PencilLine,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserRound,
  XCircle,
} from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { usePermission } from "@/shared/hooks/usePermission";
import { cn } from "@/shared/lib/cn";
import { extractApiErrorMessage } from "@/shared/lib/apiError";
import { formatDateTime } from "@/shared/lib/formatDate";
import { CAREER_CENTER_JOB_QUERY_KEYS } from "../api/queryKeys";
import {
  ApproveCareerCenterJobDialog,
  CloseCareerCenterJobDialog,
  RejectCareerCenterJobDialog,
} from "../components/CareerCenterJobReviewDialogs";
import { FormattedJobDescription } from "../components/JobDossierContent";
import {
  JobLifecycleFeedbackBanner,
  type JobLifecycleFeedbackState,
} from "../components/JobLifecycleFeedbackBanner";
import {
  JobDeadlineInfo,
  JobStatusHeroBadge,
  JobStatusInline,
} from "../components/JobStatusIndicator";
import {
  EMPLOYMENT_TYPE_LABELS,
  formatJobSalaryRange,
  getSkillLevelBadgeClass,
  getTodayVnDateString,
  WORK_MODE_LABELS,
} from "../constants/jobDisplay";
import {
  useApproveCareerCenterJob,
  useCareerCenterJobDetail,
  useCloseCareerCenterJob,
  useRejectCareerCenterJob,
} from "../hooks/useCareerCenterJobs";
import type {
  ApproveBlockReason,
  CompanyRelationshipStatus,
  CompanyVerificationStatus,
  JobActivityHistoryItem,
} from "../types";

interface ReviewLocationState {
  from?: string;
}

const VERIFICATION_STATUS_META: Record<
  CompanyVerificationStatus,
  { label: string; className: string }
> = {
  APPROVED: {
    label: "Đã xác thực",
    className: "border-success-border bg-success-bg text-success-ink",
  },
  PENDING: {
    label: "Chờ xác thực",
    className: "border-warning-border bg-warning-bg text-warning-ink",
  },
  REJECTED: {
    label: "Bị từ chối",
    className: "border-danger-border bg-danger-bg text-danger-ink",
  },
  SUSPENDED: {
    label: "Tạm ngưng",
    className: "border-danger-border bg-danger-bg text-danger-ink",
  },
};

const RELATIONSHIP_STATUS_LABELS: Record<CompanyRelationshipStatus, string> = {
  NEW: "Mới tiếp nhận",
  POTENTIAL: "Tiềm năng",
  ACTIVE: "Đang hợp tác",
  PARTNER: "Đối tác",
  INACTIVE: "Tạm ngưng hợp tác",
};

const CLOSED_BY_ROLE_LABELS: Record<string, string> = {
  CAREER_CENTER: "Trung tâm Hướng nghiệp AGU",
  EMPLOYER: "Doanh nghiệp",
  SYSTEM: "Hệ thống tự động",
};

const ACTIVITY_ACTION_META: Record<
  string,
  { label: string; badgeClass: string; icon: typeof History }
> = {
  CREATE_JOB: {
    label: "Tạo bản nháp tin tuyển dụng",
    badgeClass: "border-line bg-canvas text-ink-2",
    icon: FileText,
  },
  UPDATE_JOB: {
    label: "Cập nhật nội dung tin",
    badgeClass: "border-info-border bg-info-bg text-info-ink",
    icon: PencilLine,
  },
  SUBMIT_JOB: {
    label: "Gửi xét duyệt lần đầu",
    badgeClass: "border-warning-border bg-warning-bg text-warning-ink",
    icon: Send,
  },
  RESUBMIT_JOB: {
    label: "Gửi duyệt lại sau chỉnh sửa",
    badgeClass: "border-warning-border bg-warning-bg text-warning-ink",
    icon: RotateCcw,
  },
  APPROVE_JOB: {
    label: "Phê duyệt & đăng công khai",
    badgeClass: "border-success-border bg-success-bg text-success-ink",
    icon: CheckCircle2,
  },
  REJECT_JOB: {
    label: "Từ chối tin tuyển dụng",
    badgeClass: "border-danger-border bg-danger-bg text-danger-ink",
    icon: XCircle,
  },
  CLOSE_JOB: {
    label: "Đóng tin thủ công",
    badgeClass: "border-line-strong bg-subtle text-ink",
    icon: Archive,
  },
  AUTO_CLOSE_EXPIRED_JOB: {
    label: "Hệ thống tự đóng tin hết hạn",
    badgeClass: "border-warning-border bg-warning-bg text-warning-ink",
    icon: Clock,
  },
};

function getActivityMeta(entry: JobActivityHistoryItem) {
  return (
    ACTIVITY_ACTION_META[entry.action] ?? {
      label: entry.action,
      badgeClass: "border-line bg-canvas text-ink-2",
      icon: History,
    }
  );
}

const BLOCK_REASON_MESSAGES: Record<ApproveBlockReason, string> = {
  COMPANY_NOT_ELIGIBLE:
    "Doanh nghiệp không còn ở trạng thái Đã xác thực (APPROVED).",
  DEADLINE_EXPIRED:
    "Hạn nộp hồ sơ đã qua so với ngày hiện tại (giờ Việt Nam UTC+7).",
  INVALID_CONTENT:
    "Nội dung lõi (tiêu đề, mô tả hoặc khoảng lương) chưa hợp lệ.",
};

/**
 * CareerCenterJobReviewDetailPage — Bàn thẩm định chi tiết & xét duyệt tin tuyển dụng
 * dành cho cán bộ Career Center AGU (/career-center/approvals/jobs/:jobId).
 * - Bố cục 2 cột bất đối xứng 8 / 4 (cột phải sticky).
 * - Approve gửi empty body (tuân thủ EmptyBodyPipe) và bị chặn nếu !canApprove.
 * - Reject bắt buộc lý do sau trim (1–2.000 ký tự) và KHÔNG bị khóa khi quá hạn hoặc công ty SUSPENDED.
 */
export default function CareerCenterJobReviewDetailPage(): ReactElement {
  const { jobId } = useParams<{ jobId: string }>();
  const location = useLocation();
  const queryClient = useQueryClient();

  const routeState = location.state as ReviewLocationState | null;
  const backTo =
    routeState?.from &&
    routeState.from.startsWith("/career-center/approvals/jobs")
      ? routeState.from
      : "/career-center/approvals/jobs";

  const [approveOpen, setApproveOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<JobLifecycleFeedbackState | null>(
    null,
  );

  const canManageJobs = usePermission("JOB_APPROVE");
  const jobQuery = useCareerCenterJobDetail(jobId);
  const approveMutation = useApproveCareerCenterJob();
  const rejectMutation = useRejectCareerCenterJob();
  const closeMutation = useCloseCareerCenterJob();
  const todayVn = getTodayVnDateString();

  useEffect(() => {
    const title = jobQuery.data?.title;
    if (!title) return;

    const previousTitle = document.title;
    document.title = `Xét duyệt • ${title}`;
    return () => {
      document.title = previousTitle;
    };
  }, [jobQuery.data?.title]);

  if (jobQuery.isPending) {
    return (
      <div
        role="status"
        aria-label="Đang tải chi tiết tin tuyển dụng cần xét duyệt"
        className="mx-auto max-w-7xl space-y-5"
      >
        <div className="h-32 animate-pulse rounded-panel border border-line bg-surface" />
        <div className="grid grid-cols-1 gap-5 desktop:grid-cols-12">
          <div className="space-y-5 desktop:col-span-8">
            <div className="h-44 animate-pulse rounded-panel border border-line bg-surface" />
            <div className="h-96 animate-pulse rounded-panel border border-line bg-surface" />
          </div>
          <div className="space-y-5 desktop:col-span-4">
            <div className="h-64 animate-pulse rounded-panel border border-line bg-surface" />
            <div className="h-72 animate-pulse rounded-panel border border-line bg-surface" />
          </div>
        </div>
      </div>
    );
  }

  if (jobQuery.isError || !jobQuery.data) {
    const isForbidden =
      isAxiosError(jobQuery.error) && jobQuery.error.response?.status === 403;

    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Link
          to={backTo}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-button border border-line-strong bg-surface px-3.5 text-small font-semibold text-ink transition-colors hover:border-brand-500 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Quay lại hàng đợi duyệt tin</span>
        </Link>

        {isForbidden ? (
          <section className="flex flex-col items-center gap-3 rounded-panel border border-danger-border bg-surface px-6 py-12 text-center shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-card border border-danger-border bg-danger-bg text-danger-ink">
              <ShieldAlert className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="text-h3 text-ink">
              Không có quyền xét duyệt tin tuyển dụng
            </h1>
            <p className="max-w-md text-small text-ink-2">
              {extractApiErrorMessage(
                jobQuery.error,
                "Chỉ tài khoản Career Center có quyền JOB_APPROVE mới được truy cập trang thẩm định tin tuyển dụng.",
              )}
            </p>
          </section>
        ) : (
          <div className="space-y-3">
            <Alert variant="danger" title="Không thể tải tin tuyển dụng">
              {extractApiErrorMessage(
                jobQuery.error,
                "Không tìm thấy tin tuyển dụng hoặc đã xảy ra lỗi kết nối máy chủ.",
              )}
            </Alert>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void jobQuery.refetch()}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Thử tải lại</span>
            </Button>
          </div>
        )}
      </div>
    );
  }

  const job = jobQuery.data;
  const isPendingReview = job.status === "PENDING_APPROVAL";
  const isPublished = job.status === "PUBLISHED";
  const isCompanySuspended = job.company.verificationStatus === "SUSPENDED";
  const isResubmit = isPendingReview && Boolean(job.rejectionReason);
  const canApproveNow = isPendingReview && job.canApprove && canManageJobs;
  // Nghiệp vụ bắt buộc: Backend vẫn cho Reject tin quá hạn hoặc công ty SUSPENDED
  const canRejectNow = isPendingReview && canManageJobs;
  const canCloseNow = isPublished && canManageJobs;
  const isAnyMutationPending =
    approveMutation.isPending ||
    rejectMutation.isPending ||
    closeMutation.isPending;

  const companyMeta = VERIFICATION_STATUS_META[job.company.verificationStatus];
  const blockSet = new Set(job.approveBlockReasons);
  const closureInfo = job.closureInfo ?? null;
  const activityHistory = job.activityHistory ?? [];
  const relationshipLabel = job.company.relationshipStatus
    ? RELATIONSHIP_STATUS_LABELS[job.company.relationshipStatus]
    : undefined;

  const eligibilityChecks = [
    {
      id: "company",
      label: "Doanh nghiệp đạt trạng thái Đã xác thực (APPROVED)",
      ok: !blockSet.has("COMPANY_NOT_ELIGIBLE"),
      detail: blockSet.has("COMPANY_NOT_ELIGIBLE")
        ? `Hiện tại: ${companyMeta.label}`
        : "Đủ điều kiện pháp nhân",
    },
    {
      id: "deadline",
      label: "Hạn nộp còn hiệu lực hoặc Tuyển liên tục (UTC+7)",
      ok: !blockSet.has("DEADLINE_EXPIRED"),
      detail: blockSet.has("DEADLINE_EXPIRED")
        ? "Hạn nộp đã qua — cần từ chối để doanh nghiệp gia hạn"
        : job.deadline
          ? "Hạn nộp hợp lệ"
          : "Không giới hạn hạn nộp",
    },
    {
      id: "content",
      label: "Nội dung lõi & khoảng lương hợp lệ",
      ok: !blockSet.has("INVALID_CONTENT"),
      detail: blockSet.has("INVALID_CONTENT")
        ? "Thiếu tiêu đề/mô tả hoặc khoảng lương sai quy tắc"
        : "Đầy đủ dữ liệu bắt buộc",
    },
  ] as const;

  const keyFacts = [
    {
      label: "Loại hình",
      value: EMPLOYMENT_TYPE_LABELS[job.employmentType],
      icon: Briefcase,
    },
    {
      label: "Hình thức làm việc",
      value: job.workMode ? WORK_MODE_LABELS[job.workMode] : "Chưa chỉ định",
      icon: Laptop,
    },
    {
      label: "Địa điểm làm việc",
      value: job.location || "Chưa xác định",
      icon: MapPin,
    },
    {
      label: "Mức lương",
      value: formatJobSalaryRange(job.salaryMin, job.salaryMax),
      icon: Banknote,
    },
    {
      label: "Hạn nộp hồ sơ",
      value: (
        <JobDeadlineInfo
          deadline={job.deadline}
          status={job.status}
          isExpired={job.isExpired}
          todayVn={todayVn}
        />
      ),
      icon: CalendarClock,
    },
    {
      label: "Kỹ năng yêu cầu",
      value:
        job.skills.length > 0
          ? `${job.skills.length} kỹ năng`
          : "Chưa khai báo",
      icon: ListChecks,
    },
  ] as const;

  const handleConfirmApprove = (): void => {
    setDialogError(null);
    setFeedback(null);
    const attemptedStatus = job.status;

    approveMutation.mutate(job.id, {
      onSuccess: (updatedJob) => {
        setApproveOpen(false);
        setFeedback({
          kind: "success",
          action: "approve",
          jobTitle: updatedJob.title,
          previousStatus: attemptedStatus,
          nextStatus: updatedJob.status,
          message: `Đã phê duyệt tin “${updatedJob.title}”. Tin đã chuyển thẳng sang trạng thái Đang tuyển và hiển thị công khai cho sinh viên AGU.`,
          nextStepHint:
            "Lý do từ chối cũ (nếu có) đã được xóa khỏi bản tin hiện hành và thông báo đã gửi tới doanh nghiệp.",
        });
      },
      onError: (error) => {
        const errStatus = isAxiosError(error)
          ? error.response?.status
          : undefined;
        const message = extractApiErrorMessage(
          error,
          "Không thể phê duyệt tin tuyển dụng. Vui lòng đồng bộ lại và thử lại.",
        );

        if (errStatus === 409) {
          setApproveOpen(false);
          setFeedback({
            kind: "conflict",
            action: "approve",
            jobTitle: job.title,
            attemptedFromStatus: attemptedStatus,
            message,
          });
          void jobQuery.refetch();
          void queryClient.invalidateQueries({
            queryKey: CAREER_CENTER_JOB_QUERY_KEYS.lists(),
          });
          return;
        }

        setDialogError(message);
      },
    });
  };

  const handleConfirmReject = (trimmedReason: string): void => {
    setDialogError(null);
    setFeedback(null);
    const attemptedStatus = job.status;

    rejectMutation.mutate(
      { jobId: job.id, payload: { rejectionReason: trimmedReason } },
      {
        onSuccess: (updatedJob) => {
          setRejectOpen(false);
          setFeedback({
            kind: "success",
            action: "reject",
            jobTitle: updatedJob.title,
            previousStatus: attemptedStatus,
            nextStatus: updatedJob.status,
            message: `Đã từ chối tin “${updatedJob.title}” và lưu lý do phản hồi cho doanh nghiệp.`,
            nextStepHint:
              "Doanh nghiệp sẽ nhận được thông báo để chỉnh sửa theo góp ý và gửi duyệt lại khi sẵn sàng.",
          });
        },
        onError: (error) => {
          const errStatus = isAxiosError(error)
            ? error.response?.status
            : undefined;
          const message = extractApiErrorMessage(
            error,
            "Không thể từ chối tin tuyển dụng. Vui lòng thử lại.",
          );

          if (errStatus === 409) {
            setRejectOpen(false);
            setFeedback({
              kind: "conflict",
              action: "reject",
              jobTitle: job.title,
              attemptedFromStatus: attemptedStatus,
              message,
            });
            void jobQuery.refetch();
            void queryClient.invalidateQueries({
              queryKey: CAREER_CENTER_JOB_QUERY_KEYS.lists(),
            });
            return;
          }

          setDialogError(message);
        },
      },
    );
  };

  const handleConfirmClose = (optionalReason: string | null): void => {
    setDialogError(null);
    setFeedback(null);
    const attemptedStatus = job.status;

    closeMutation.mutate(
      {
        jobId: job.id,
        payload: optionalReason ? { reason: optionalReason } : undefined,
      },
      {
        onSuccess: (closedJob) => {
          setCloseOpen(false);
          setFeedback({
            kind: "success",
            action: "close",
            jobTitle: closedJob.title,
            previousStatus: attemptedStatus,
            nextStatus: closedJob.status,
            message: `Đã đóng tin tuyển dụng “${closedJob.title}” thành công. Tin đã ngừng hiển thị công khai và dừng nhận hồ sơ mới.`,
            nextStepHint: optionalReason
              ? "Lý do đóng tin đã được lưu nhật ký kiểm toán và gửi thông báo tới doanh nghiệp."
              : "Đã ghi nhật ký kiểm toán và thông báo tới doanh nghiệp. Phiên bản hiện tại không hỗ trợ mở lại tin đã đóng.",
          });
        },
        onError: (error) => {
          const errStatus = isAxiosError(error)
            ? error.response?.status
            : undefined;
          const message = extractApiErrorMessage(
            error,
            "Không thể đóng tin tuyển dụng. Vui lòng đồng bộ lại trang.",
          );

          if (errStatus === 409) {
            setCloseOpen(false);
            setFeedback({
              kind: "conflict",
              action: "close",
              jobTitle: job.title,
              attemptedFromStatus: attemptedStatus,
              message,
            });
            void jobQuery.refetch();
            void queryClient.invalidateQueries({
              queryKey: CAREER_CENTER_JOB_QUERY_KEYS.lists(),
            });
            return;
          }

          setDialogError(message);
        },
      },
    );
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      {/* Header Bàn thẩm định tinh gọn */}
      <header className="rounded-panel border border-line bg-surface p-5 shadow-sm md:p-6">
        <div className="flex flex-col gap-4 desktop:flex-row desktop:items-center desktop:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <Link
              to={backTo}
              aria-label="Quay lại hàng đợi duyệt tin tuyển dụng"
              title="Quay lại hàng đợi duyệt tin"
              className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-button border border-line-strong bg-canvas text-ink transition-colors hover:border-brand-500 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>

            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-pill border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-caption font-semibold text-brand-700">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Thẩm định tin tuyển dụng</span>
                </span>
                <JobStatusHeroBadge status={job.status} />
                {isResubmit && (
                  <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-pill border border-warning-border bg-warning-bg px-2.5 py-0.5 text-caption font-semibold text-warning-ink">
                    <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>Gửi duyệt lại</span>
                  </span>
                )}
                {job.isExpired && (
                  <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-pill border border-warning-border bg-warning-bg px-2.5 py-0.5 text-caption font-semibold text-warning-ink">
                    <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>Quá hạn nộp</span>
                  </span>
                )}
              </div>

              <h1 className="text-h1 text-ink">{job.title}</h1>

              <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-small text-ink-2">
                <span className="font-semibold text-ink">
                  {job.company.name}
                </span>
                {job.company.taxCode && (
                  <span className="font-mono text-caption text-ink-3">
                    • MST {job.company.taxCode}
                  </span>
                )}
                <span className="text-ink-3">
                  • Cập nhật {formatDateTime(job.updatedAt)}
                </span>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="bg-surface"
              disabled={isAnyMutationPending}
              isLoading={jobQuery.isFetching && !jobQuery.isPending}
              onClick={() => void jobQuery.refetch()}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Làm mới</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Banner phản hồi thành công / thất bại / xung đột 409 */}
      <JobLifecycleFeedbackBanner
        feedback={feedback}
        syncedCurrentStatus={job.status}
        isSyncing={jobQuery.isFetching}
        onSyncNow={() => void jobQuery.refetch()}
        onDismiss={() => setFeedback(null)}
      />

      {/* Bố cục chính 2 cột bất đối xứng 8 / 4 */}
      <div className="grid grid-cols-1 gap-5 desktop:grid-cols-12">
        {/* CỘT TRÁI (8/12): Nội dung kiểm duyệt */}
        <div className="min-w-0 space-y-5 desktop:col-span-8">
          {/* Banner thông tin đóng tin & lý do đóng (khi CLOSED) */}
          {job.status === "CLOSED" && (
            <section
              aria-labelledby="closed-job-summary-heading"
              className="rounded-panel border border-line-strong bg-surface p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-card border border-line-strong bg-subtle text-ink">
                    <Archive className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2
                        id="closed-job-summary-heading"
                        className="text-body-lg font-bold text-ink"
                      >
                        Thông tin đóng tin tuyển dụng
                      </h2>
                      {closureInfo && (
                        <span className="inline-flex items-center whitespace-nowrap rounded-pill border border-line-strong bg-subtle px-2.5 py-0.5 text-caption font-semibold text-ink">
                          {closureInfo.closeMode === "AUTO"
                            ? "Tự động đóng khi hết hạn"
                            : "Đóng thủ công"}
                        </span>
                      )}
                    </div>
                    {closureInfo ? (
                      <p className="text-caption text-ink-2">
                        Thực hiện bởi{" "}
                        <strong className="font-semibold text-ink">
                          {(closureInfo.closedByRole &&
                            CLOSED_BY_ROLE_LABELS[closureInfo.closedByRole]) ||
                            "Hệ thống"}
                        </strong>
                        {closureInfo.closedByEmail
                          ? ` (${closureInfo.closedByEmail})`
                          : ""}{" "}
                        •{" "}
                        <span className="tabular-nums">
                          {formatDateTime(closureInfo.closedAt)}
                        </span>
                      </p>
                    ) : (
                      <p className="text-caption text-ink-2">
                        Tin hiện ở trạng thái Đã đóng. Chưa ghi nhận bản ghi đóng
                        tin chi tiết trong nhật ký hoạt động.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {closureInfo && (
                <div className="mt-4 rounded-card border border-line bg-canvas p-4">
                  <p className="text-caption font-semibold uppercase tracking-wider text-ink-3">
                    Lý do / ghi chú đóng tin
                  </p>
                  {closureInfo.reason ? (
                    <p className="mt-1.5 whitespace-pre-line text-small font-medium leading-relaxed text-ink">
                      {closureInfo.reason}
                    </p>
                  ) : (
                    <p className="mt-1.5 text-small italic text-ink-2">
                      Không đính kèm lý do cụ thể khi đóng tin.
                    </p>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Banner đối chiếu lý do từ chối lần trước */}
          {job.rejectionReason && (
            <Alert
              variant={isPendingReview ? "warning" : "danger"}
              title={
                isPendingReview
                  ? "Lý do từ chối ở lần trước — dùng để đối chiếu khi duyệt lại"
                  : "Lý do từ chối đã gửi cho doanh nghiệp"
              }
            >
              <p className="whitespace-pre-line font-medium text-ink">
                {job.rejectionReason}
              </p>
            </Alert>
          )}

          {/* Thẻ Hồ sơ nội dung tin tuyển dụng */}
          <article
            aria-label="Nội dung tin tuyển dụng cần thẩm định"
            className="overflow-hidden rounded-panel border border-line bg-surface shadow-sm"
          >
            {/* Lưới 6 thông số nhanh */}
            <section
              aria-labelledby="review-overview-heading"
              className="border-b border-line p-5 md:p-6"
            >
              <h2
                id="review-overview-heading"
                className="text-body-lg font-bold uppercase tracking-wide text-ink"
              >
                Thông số tuyển dụng chính
              </h2>

              <dl className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 desktop:grid-cols-3">
                {keyFacts.map((fact) => {
                  const Icon = fact.icon;
                  return (
                    <div
                      key={fact.label}
                      className="min-w-0 rounded-card border border-line bg-canvas p-3.5"
                    >
                      <dt className="flex items-center gap-1.5 text-caption font-semibold text-ink-2">
                        <Icon
                          className="h-4 w-4 shrink-0 text-brand-600"
                          aria-hidden="true"
                        />
                        <span>{fact.label}</span>
                      </dt>
                      <dd className="mt-1 break-words pl-5 text-small font-semibold text-ink">
                        {fact.value}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </section>

            {/* Mô tả công việc biên tập chuẩn đọc lướt */}
            <section
              aria-labelledby="review-jd-heading"
              className="space-y-4 border-b border-line p-5 md:p-6"
            >
              <div className="flex items-center gap-2.5">
                <FileText
                  className="h-5 w-5 shrink-0 text-brand-600"
                  aria-hidden="true"
                />
                <h2
                  id="review-jd-heading"
                  className="text-body-lg font-bold uppercase tracking-wide text-ink"
                >
                  I. Mô tả &amp; Yêu cầu công việc
                </h2>
              </div>

              <FormattedJobDescription description={job.description} />
            </section>

            {/* Ma trận kỹ năng */}
            <section
              aria-labelledby="review-skills-heading"
              className="space-y-4 p-5 md:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <ListChecks
                    className="h-5 w-5 shrink-0 text-brand-600"
                    aria-hidden="true"
                  />
                  <h2
                    id="review-skills-heading"
                    className="text-body-lg font-bold uppercase tracking-wide text-ink"
                  >
                    II. Kỹ năng yêu cầu
                  </h2>
                </div>
                <span className="rounded-pill border border-line bg-mauve-100 px-2.5 py-0.5 text-caption font-semibold tabular-nums text-mauve-ink">
                  {job.skills.length} tiêu chí
                </span>
              </div>

              {job.skills.length === 0 ? (
                <p className="rounded-card border border-dashed border-line-strong bg-canvas px-4 py-5 text-center text-small text-ink-2">
                  Tin tuyển dụng chưa khai báo danh sách kỹ năng chuyên môn bắt
                  buộc.
                </p>
              ) : (
                <ul className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                  {job.skills.map((skill) => (
                    <li
                      key={skill.id}
                      className="flex items-center justify-between gap-3 rounded-card border border-line bg-canvas px-4 py-3"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          aria-hidden="true"
                          className="h-2 w-2 shrink-0 rounded-pill bg-mauve-ink"
                        />
                        <span className="truncate text-small font-semibold text-ink">
                          {skill.skillName}
                        </span>
                      </div>

                      <span
                        className={cn(
                          "shrink-0 whitespace-nowrap rounded-pill border px-2.5 py-0.5 text-caption font-semibold",
                          getSkillLevelBadgeClass(skill.requiredLevel),
                        )}
                      >
                        {skill.requiredLevel || "Yêu cầu"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </article>

          {/* Lịch sử xử lý & kiểm duyệt vòng đời tin */}
          <section
            aria-labelledby="review-history-heading"
            className="overflow-hidden rounded-panel border border-line bg-surface shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-canvas px-5 py-4 md:px-6">
              <div className="flex items-center gap-2.5">
                <History
                  className="h-5 w-5 shrink-0 text-brand-600"
                  aria-hidden="true"
                />
                <h2
                  id="review-history-heading"
                  className="text-body-lg font-bold text-ink"
                >
                  Lịch sử xử lý &amp; kiểm duyệt
                </h2>
              </div>
              <span className="rounded-pill border border-line bg-surface px-2.5 py-0.5 text-caption font-semibold tabular-nums text-ink-2">
                {activityHistory.length} sự kiện
              </span>
            </div>

            <div className="p-5 md:p-6">
              {activityHistory.length === 0 ? (
                <p className="rounded-card border border-dashed border-line-strong bg-canvas px-4 py-5 text-center text-small text-ink-2">
                  Chưa có bản ghi lịch sử hoạt động nào cho tin tuyển dụng này.
                </p>
              ) : (
                <ol className="space-y-4">
                  {activityHistory.map((entry) => {
                    const meta = getActivityMeta(entry);
                    const Icon = meta.icon;
                    const roleLabel = entry.closedByRole
                      ? CLOSED_BY_ROLE_LABELS[entry.closedByRole]
                      : null;

                    return (
                      <li
                        key={entry.id}
                        className="flex items-start gap-3 border-b border-line pb-4 last:border-b-0 last:pb-0"
                      >
                        <div
                          className={cn(
                            "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-card border",
                            meta.badgeClass,
                          )}
                        >
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </div>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-small font-semibold text-ink">
                              {meta.label}
                              {roleLabel ? ` • ${roleLabel}` : ""}
                            </p>
                            <span className="text-caption tabular-nums text-ink-3">
                              {formatDateTime(entry.createdAt)}
                            </span>
                          </div>

                          <p className="text-caption text-ink-2">
                            {entry.actorEmail
                              ? `Thực hiện: ${entry.actorEmail}`
                              : "Thực hiện: Hệ thống tự động"}
                            {entry.oldStatus && entry.newStatus
                              ? ` • ${entry.oldStatus} → ${entry.newStatus}`
                              : ""}
                          </p>

                          {entry.reason && (
                            <p className="mt-1.5 rounded-input border border-line bg-canvas px-3 py-2 text-caption font-medium whitespace-pre-line text-ink">
                              “{entry.reason}”
                            </p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          </section>
        </div>

        {/* CỘT PHẢI (4/12, Sticky): Quyết định xét duyệt + Hồ sơ Doanh nghiệp & Người tạo */}
        <aside
          aria-label="Bảng quyết định xét duyệt và thông tin đối chiếu"
          className="space-y-5 desktop:col-span-4 desktop:sticky desktop:top-20 desktop:self-start"
        >
          {/* Khối 1: Thẻ Quyết định Xét duyệt / Điều phối Tin đã đăng */}
          <section
            aria-labelledby="review-decision-heading"
            className="overflow-hidden rounded-panel border border-line bg-surface shadow-sm"
          >
            <div className="border-b border-line bg-canvas px-5 py-4">
              <h2
                id="review-decision-heading"
                className="text-body-lg font-bold text-ink"
              >
                {isPendingReview
                  ? "Quyết định xét duyệt"
                  : isPublished
                    ? "Điều phối tin đang đăng"
                    : "Trạng thái hồ sơ tin"}
              </h2>
              <p className="mt-0.5 text-caption text-ink-2">
                {isPendingReview
                  ? "Kiểm tra điều kiện trước khi phê duyệt hoặc phản hồi từ chối."
                  : isPublished
                    ? "Quản lý trạng thái hiển thị công khai và đóng tin khi cần thiết."
                    : "Tin hiện không nằm trong hàng đợi chờ xét duyệt."}
              </p>
            </div>

            <div className="space-y-4 p-5">
              {/* Checklist điều kiện Approve (chỉ đánh giá từ Backend khi PENDING_APPROVAL) */}
              {isPendingReview ? (
                <>
                  <ul className="space-y-2.5 text-caption">
                    {eligibilityChecks.map((check) => (
                      <li
                        key={check.id}
                        className={cn(
                          "flex items-start gap-2.5 rounded-card border p-3",
                          check.ok
                            ? "border-success-border bg-success-bg text-success-ink"
                            : "border-warning-border bg-warning-bg text-warning-ink",
                        )}
                      >
                        {check.ok ? (
                          <CheckCircle2
                            className="mt-0.5 h-4 w-4 shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <AlertTriangle
                            className="mt-0.5 h-4 w-4 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <div className="min-w-0 space-y-0.5">
                          <p className="font-semibold text-ink">{check.label}</p>
                          <p className="text-ink-2">{check.detail}</p>
                        </div>
                      </li>
                    ))}
                  </ul>

                  {/* Nút Phê duyệt (chặn nếu !canApprove) & Từ chối (luôn mở khi PENDING_APPROVAL) */}
                  <div className="space-y-2.5 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="md"
                      fullWidth
                      disabled={!canApproveNow || isAnyMutationPending}
                      title={
                        !canApproveNow
                          ? job.approveBlockReasons
                              .map((r) => BLOCK_REASON_MESSAGES[r])
                              .join(" ")
                          : "Phê duyệt tin tuyển dụng (gửi empty body)"
                      }
                      onClick={() => {
                        setDialogError(null);
                        setApproveOpen(true);
                      }}
                      className="border-[var(--c-sage-600)] bg-[var(--c-sage-600)] font-semibold text-white shadow-sm hover:border-[var(--c-sage-700)] hover:bg-[var(--c-sage-700)] disabled:border-line disabled:bg-subtle disabled:text-ink-3"
                    >
                      {approveMutation.isPending ? (
                        <>
                          <Loader2
                            className="h-4 w-4 animate-spin"
                            aria-hidden="true"
                          />
                          <span>Đang phê duyệt...</span>
                        </>
                      ) : canApproveNow ? (
                        <>
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          <span>Phê duyệt &amp; đăng công khai</span>
                        </>
                      ) : (
                        <>
                          <Lock className="h-4 w-4" aria-hidden="true" />
                          <span>Không đủ điều kiện phê duyệt</span>
                        </>
                      )}
                    </Button>

                    <Button
                      type="button"
                      variant="danger"
                      size="md"
                      fullWidth
                      disabled={!canRejectNow || isAnyMutationPending}
                      onClick={() => {
                        setDialogError(null);
                        setRejectOpen(true);
                      }}
                    >
                      {rejectMutation.isPending ? (
                        <>
                          <Loader2
                            className="h-4 w-4 animate-spin"
                            aria-hidden="true"
                          />
                          <span>Đang từ chối...</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="h-4 w-4" aria-hidden="true" />
                          <span>Từ chối kèm lý do</span>
                        </>
                      )}
                    </Button>
                  </div>

                  {!canApproveNow && (
                    <div className="flex items-start gap-2 rounded-card border border-info-border bg-info-bg p-3 text-caption text-info-ink">
                      <Info
                        className="mt-0.5 h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        Dù nút <strong>Phê duyệt</strong> đang tạm khóa do điều
                        kiện chưa đạt, bạn{" "}
                        <strong className="font-semibold text-ink">
                          vẫn có thể Từ chối
                        </strong>{" "}
                        để giải phóng hàng đợi và hướng dẫn doanh nghiệp khắc
                        phục.
                      </span>
                    </div>
                  )}
                </>
              ) : isPublished ? (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2 rounded-card border border-line bg-canvas px-3.5 py-3">
                    <span className="text-caption font-semibold text-ink-2">
                      Trạng thái hiển thị
                    </span>
                    <JobStatusInline
                      status={job.status}
                      isExpired={job.isExpired}
                    />
                  </div>

                  {job.isExpired && (
                    <div className="flex items-start gap-2.5 rounded-card border border-warning-border bg-warning-bg p-3 text-caption text-warning-ink">
                      <AlertTriangle
                        className="mt-0.5 h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="text-ink">
                        Tin đã <strong className="font-semibold text-warning-ink">quá hạn nộp hồ sơ</strong>{" "}
                        theo giờ Việt Nam (UTC+7). Bạn có thể chủ động đóng tin
                        ngay mà không cần chờ tiến trình tự động.
                      </span>
                    </div>
                  )}

                  {isCompanySuspended && (
                    <div className="flex items-start gap-2.5 rounded-card border border-danger-border bg-danger-bg p-3 text-caption text-danger-ink">
                      <AlertCircle
                        className="mt-0.5 h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        Doanh nghiệp đang ở trạng thái{" "}
                        <strong>Tạm ngưng (SUSPENDED)</strong>. Career Center có
                        thể đóng tin này ngay để gỡ khỏi danh sách việc làm sinh
                        viên.
                      </span>
                    </div>
                  )}

                  <Button
                    type="button"
                    variant="danger"
                    size="md"
                    fullWidth
                    disabled={!canCloseNow || isAnyMutationPending}
                    title={
                      !canManageJobs
                        ? "Tài khoản không có quyền đóng tin tuyển dụng (JOB_APPROVE)."
                        : "Đóng tin tuyển dụng thủ công (không thể mở lại)"
                    }
                    onClick={() => {
                      setDialogError(null);
                      setCloseOpen(true);
                    }}
                  >
                    {closeMutation.isPending ? (
                      <>
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                        <span>Đang đóng tin...</span>
                      </>
                    ) : canManageJobs ? (
                      <>
                        <Archive className="h-4 w-4" aria-hidden="true" />
                        <span>Đóng tin tuyển dụng</span>
                      </>
                    ) : (
                      <>
                        <Lock className="h-4 w-4" aria-hidden="true" />
                        <span>Không đủ quyền đóng tin</span>
                      </>
                    )}
                  </Button>

                  <p className="text-caption leading-relaxed text-ink-2">
                    Đóng tin thủ công sẽ chuyển trạng thái sang{" "}
                    <strong className="font-semibold text-ink">Đã đóng</strong>,
                    gửi thông báo tới doanh nghiệp và không thể mở lại trong
                    phiên bản hiện tại.
                  </p>
                </div>
              ) : (
                <div className="space-y-3 rounded-card border border-line bg-canvas p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-caption font-semibold text-ink-2">
                      Trạng thái hiện tại
                    </span>
                    <JobStatusInline
                      status={job.status}
                      isExpired={job.isExpired}
                    />
                  </div>
                  <p className="text-caption leading-relaxed text-ink-2">
                    {job.status === "CLOSED" ? (
                      <>
                        Tin tuyển dụng đã đóng và ngừng tiếp nhận hồ sơ mới.
                        Phiên bản hiện tại{" "}
                        <strong className="font-semibold text-ink">
                          không hỗ trợ mở lại
                        </strong>{" "}
                        tin đã đóng.
                      </>
                    ) : (
                      <>
                        Chế độ chỉ xem. Thao tác Phê duyệt / Từ chối chỉ khả
                        dụng khi tin ở trạng thái{" "}
                        <strong className="font-semibold text-ink">
                          Chờ duyệt
                        </strong>
                        , và Đóng tin khi ở trạng thái{" "}
                        <strong className="font-semibold text-ink">
                          Đang tuyển
                        </strong>
                        .
                      </>
                    )}
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* Khối 2: Thông tin Doanh nghiệp, Người tạo & Lịch sử kiểm duyệt */}
          <section
            aria-labelledby="review-company-heading"
            className="space-y-4 rounded-panel border border-line bg-surface p-5 shadow-sm"
          >
            <div className="flex items-center justify-between gap-2">
              <h2
                id="review-company-heading"
                className="inline-flex items-center gap-1.5 text-caption font-bold uppercase tracking-wider text-brand-700"
              >
                <Building2 className="h-4 w-4" aria-hidden="true" />
                <span>Doanh nghiệp &amp; Nguồn tạo</span>
              </h2>
              <Link
                to={`/career-center/crm/companies/${job.company.id}`}
                className="inline-flex items-center gap-1 text-caption font-semibold text-brand-text hover:underline"
              >
                <span>Company 360</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>

            <div className="space-y-2 rounded-card border border-line bg-canvas p-3.5">
              <p className="text-body font-bold text-ink">{job.company.name}</p>
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={cn(
                    "inline-flex items-center whitespace-nowrap rounded-pill border px-2 py-0.5 text-caption font-semibold",
                    companyMeta.className,
                  )}
                >
                  {companyMeta.label}
                </span>
                {relationshipLabel && (
                  <span className="inline-flex items-center whitespace-nowrap rounded-pill border border-line bg-surface px-2 py-0.5 text-caption font-medium text-ink-2">
                    {relationshipLabel}
                  </span>
                )}
              </div>

              <dl className="space-y-1.5 border-t border-line pt-2.5 text-caption">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-ink-3">Mã số thuế</dt>
                  <dd className="font-mono font-semibold text-ink">
                    {job.company.taxCode || "—"}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="inline-flex items-center gap-1 text-ink-3">
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Email DN</span>
                  </dt>
                  <dd className="truncate font-medium text-ink">
                    {job.company.email || "—"}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Người tạo & lịch sử duyệt */}
            <dl className="space-y-2.5 border-t border-line pt-4 text-caption">
              <div className="flex items-start justify-between gap-2">
                <dt className="inline-flex items-center gap-1.5 text-ink-3">
                  <UserRound className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Người tạo tin</span>
                </dt>
                <dd className="break-all text-right font-medium text-ink">
                  {job.creator?.email || job.createdBy}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-2">
                <dt className="inline-flex items-center gap-1.5 text-ink-3">
                  <CalendarClock
                    className="h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Ngày tạo</span>
                </dt>
                <dd className="tabular-nums text-ink">
                  {formatDateTime(job.createdAt)}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-2">
                <dt className="inline-flex items-center gap-1.5 text-ink-3">
                  <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Cập nhật cuối</span>
                </dt>
                <dd className="tabular-nums text-ink">
                  {formatDateTime(job.updatedAt)}
                </dd>
              </div>

              <div className="flex items-start justify-between gap-2 border-t border-line pt-2.5">
                <dt className="inline-flex items-center gap-1.5 text-ink-3">
                  <UserCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Cán bộ duyệt trước</span>
                </dt>
                <dd className="break-all text-right font-medium text-ink">
                  {job.reviewer?.email || "Chưa xét duyệt"}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-2">
                <dt className="text-ink-3">Thời điểm duyệt</dt>
                <dd className="tabular-nums text-ink">
                  {job.reviewedAt ? formatDateTime(job.reviewedAt) : "—"}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-2">
                <dt className="text-ink-3">Mã hồ sơ</dt>
                <dd className="font-mono text-mono text-ink" title={job.id}>
                  #{job.id.slice(0, 8)}
                </dd>
              </div>
            </dl>

            {isCompanySuspended && (
              <div className="flex items-start gap-2 rounded-card border border-danger-border bg-danger-bg p-3 text-caption text-danger-ink">
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>
                  {isPublished ? (
                    <>
                      Doanh nghiệp đang bị <strong>tạm ngưng</strong>. Bạn có
                      thể chủ động đóng tin đang đăng này hoặc kiểm tra chi tiết
                      trong Company 360.
                    </>
                  ) : (
                    <>
                      Doanh nghiệp đang bị <strong>tạm ngưng</strong>. Không
                      được phép phê duyệt tin này, chỉ có thể từ chối hoặc kiểm
                      tra lại hồ sơ trong Company 360.
                    </>
                  )}
                </span>
              </div>
            )}
          </section>
        </aside>
      </div>

      {/* Hộp thoại Phê duyệt (EmptyBodyPipe) */}
      <ApproveCareerCenterJobDialog
        open={approveOpen}
        job={job}
        isApproving={approveMutation.isPending}
        errorMessage={dialogError}
        onClose={() => {
          setApproveOpen(false);
          setDialogError(null);
        }}
        onConfirm={handleConfirmApprove}
      />

      {/* Hộp thoại Từ chối (lý do bắt buộc sau trim, max 2.000 ký tự) */}
      <RejectCareerCenterJobDialog
        open={rejectOpen}
        job={job}
        isRejecting={rejectMutation.isPending}
        errorMessage={dialogError}
        onClose={() => {
          setRejectOpen(false);
          setDialogError(null);
        }}
        onSubmitReason={handleConfirmReject}
      />

      {/* Hộp thoại Đóng tin đã đăng (lý do tùy chọn, max 500 ký tự) */}
      <CloseCareerCenterJobDialog
        open={closeOpen}
        job={job}
        isClosing={closeMutation.isPending}
        errorMessage={dialogError}
        onClose={() => {
          setCloseOpen(false);
          setDialogError(null);
        }}
        onConfirmClose={handleConfirmClose}
      />
    </div>
  );
}
