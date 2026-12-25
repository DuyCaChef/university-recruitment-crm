import { useEffect, useState, type ReactElement } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  Circle,
  Info,
  Lock,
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
import {
  CloseJobConfirmDialog,
  SubmitJobConfirmDialog,
} from "../components/EmployerJobActionDialogs";
import { EmployerOnboardingGateBanner } from "../components/EmployerOnboardingGateBanner";
import { JobDossierDocument } from "../components/JobDossierContent";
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
 * - Lớp chính: Tờ Hồ sơ Tuyển dụng chuẩn CV 2 cột (`JobDossierDocument`).
 * - Đủ 5 trạng thái trang và tuân thủ chặt BR-JOB-15, quy tắc SUSPENDED, UTC+7.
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

  const [actionNotice, setActionNotice] = useState<string | null>(
    routeState?.notice ?? null,
  );
  const [actionError, setActionError] = useState<string | null>(null);
  const [submitDialogOpen, setSubmitDialogOpen] = useState(false);
  const [closeDialogOpen, setCloseDialogOpen] = useState(false);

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

  const handleConfirmSubmit = (): void => {
    setActionNotice(null);
    setActionError(null);
    const wasResubmit = job.status === "REJECTED";

    submitMutation.mutate(job.id, {
      onSuccess: () => {
        setSubmitDialogOpen(false);
        setActionNotice(
          wasResubmit
            ? "Đã gửi duyệt lại tin tuyển dụng thành công. Tin hiện đang chờ Career Center AGU thẩm định lại."
            : "Đã gửi tin tuyển dụng thành công. Tin hiện đang chờ Career Center AGU xét duyệt.",
        );
      },
      onError: (error) => {
        setSubmitDialogOpen(false);
        const status = isAxiosError(error) ? error.response?.status : undefined;

        if (status === 403) {
          void queryClient.invalidateQueries({
            queryKey: COMPANY_QUERY_KEYS.me(),
          });
        } else if (status === 409) {
          void jobQuery.refetch();
        }

        setActionError(
          extractApiErrorMessage(
            error,
            "Không thể gửi duyệt tin tuyển dụng. Vui lòng kiểm tra lại điều kiện và thử lại.",
          ),
        );
      },
    });
  };

  const handleConfirmClose = (): void => {
    setActionNotice(null);
    setActionError(null);

    closeMutation.mutate(job.id, {
      onSuccess: () => {
        setCloseDialogOpen(false);
        setActionNotice(
          "Đã đóng tin tuyển dụng thành công. Tin đã ngừng hiển thị công khai và ngừng nhận hồ sơ ứng tuyển mới.",
        );
      },
      onError: (error) => {
        setCloseDialogOpen(false);
        const status = isAxiosError(error) ? error.response?.status : undefined;

        if (status === 409) {
          void jobQuery.refetch();
        }

        setActionError(
          extractApiErrorMessage(
            error,
            "Không thể đóng tin tuyển dụng. Vui lòng tải lại trang và thử lại.",
          ),
        );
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
      {/* Lớp vận hành CRM: Header + Tiến trình vòng đời + Cụm thao tác duy nhất */}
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

          {/* Cụm nút thao tác vòng đời duy nhất */}
          <div className="flex flex-wrap items-center gap-2.5 desktop:shrink-0 desktop:justify-end">
            <JobModeSwitch
              mode="view"
              appearance="hero"
              onView={() => undefined}
              onEdit={() =>
                navigate(`/employer/jobs/${job.id}/edit`, {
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
                disabled={!actions.submit.allowed || isAnyActionPending}
                isLoading={submitMutation.isPending}
                title={actions.submit.reason ?? actions.submit.label}
                onClick={() => setSubmitDialogOpen(true)}
                className="min-h-[40px] border-sand bg-sand px-4 font-semibold text-[var(--c-signature-hero-from)] shadow-sm transition-colors hover:border-white hover:bg-white hover:text-[var(--c-signature-hero-from)] active:bg-brand-50 disabled:border-white/20 disabled:bg-white/10 disabled:text-white/60"
              >
                {actions.submit.allowed ? (
                  <Send className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Lock className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{actions.submit.label}</span>
              </Button>
            )}

            {actions.close.visible && (
              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={!actions.close.allowed || isAnyActionPending}
                isLoading={closeMutation.isPending}
                title={
                  actions.close.reason ??
                  "Chủ động đóng tin tuyển dụng này (không thể mở lại)"
                }
                onClick={() => setCloseDialogOpen(true)}
                className="min-h-[40px] shadow-sm"
              >
                <Archive className="h-4 w-4" aria-hidden="true" />
                <span>{actions.close.label}</span>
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

      {/* Thông báo kết quả thao tác / lỗi */}
      {actionNotice && (
        <Alert variant="success" title="Thành công">
          {actionNotice}
        </Alert>
      )}

      {actionError && (
        <Alert variant="danger" title="Không thể thực hiện thao tác">
          <div className="space-y-2">
            <p>{actionError}</p>
            {!isCompanyApproved && (
              <Link
                to={gateCopy.primaryCtaTo}
                className="inline-flex items-center gap-1 font-semibold underline underline-offset-2"
              >
                {gateCopy.primaryCtaLabel}
              </Link>
            )}
          </div>
        </Alert>
      )}

      {job.status === "DRAFT" && (
        <section className="flex flex-col gap-4 rounded-panel border border-line border-l-4 border-l-sage bg-surface p-5 shadow-sm md:flex-row md:items-center md:justify-between md:p-6">
          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-h3 text-ink">Sẵn sàng gửi duyệt?</h2>
              <span
                className={`rounded-pill px-2.5 py-1 text-caption font-bold tabular-nums ${
                  readinessCount === readinessChecklist.length
                    ? "bg-success-bg text-success-ink"
                    : "bg-warning-bg text-warning-ink"
                }`}
              >
                {readinessCount}/{readinessChecklist.length} tiêu chí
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
                      className="h-4 w-4 shrink-0 text-ink-3"
                      aria-hidden="true"
                    />
                  )}
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex max-w-sm items-start gap-3 rounded-card border border-info-border bg-info-bg p-4 text-info-ink">
            <Info className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div className="space-y-1">
              <h3 className="text-small font-bold">Quy trình tiếp theo</h3>
              <p className="text-caption">
                Sau khi gửi, tin sẽ chuyển sang Chờ duyệt và tạm khóa chỉnh sửa
                trong khi Career Center AGU thẩm định.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Cảnh báo ngữ cảnh theo trạng thái vòng đời */}
      {job.status === "REJECTED" && (
        <Alert
          variant="danger"
          title="Tin tuyển dụng đã bị Career Center AGU từ chối"
        >
          <div className="space-y-2">
            <p className="whitespace-pre-line font-medium">
              {job.rejectionReason ||
                "Chưa có ghi chú lý do chi tiết. Vui lòng rà soát lại nội dung tin và gửi duyệt lại."}
            </p>
            {actions.edit.canEdit && (
              <p className="text-caption">
                Hãy bấm <strong className="font-semibold">Chỉnh sửa</strong> để
                cập nhật nội dung (trạng thái vẫn giữ là Bị từ chối), sau đó bấm{" "}
                <strong className="font-semibold">Gửi duyệt lại</strong> để
                Career Center thẩm định.
              </p>
            )}
          </div>
        </Alert>
      )}

      {actions.needsDeadlineRenewal && (
        <Alert
          variant="warning"
          title="Cần gia hạn hạn nộp hồ sơ trước khi gửi duyệt"
        >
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
        isCompanyApproved={isCompanyApproved}
        isCompanySuspended={isCompanySuspended}
        isAnyActionPending={isAnyActionPending}
        onRequestCloseJob={() => setCloseDialogOpen(true)}
      />

      {/* Hộp thoại xác nhận Gửi duyệt / Gửi duyệt lại */}
      <SubmitJobConfirmDialog
        open={submitDialogOpen}
        job={job}
        isSubmitting={submitMutation.isPending}
        onClose={() => setSubmitDialogOpen(false)}
        onConfirm={handleConfirmSubmit}
      />

      {/* Hộp thoại xác nhận Đóng tin thủ công */}
      <CloseJobConfirmDialog
        open={closeDialogOpen}
        job={job}
        isCompanySuspended={isCompanySuspended}
        isClosing={closeMutation.isPending}
        onClose={() => setCloseDialogOpen(false)}
        onConfirm={handleConfirmClose}
      />
    </div>
  );
}
