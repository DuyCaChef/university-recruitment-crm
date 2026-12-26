import { useEffect, useState, type ReactElement } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  Circle,
  Info,
  Loader2,
  Lock,
  PencilLine,
  RefreshCw,
  Send,
  ShieldAlert,
} from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import {
  COMPANY_QUERY_KEYS,
  useMyCompany,
} from "@/features/companies/hooks/useCompanyQueries";
import { getCompanyInitials } from "@/features/companies/utils/verificationDisplay";
import { usePermission } from "@/shared/hooks/usePermission";
import { extractApiErrorMessage } from "@/shared/lib/apiError";
import { EMPLOYER_JOB_QUERY_KEYS } from "../api/queryKeys";
import {
  CloseJobConfirmDialog,
  SubmitJobConfirmDialog,
  type LifecycleDialogError,
} from "../components/EmployerJobActionDialogs";
import { EmployerOnboardingGateBanner } from "../components/EmployerOnboardingGateBanner";
import { JobDossierDocument } from "../components/JobDossierContent";
import {
  JobLifecycleFeedbackBanner,
  type JobLifecycleFeedbackState,
} from "../components/JobLifecycleFeedbackBanner";
import { JobLifecycleStepsBar } from "../components/JobLifecycleStepsBar";
import { JobModeSwitch } from "../components/JobModeSwitch";
import { JobStatusHeroBadge } from "../components/JobStatusIndicator";
import {
  evaluateJobLifecycleActions,
  formatDateOnlyVi,
  getEmployerOnboardingGateCopy,
  getTodayVnDateString,
} from "../constants/jobDisplay";
import { getJobReadinessChecklist } from "../constants/jobReadiness";
import {
  useCloseEmployerJob,
  useMyJobDetail,
  useSubmitEmployerJob,
} from "../hooks/useEmployerJobs";
import { jobToFormValues } from "../schemas/jobForm.schema";

interface DetailLocationState {
  from?: string;
  notice?: string;
}

/**
 * EmployerJobDetailPage — Trang Chi tiết & Điều phối vòng đời tin tuyển dụng (/employer/jobs/:jobId).
 * - Lớp trên: Thanh điều hướng CRM (AGU Signature Hero) + tiến trình 4 bước + cụm thao tác vòng đời.
 * - Điều phối Submit (DRAFT -> PENDING_APPROVAL), Resubmit (REJECTED -> PENDING_APPROVAL),
 *   Close (PUBLISHED -> CLOSED) với xác nhận thao tác, trạng thái đang xử lý / thành công / thất bại
 *   và đối chiếu trực quan xung đột trạng thái 409.
 * - Lớp chính: Tờ Hồ sơ Tuyển dụng chuẩn CV 2 cột (`JobDossierDocument`).
 */
export default function EmployerJobDetailPage(): ReactElement {
  const { jobId } = useParams<{ jobId: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const routeState = location.state as DetailLocationState | null;
  const backTo =
    routeState?.from && routeState.from.startsWith("/employer/jobs")
      ? routeState.from
      : "/employer/jobs";

  const [routeNotice, setRouteNotice] = useState<string | null>(
    routeState?.notice ?? null,
  );
  const [lifecycleFeedback, setLifecycleFeedback] =
    useState<JobLifecycleFeedbackState | null>(null);
  const [submitDialogOpen, setSubmitDialogOpen] = useState(false);
  const [closeDialogOpen, setCloseDialogOpen] = useState(false);
  const [submitDialogError, setSubmitDialogError] =
    useState<LifecycleDialogError | null>(null);
  const [closeDialogError, setCloseDialogError] =
    useState<LifecycleDialogError | null>(null);

  const companyQuery = useMyCompany();
  const company = companyQuery.data;
  const isCompanyApproved = company?.verificationStatus === "APPROVED";
  const isCompanySuspended = company?.verificationStatus === "SUSPENDED";
  const canUpdatePermission = usePermission("JOB_UPDATE");
  const gateCopy = getEmployerOnboardingGateCopy(
    company?.displayVerificationState,
  );

  const jobQuery = useMyJobDetail(jobId);
  const submitMutation = useSubmitEmployerJob();
  const closeMutation = useCloseEmployerJob();
  const todayVn = getTodayVnDateString();

  useEffect(() => {
    const title = jobQuery.data?.title;
    if (!title) return;

    const previousTitle = document.title;
    document.title = `Xem tin • ${title}`;
    return () => {
      document.title = previousTitle;
    };
  }, [jobQuery.data?.title]);

  if (jobQuery.isPending) {
    return (
      <div
        role="status"
        aria-label="Đang tải chi tiết tin tuyển dụng"
        className="mx-auto max-w-7xl space-y-5"
      >
        <div className="h-36 animate-pulse rounded-panel border border-line bg-surface" />
        <div className="h-[540px] animate-pulse rounded-panel border border-line bg-surface" />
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
          <span>Quay lại danh sách tin</span>
        </Link>

        {isForbidden ? (
          <section className="flex flex-col items-center gap-3 rounded-panel border border-danger-border bg-surface px-6 py-12 text-center shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-card border border-danger-border bg-danger-bg text-danger-ink">
              <ShieldAlert className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="text-h3 text-ink">
              Không có quyền xem tin tuyển dụng này
            </h1>
            <p className="max-w-md text-small text-ink-2">
              {extractApiErrorMessage(
                jobQuery.error,
                "Tin tuyển dụng không thuộc phạm vi quản lý của doanh nghiệp hoặc tài khoản thiếu quyền truy cập.",
              )}
            </p>
          </section>
        ) : (
          <div className="space-y-3">
            <Alert variant="danger" title="Không thể tải chi tiết tin tuyển dụng">
              {extractApiErrorMessage(
                jobQuery.error,
                "Không tìm thấy tin tuyển dụng hoặc đã xảy ra lỗi khi kết nối máy chủ.",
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
  const companyName = company?.name?.trim() || "Doanh nghiệp đối tác AGU";
  const editPath = `/employer/jobs/${job.id}/edit`;

  const actions = evaluateJobLifecycleActions(job, {
    isCompanyApproved,
    isCompanyLoading: companyQuery.isPending,
    canUpdatePermission,
    todayVn,
  });
  const readinessChecklist = getJobReadinessChecklist(
    jobToFormValues(job),
    todayVn,
  );
  const readinessCount = readinessChecklist.filter((item) => item.ok).length;
  const isAllReadinessMet = readinessCount === readinessChecklist.length;

  const handleOpenSubmitDialog = (): void => {
    setSubmitDialogError(null);
    setSubmitDialogOpen(true);
  };

  const handleOpenCloseDialog = (): void => {
    setCloseDialogError(null);
    setCloseDialogOpen(true);
  };

  const handleConfirmSubmit = (): void => {
    setRouteNotice(null);
    setLifecycleFeedback(null);
    setSubmitDialogError(null);

    const attemptedStatus = job.status;
    const wasResubmit = attemptedStatus === "REJECTED";
    const actionKind = wasResubmit ? "resubmit" : "submit";

    submitMutation.mutate(job.id, {
      onSuccess: (updatedJob) => {
        setSubmitDialogOpen(false);
        setLifecycleFeedback({
          kind: "success",
          action: actionKind,
          jobTitle: updatedJob.title,
          previousStatus: attemptedStatus,
          nextStatus: updatedJob.status,
          message: wasResubmit
            ? "Đã gửi duyệt lại tin tuyển dụng thành công. Hồ sơ đã quay lại hàng đợi thẩm định của Career Center AGU."
            : "Đã gửi tin tuyển dụng xét duyệt thành công. Hồ sơ đang chờ Career Center AGU thẩm định.",
          nextStepHint:
            "Trong thời gian Chờ duyệt, nội dung tin tạm khóa chỉnh sửa để đảm bảo tính nhất quán khi cán bộ nhà trường kiểm duyệt.",
        });
      },
      onError: (error) => {
        const status = isAxiosError(error) ? error.response?.status : undefined;
        const message = extractApiErrorMessage(
          error,
          "Không thể gửi duyệt tin tuyển dụng. Vui lòng kiểm tra lại điều kiện và thử lại.",
        );

        if (status === 409) {
          setSubmitDialogOpen(false);
          setLifecycleFeedback({
            kind: "conflict",
            action: actionKind,
            jobTitle: job.title,
            attemptedFromStatus: attemptedStatus,
            message,
          });
          void jobQuery.refetch();
          void queryClient.invalidateQueries({
            queryKey: EMPLOYER_JOB_QUERY_KEYS.lists(),
          });
          return;
        }

        if (status === 403) {
          void queryClient.invalidateQueries({
            queryKey: COMPANY_QUERY_KEYS.me(),
          });
          const dialogErr: LifecycleDialogError = {
            message,
            ctaLabel: gateCopy.primaryCtaLabel,
            ctaTo: gateCopy.primaryCtaTo,
          };
          setSubmitDialogError(dialogErr);
          setLifecycleFeedback({
            kind: "error",
            action: actionKind,
            jobTitle: job.title,
            message,
            ctaLabel: gateCopy.primaryCtaLabel,
            ctaTo: gateCopy.primaryCtaTo,
          });
          return;
        }

        const dialogErr: LifecycleDialogError = {
          message,
          ctaLabel:
            status === 400 && actions.edit.canEdit
              ? "Chỉnh sửa tin để khắc phục"
              : undefined,
          ctaTo:
            status === 400 && actions.edit.canEdit ? editPath : undefined,
        };
        setSubmitDialogError(dialogErr);
        setLifecycleFeedback({
          kind: "error",
          action: actionKind,
          jobTitle: job.title,
          message,
          ctaLabel: dialogErr.ctaLabel,
          ctaTo: dialogErr.ctaTo,
        });
      },
    });
  };

  const handleConfirmClose = (): void => {
    setRouteNotice(null);
    setLifecycleFeedback(null);
    setCloseDialogError(null);

    const attemptedStatus = job.status;

    closeMutation.mutate(job.id, {
      onSuccess: (closedJob) => {
        setCloseDialogOpen(false);
        setLifecycleFeedback({
          kind: "success",
          action: "close",
          jobTitle: closedJob.title,
          previousStatus: attemptedStatus,
          nextStatus: closedJob.status,
          message:
            "Đã đóng tin tuyển dụng thành công. Tin đã ngừng hiển thị công khai và dừng tiếp nhận hồ sơ mới.",
          nextStepHint:
            "Lưu ý: Phiên bản hiện tại không hỗ trợ mở lại tin đã đóng. Khi cần tuyển đợt mới, vui lòng tạo bản nháp tin tuyển dụng mới.",
        });
      },
      onError: (error) => {
        const status = isAxiosError(error) ? error.response?.status : undefined;
        const message = extractApiErrorMessage(
          error,
          "Không thể đóng tin tuyển dụng. Vui lòng đồng bộ lại trang và thử lại.",
        );

        if (status === 409) {
          setCloseDialogOpen(false);
          setLifecycleFeedback({
            kind: "conflict",
            action: "close",
            jobTitle: job.title,
            attemptedFromStatus: attemptedStatus,
            message,
          });
          void jobQuery.refetch();
          void queryClient.invalidateQueries({
            queryKey: EMPLOYER_JOB_QUERY_KEYS.lists(),
          });
          return;
        }

        setCloseDialogError({ message });
        setLifecycleFeedback({
          kind: "error",
          action: "close",
          jobTitle: job.title,
          message,
        });
      },
    });
  };

  const lifecycleSteps = [
    {
      step: 1,
      label:
        job.status === "REJECTED"
          ? "Bị từ chối • Cần sửa"
          : "Soạn bản nháp",
      state:
        job.status === "DRAFT" || job.status === "REJECTED"
          ? "active"
          : "done",
    },
    {
      step: 2,
      label: "Career Center duyệt",
      state:
        job.status === "PENDING_APPROVAL"
          ? "active"
          : job.status === "PUBLISHED" || job.status === "CLOSED"
            ? "done"
            : "todo",
    },
    {
      step: 3,
      label: "Hiển thị cho SV AGU",
      state:
        job.status === "PUBLISHED"
          ? "active"
          : job.status === "CLOSED"
            ? "done"
            : "todo",
    },
    {
      step: 4,
      label: job.status === "CLOSED" ? "Đã đóng tuyển" : "Đóng tin khi hoàn tất",
      state: job.status === "CLOSED" ? "active" : "todo",
    },
  ] as const;

  const isAnyActionPending =
    submitMutation.isPending || closeMutation.isPending;

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      {/* Lớp vận hành CRM: Header + Tiến trình vòng đời + Cụm thao tác chính */}
      <header className="agu-signature-hero rounded-panel border border-brand-700/20 p-5 text-white shadow-md md:p-6">
        <div className="flex flex-col gap-4 desktop:flex-row desktop:items-center desktop:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              to={backTo}
              aria-label="Quay lại danh sách tin tuyển dụng"
              title="Quay lại danh sách tin"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-button border border-white/25 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sand"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>

            {company?.logoUrl ? (
              <img
                src={company.logoUrl}
                alt={`Logo ${companyName}`}
                className="hidden h-11 w-11 shrink-0 rounded-input border border-white/25 bg-surface object-cover md:block"
              />
            ) : (
              <div className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-input border border-white/25 bg-white/15 text-small font-bold text-sand md:flex">
                {getCompanyInitials(companyName)}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-h2 text-white">{job.title}</h1>
                <JobStatusHeroBadge status={job.status} />
                {job.isExpired && (
                  <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-pill border border-warning-border bg-warning-bg px-2.5 py-0.5 text-caption font-semibold text-warning-ink">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Quá hạn nộp</span>
                  </span>
                )}
                {isCompanyApproved && (
                  <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-pill border border-sand bg-sand px-2.5 py-0.5 text-caption font-semibold text-[var(--c-signature-hero-from)] shadow-sm">
                    <BadgeCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Đối tác xác thực AGU</span>
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate text-small text-white/80">
                {companyName} • Mã hồ sơ{" "}
                <span className="font-mono text-mono">
                  #{job.id.slice(0, 8)}
                </span>
              </p>
            </div>
          </div>

          {/* Cụm nút chuyển chế độ & thao tác vòng đời */}
          <div className="flex flex-wrap items-center gap-2.5 desktop:shrink-0 desktop:justify-end">
            <JobModeSwitch
              mode="view"
              appearance="hero"
              onView={() => undefined}
              onEdit={() =>
                navigate(editPath, {
                  state: { from: backTo },
                })
              }
              editDisabled={!actions.edit.canEdit || isAnyActionPending}
              editDisabledReason={
                !actions.edit.canEdit
                  ? actions.edit.lockReason ??
                    "Không thể chỉnh sửa ở thời điểm này."
                  : undefined
              }
            />

            {actions.submit.visible && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={
                  !actions.submit.allowed ||
                  !isAllReadinessMet ||
                  isAnyActionPending
                }
                title={
                  actions.submit.reason ??
                  (!isAllReadinessMet
                    ? "Vui lòng hoàn thiện đủ 5/5 tiêu chí trước khi gửi duyệt."
                    : actions.submit.label)
                }
                onClick={handleOpenSubmitDialog}
                className="min-h-[40px] border-sand bg-sand px-4 font-semibold text-[var(--c-signature-hero-from)] shadow-sm transition-colors hover:border-white hover:bg-white hover:text-[var(--c-signature-hero-from)] active:bg-brand-50 disabled:border-white/20 disabled:bg-white/10 disabled:text-white/60"
              >
                {submitMutation.isPending ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>
                      {actions.submit.isResubmit
                        ? "Đang gửi lại..."
                        : "Đang gửi duyệt..."}
                    </span>
                  </>
                ) : actions.submit.allowed && isAllReadinessMet ? (
                  <>
                    <Send className="h-4 w-4" aria-hidden="true" />
                    <span>{actions.submit.label}</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    <span>{actions.submit.label}</span>
                  </>
                )}
              </Button>
            )}

            {actions.close.visible && (
              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={!actions.close.allowed || isAnyActionPending}
                title={
                  actions.close.reason ??
                  "Chủ động đóng tin tuyển dụng này (không thể mở lại)"
                }
                onClick={handleOpenCloseDialog}
                className="min-h-[40px] shadow-sm"
              >
                {closeMutation.isPending ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Đang đóng tin...</span>
                  </>
                ) : (
                  <>
                    <Archive className="h-4 w-4" aria-hidden="true" />
                    <span>{actions.close.label}</span>
                  </>
                )}
              </Button>
            )}
          </div>
        </div>

        <JobLifecycleStepsBar
          steps={lifecycleSteps}
          ariaLabel="Trạng thái vòng đời tin tuyển dụng"
        />
      </header>

      {/* Onboarding Gate Banner khi công ty chưa APPROVED / bị SUSPENDED */}
      <EmployerOnboardingGateBanner
        company={company}
        isLoading={companyQuery.isPending}
      />

      {/* Thông báo khi vừa lưu từ trang Tạo / Chỉnh sửa */}
      {routeNotice && (
        <Alert variant="success" title="Đã cập nhật nội dung tin tuyển dụng">
          {routeNotice}
        </Alert>
      )}

      {/* Banner phản hồi vòng đời: Thành công / Thất bại / Xung đột trạng thái 409 */}
      <JobLifecycleFeedbackBanner
        feedback={lifecycleFeedback}
        syncedCurrentStatus={job.status}
        isSyncing={jobQuery.isFetching}
        onSyncNow={() => void jobQuery.refetch()}
        onDismiss={() => setLifecycleFeedback(null)}
      />

      {/* Khối Điều phối Gửi xét duyệt lần đầu (DRAFT) */}
      {job.status === "DRAFT" && (
        <section
          aria-labelledby="draft-submit-readiness-heading"
          className="flex flex-col gap-5 rounded-panel border border-line border-l-4 border-l-sage bg-surface p-5 shadow-sm desktop:flex-row desktop:items-center desktop:justify-between md:p-6"
        >
          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="draft-submit-readiness-heading"
                className="text-h3 text-ink"
              >
                Sẵn sàng gửi xét duyệt?
              </h2>
              <span
                className={`rounded-pill px-2.5 py-0.5 text-caption font-bold tabular-nums ${
                  isAllReadinessMet
                    ? "bg-success-bg text-success-ink"
                    : "bg-warning-bg text-warning-ink"
                }`}
              >
                {readinessCount}/{readinessChecklist.length} tiêu chí đạt
              </span>
            </div>

            <ul className="grid gap-2 text-caption text-ink-2 md:grid-cols-2 desktop:grid-cols-3">
              {readinessChecklist.map((item) => (
                <li key={item.id} className="inline-flex items-center gap-2">
                  {item.ok ? (
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 text-success-ink"
                      aria-hidden="true"
                    />
                  ) : (
                    <Circle
                      className="h-4 w-4 shrink-0 text-warning-ink"
                      aria-hidden="true"
                    />
                  )}
                  <span className={item.ok ? "text-ink-2" : "font-semibold text-warning-ink"}>
                    {item.label}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col gap-3 rounded-card border border-info-border bg-info-bg p-4 text-info-ink desktop:w-96 desktop:shrink-0">
            <div className="flex items-start gap-2.5">
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p className="text-caption leading-relaxed">
                Sau khi gửi, tin chuyển sang <strong>Chờ duyệt</strong> và tạm
                khóa chỉnh sửa trong khi Career Center AGU thẩm định.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {actions.edit.canEdit && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isAnyActionPending}
                  onClick={() =>
                    navigate(editPath, { state: { from: backTo } })
                  }
                  className="bg-surface"
                >
                  <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Chỉnh sửa thêm</span>
                </Button>
              )}

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={
                  !actions.submit.allowed ||
                  !isAllReadinessMet ||
                  isAnyActionPending
                }
                title={actions.submit.reason ?? undefined}
                onClick={handleOpenSubmitDialog}
                className="border-[var(--c-sage-600)] bg-[var(--c-sage-600)] text-white shadow-sm hover:border-[var(--c-sage-700)] hover:bg-[var(--c-sage-700)]"
              >
                {submitMutation.isPending ? (
                  <>
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Đang gửi xét duyệt...</span>
                  </>
                ) : (
                  <>
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Gửi xét duyệt ngay</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </section>
      )}

      {/* Khối Điều phối Chỉnh sửa & Gửi duyệt lại khi tin bị từ chối (REJECTED) */}
      {job.status === "REJECTED" && (
        <section
          aria-labelledby="rejected-resubmit-heading"
          className="space-y-4 rounded-panel border border-danger-border border-l-4 border-l-danger-ink bg-surface p-5 shadow-sm md:p-6"
        >
          <div className="flex flex-col gap-4 desktop:flex-row desktop:items-start desktop:justify-between">
            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-pill border border-danger-border bg-danger-bg px-2.5 py-0.5 text-caption font-bold text-danger-ink">
                  <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Cần điều chỉnh &amp; gửi duyệt lại</span>
                </span>
                <span
                  className={`rounded-pill px-2.5 py-0.5 text-caption font-bold tabular-nums ${
                    isAllReadinessMet
                      ? "bg-success-bg text-success-ink"
                      : "bg-warning-bg text-warning-ink"
                  }`}
                >
                  {readinessCount}/{readinessChecklist.length} tiêu chí hợp lệ
                </span>
              </div>

              <h2 id="rejected-resubmit-heading" className="text-h3 text-ink">
                Phản hồi từ Trung tâm Hướng nghiệp AGU
              </h2>

              <div className="rounded-card border border-danger-border bg-danger-bg p-3.5 text-small text-danger-ink">
                <p className="whitespace-pre-line font-medium">
                  {job.rejectionReason ||
                    "Chưa có ghi chú lý do chi tiết. Vui lòng rà soát lại nội dung tin và gửi duyệt lại."}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 rounded-card border border-line bg-canvas p-4 desktop:w-80 desktop:shrink-0">
              <p className="text-caption text-ink-2">
                Khi chỉnh sửa, trạng thái vẫn giữ là{" "}
                <strong className="font-semibold text-ink">Bị từ chối</strong>.
                Sau khi hoàn tất cập nhật, hãy bấm{" "}
                <strong className="font-semibold text-ink">Gửi duyệt lại</strong>{" "}
                để chuyển hồ sơ về hàng đợi thẩm định.
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {actions.edit.canEdit && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isAnyActionPending}
                    onClick={() =>
                      navigate(editPath, { state: { from: backTo } })
                    }
                    className="bg-surface"
                  >
                    <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Chỉnh sửa nội dung</span>
                  </Button>
                )}

                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={
                    !actions.submit.allowed ||
                    !isAllReadinessMet ||
                    isAnyActionPending
                  }
                  title={actions.submit.reason ?? undefined}
                  onClick={handleOpenSubmitDialog}
                >
                  {submitMutation.isPending ? (
                    <>
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        aria-hidden="true"
                      />
                      <span>Đang gửi lại...</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Gửi duyệt lại</span>
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>

          <ul className="grid gap-2 border-t border-line pt-3.5 text-caption text-ink-2 md:grid-cols-2 desktop:grid-cols-3">
            {readinessChecklist.map((item) => (
              <li key={item.id} className="inline-flex items-center gap-2">
                {item.ok ? (
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-success-ink"
                    aria-hidden="true"
                  />
                ) : (
                  <Circle
                    className="h-4 w-4 shrink-0 text-warning-ink"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={
                    item.ok ? "text-ink-2" : "font-semibold text-warning-ink"
                  }
                >
                  {item.label}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {actions.needsDeadlineRenewal && (
        <Alert
          variant="warning"
          title="Cần gia hạn hạn nộp hồ sơ trước khi gửi duyệt"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>
              Hạn nộp hiện tại (
              <strong className="font-semibold tabular-nums">
                {formatDateOnlyVi(job.deadline)}
              </strong>
              ) đã qua so với hôm nay (
              <strong className="font-semibold tabular-nums">
                {formatDateOnlyVi(todayVn)}
              </strong>
              , giờ Việt Nam UTC+7). Vui lòng chỉnh sửa tin để gia hạn ngày hoặc
              chuyển sang <strong>Tuyển liên tục</strong> trước khi gửi duyệt.
            </span>
            {actions.edit.canEdit && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => navigate(editPath, { state: { from: backTo } })}
                className="bg-surface"
              >
                <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Gia hạn hạn nộp</span>
              </Button>
            )}
          </div>
        </Alert>
      )}

      {job.status === "PENDING_APPROVAL" && (
        <Alert variant="warning" title="Tin đang chờ Career Center xét duyệt">
          <div className="space-y-1">
            <p>
              Nội dung tin tạm khóa chỉnh sửa để đảm bảo nhất quán trong quá
              trình cán bộ Trung tâm Hướng nghiệp AGU thẩm định.
            </p>
            {job.rejectionReason && (
              <p className="text-caption">
                <strong>Lý do từ chối ở lần trước:</strong>{" "}
                {job.rejectionReason}
              </p>
            )}
          </div>
        </Alert>
      )}

      {job.status === "PUBLISHED" && !job.isExpired && (
        <Alert variant="info" title="Tin đang hiển thị công khai với sinh viên AGU">
          <div className="flex items-start gap-2">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Khi tin đang ở trạng thái <strong>Đang tuyển</strong>, hệ thống
              chỉ cho phép cập nhật trực tiếp phần{" "}
              <strong>Mô tả công việc</strong> (các thông tin khác đã khóa).
              {isCompanySuspended &&
                " Lưu ý: do doanh nghiệp đang tạm ngưng, chức năng sửa mô tả tạm khóa — bạn vẫn có thể bấm Đóng tin tuyển dụng."}
            </span>
          </div>
        </Alert>
      )}

      {job.status === "PUBLISHED" && job.isExpired && (
        <Alert variant="warning" title="Tin đang tuyển đã quá hạn nộp hồ sơ">
          Hạn nộp ({formatDateOnlyVi(job.deadline)}) đã qua theo giờ Việt Nam
          (UTC+7). Hệ thống đã khóa chỉnh sửa nội dung và sẽ tự động đóng tin;
          bạn cũng có thể bấm{" "}
          <strong className="font-semibold">Đóng tin tuyển dụng</strong> để đóng
          ngay.
        </Alert>
      )}

      {job.status === "CLOSED" && (
        <Alert
          variant="info"
          title="Tin tuyển dụng đã đóng — không thể chỉnh sửa hoặc mở lại"
        >
          Tin đã ngừng hiển thị công khai và ngừng tiếp nhận hồ sơ ứng tuyển
          mới. Phiên bản hiện tại không hỗ trợ mở lại tin đã đóng (nếu cần
          tuyển đợt mới, vui lòng tạo tin tuyển dụng mới).
        </Alert>
      )}

      {/* Lớp văn bản tuyển dụng chuẩn CV: Tờ Hồ sơ Tuyển dụng (Executive Job Dossier) */}
      <JobDossierDocument
        job={job}
        company={company}
        todayVn={todayVn}
        actions={actions}
        isCompanySuspended={isCompanySuspended}
        isAnyActionPending={isAnyActionPending}
        onRequestCloseJob={handleOpenCloseDialog}
      />

      {/* Hộp thoại xác nhận Gửi duyệt / Gửi duyệt lại */}
      <SubmitJobConfirmDialog
        open={submitDialogOpen}
        job={job}
        isSubmitting={submitMutation.isPending}
        error={submitDialogError}
        editTo={actions.edit.canEdit ? editPath : undefined}
        onClose={() => setSubmitDialogOpen(false)}
        onConfirm={handleConfirmSubmit}
      />

      {/* Hộp thoại xác nhận Đóng tin thủ công */}
      <CloseJobConfirmDialog
        open={closeDialogOpen}
        job={job}
        isCompanySuspended={isCompanySuspended}
        isClosing={closeMutation.isPending}
        error={closeDialogError}
        onClose={() => setCloseDialogOpen(false)}
        onConfirm={handleConfirmClose}
      />
    </div>
  );
}
