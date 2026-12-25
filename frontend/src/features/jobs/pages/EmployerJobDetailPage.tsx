import { useState, type ReactElement } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  ArrowLeft,
  Award,
  BadgeCheck,
  Banknote,
  CalendarClock,
  Check,
  Clock,
  FileText,
  Info,
  Lock,
  Pencil,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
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
import { cn } from "@/shared/lib/cn";
import { formatDateTime } from "@/shared/lib/formatDate";
import {
  CloseJobConfirmDialog,
  SubmitJobConfirmDialog,
} from "../components/EmployerJobActionDialogs";
import { EmployerOnboardingGateBanner } from "../components/EmployerOnboardingGateBanner";
import {
  JobDeadlineInfo,
  JobEmploymentMeta,
  JobStatusHeroBadge,
} from "../components/JobStatusIndicator";
import {
  EMPLOYMENT_TYPE_LABELS,
  evaluateJobLifecycleActions,
  formatDateOnlyVi,
  formatJobSalaryRange,
  getEmployerOnboardingGateCopy,
  getTodayVnDateString,
  WORK_MODE_LABELS,
} from "../constants/jobDisplay";
import {
  useCloseEmployerJob,
  useMyJobDetail,
  useSubmitEmployerJob,
} from "../hooks/useEmployerJobs";

interface DetailLocationState {
  from?: string;
  notice?: string;
}

/**
 * EmployerJobDetailPage — Trang Chi tiết & Điều phối vòng đời tin tuyển dụng (/employer/jobs/:jobId).
 * - Đủ 5 trạng thái trang (Skeleton, Có dữ liệu, Trống/404, Lỗi + Thử lại, Không có quyền 403).
 * - Thực thi đầy đủ ma trận Module 06:
 *   - DRAFT / REJECTED: xem, chỉnh sửa đầy đủ, gửi duyệt / gửi duyệt lại (khóa khi chưa APPROVED hoặc quá hạn nộp).
 *   - PUBLISHED: chỉ sửa mô tả (nếu còn hạn), luôn cho phép Đóng tin thủ công (KỂ CẢ khi công ty SUSPENDED).
 *   - PENDING_APPROVAL: khóa sửa & hiển thị lý do chờ duyệt.
 *   - CLOSED: khóa sửa, KHÔNG có nút mở lại trong P0 (BR-JOB-15).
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

  if (jobQuery.isPending) {
    return (
      <div
        role="status"
        aria-label="Đang tải chi tiết tin tuyển dụng"
        className="mx-auto max-w-7xl space-y-5"
      >
        <div className="h-40 animate-pulse rounded-panel border border-line bg-surface" />
        <div className="grid grid-cols-1 gap-6 desktop:grid-cols-12">
          <div className="space-y-5 desktop:col-span-8">
            <div className="h-64 animate-pulse rounded-panel border border-line bg-surface" />
            <div className="h-40 animate-pulse rounded-panel border border-line bg-surface" />
          </div>
          <div className="space-y-4 desktop:col-span-4">
            <div className="h-52 animate-pulse rounded-panel border border-line bg-surface" />
            <div className="h-48 animate-pulse rounded-panel border border-line bg-surface" />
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
      {/* CRM Workspace Command Header — AGU Signature Hero đồng bộ Tạo & Sửa */}
      <header className="agu-signature-hero rounded-panel border border-brand-700/20 p-5 text-white shadow-md md:p-6">
        <div className="flex flex-col gap-4 desktop:flex-row desktop:items-start desktop:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <Link
              to={backTo}
              aria-label="Quay lại danh sách tin tuyển dụng"
              title="Quay lại danh sách tin"
              className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-button border border-white/25 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sand"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>

            {company?.logoUrl ? (
              <img
                src={company.logoUrl}
                alt={`Logo ${companyName}`}
                className="hidden h-12 w-12 shrink-0 rounded-input border border-white/25 bg-surface object-cover md:block"
              />
            ) : (
              <div className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-input border border-white/25 bg-white/15 text-small font-bold text-sand md:flex">
                {getCompanyInitials(companyName)}
              </div>
            )}

            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <JobStatusHeroBadge status={job.status} />
                {job.isExpired && (
                  <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-pill border border-warning-border bg-warning-bg px-2.5 py-0.5 text-caption font-semibold text-warning-ink">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Quá hạn nộp (chờ tự đóng)</span>
                  </span>
                )}
                {isCompanyApproved && (
                  <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-pill border border-white/25 bg-white/15 px-2.5 py-0.5 text-caption font-semibold text-sand">
                    <BadgeCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Đối tác xác thực AGU</span>
                  </span>
                )}
              </div>

              <h1 className="text-h2 text-white">{job.title}</h1>
              <p className="text-small text-white/80">
                {companyName} •{" "}
                <span className="font-mono text-mono">
                  {job.id.slice(0, 8)}…
                </span>
              </p>
            </div>
          </div>

          {/* Nhóm nút thao tác chính trên Header */}
          <div className="flex flex-wrap items-center gap-2.5 desktop:shrink-0 desktop:justify-end">
            {/* Nút Chỉnh sửa / Sửa mô tả (DRAFT, REJECTED, PUBLISHED còn hạn) */}
            {(job.status === "DRAFT" ||
              job.status === "REJECTED" ||
              job.status === "PUBLISHED") &&
              (actions.edit.canEdit ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isAnyActionPending}
                  onClick={() =>
                    navigate(`/employer/jobs/${job.id}/edit`, {
                      state: { from: backTo },
                    })
                  }
                  className="min-h-[40px] border-white/30 bg-white/10 text-white hover:border-white/50 hover:bg-white/20 hover:text-white"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  <span>{actions.edit.actionLabel}</span>
                </Button>
              ) : (
                <span
                  title={actions.edit.lockReason ?? undefined}
                  aria-label={`${actions.edit.actionLabel} đang khóa: ${actions.edit.lockReason ?? ""}`}
                  className="inline-flex min-h-[40px] cursor-not-allowed items-center gap-1.5 rounded-button border border-white/20 bg-white/5 px-3.5 text-small font-medium text-white/60"
                >
                  <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{actions.edit.actionLabel}</span>
                </span>
              ))}

            {/* Nút Gửi duyệt / Gửi duyệt lại (DRAFT / REJECTED) */}
            {actions.submit.visible && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={!actions.submit.allowed || isAnyActionPending}
                isLoading={submitMutation.isPending}
                title={actions.submit.reason ?? actions.submit.label}
                onClick={() => setSubmitDialogOpen(true)}
                className="min-h-[40px] bg-white font-semibold text-brand-900 shadow-sm hover:bg-brand-50 hover:text-brand-900 active:bg-brand-100 disabled:bg-white/20 disabled:text-white/70"
              >
                {actions.submit.allowed ? (
                  <Send className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Lock className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{actions.submit.label}</span>
              </Button>
            )}

            {/* Nút Đóng tin (PUBLISHED) — KHÔNG khóa khi công ty đang SUSPENDED */}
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

        {/* Thanh tiến trình vòng đời 4 bước */}
        <ol
          aria-label="Trạng thái vòng đời tin tuyển dụng"
          className="mt-4 grid grid-cols-2 gap-2.5 border-t border-white/15 pt-4 desktop:grid-cols-4"
        >
          {lifecycleSteps.map((item) => (
            <li
              key={item.step}
              aria-current={item.state === "active" ? "step" : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-input border px-3.5 py-2.5 text-caption transition-colors",
                item.state === "active"
                  ? "border-white bg-white font-bold text-brand-900 shadow-sm"
                  : item.state === "done"
                    ? "border-white/30 bg-white/15 font-semibold text-white"
                    : "border-white/20 bg-white/10 font-medium text-white/90",
              )}
            >
              <span
                className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-pill font-mono text-caption font-bold",
                  item.state === "active"
                    ? "bg-brand-600 text-white"
                    : item.state === "done"
                      ? "bg-sand text-[var(--c-signature-hero-from)]"
                      : "bg-white/20 text-white",
                )}
              >
                {item.state === "done" ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  item.step
                )}
              </span>
              <span className="truncate">{item.label}</span>
            </li>
          ))}
        </ol>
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

      {/* Bố cục 2 cột Desktop */}
      <div className="grid grid-cols-1 gap-6 desktop:grid-cols-12">
        {/* Cột nội dung chính */}
        <div className="min-w-0 space-y-5 desktop:col-span-8">
          {/* Cảnh báo ngữ cảnh theo đúng trạng thái vòng đời */}
          {job.status === "REJECTED" && (
            <Alert
              variant="danger"
              title="Tin tuyển dụng đã bị Career Center AGU từ chối"
            >
              <div className="space-y-2.5">
                <p className="whitespace-pre-line font-medium">
                  {job.rejectionReason ||
                    "Chưa có ghi chú lý do chi tiết. Vui lòng rà soát lại nội dung tin và gửi duyệt lại."}
                </p>
                {actions.edit.canEdit && (
                  <p className="text-caption">
                    Hãy bấm{" "}
                    <strong className="font-semibold">Chỉnh sửa</strong> để cập
                    nhật nội dung (trạng thái vẫn giữ là Bị từ chối), sau đó bấm{" "}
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
                  Khi tin đang ở trạng thái <strong>Đang tuyển</strong>, hệ
                  thống chỉ cho phép cập nhật trực tiếp phần{" "}
                  <strong>Mô tả công việc</strong> (các thông tin khác đã khóa).
                  {isCompanySuspended &&
                    " Lưu ý: do doanh nghiệp đang tạm ngưng, chức năng sửa mô tả tạm khóa — bạn vẫn có thể bấm Đóng tin tuyển dụng."}
                </span>
              </div>
            </Alert>
          )}

          {job.status === "PUBLISHED" && job.isExpired && (
            <Alert
              variant="warning"
              title="Tin đang tuyển đã quá hạn nộp hồ sơ"
            >
              Hạn nộp ({formatDateOnlyVi(job.deadline)}) đã qua theo giờ Việt
              Nam (UTC+7). Hệ thống đã khóa chỉnh sửa nội dung và sẽ tự động
              đóng tin; bạn cũng có thể bấm{" "}
              <strong className="font-semibold">Đóng tin tuyển dụng</strong> để
              đóng ngay.
            </Alert>
          )}

          {job.status === "CLOSED" && (
            <Alert
              variant="info"
              title="Tin tuyển dụng đã đóng — không thể chỉnh sửa hoặc mở lại"
            >
              Tin đã ngừng hiển thị công khai và ngừng tiếp nhận hồ sơ ứng tuyển
              mới. Phiên bản hiện tại không hỗ trợ mở lại tin đã đóng
              (nếu cần tuyển đợt mới, vui lòng tạo tin tuyển dụng mới).
            </Alert>
          )}

          {/* Thẻ Mô tả công việc — Brand Teal */}
          <section className="overflow-hidden rounded-panel border border-line bg-surface shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-200/70 bg-brand-50/75 px-5 py-4 md:px-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-input bg-brand-600 text-white shadow-sm">
                  <FileText className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-h3 text-ink">Mô tả công việc</h2>
                  <p className="text-caption text-ink-2">
                    Thông tin chi tiết vị trí, yêu cầu và quyền lợi dành cho
                    sinh viên AGU.
                  </p>
                </div>
              </div>

              {actions.edit.canEdit && (
                <Link
                  to={`/employer/jobs/${job.id}/edit`}
                  state={{ from: backTo }}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-button border border-brand-200 bg-surface px-3 text-caption font-semibold text-brand-700 transition-colors hover:border-brand-600 hover:bg-brand-600 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                >
                  <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{actions.edit.actionLabel}</span>
                </Link>
              )}
            </div>

            <div className="space-y-4 p-5 md:p-6">
              <JobEmploymentMeta
                employmentType={job.employmentType}
                workMode={job.workMode}
                location={job.location}
              />

              <div className="max-w-prose whitespace-pre-line text-body leading-relaxed text-ink">
                {job.description}
              </div>
            </div>
          </section>

          {/* Thẻ Kỹ năng yêu cầu — Mauve + Award */}
          <section className="overflow-hidden rounded-panel border border-line bg-surface shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-mauve-100/65 px-5 py-4 md:px-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-input bg-mauve-ink text-surface shadow-sm">
                  <Award className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-h3 text-ink">Kỹ năng yêu cầu</h2>
                  <p className="text-caption text-ink-2">
                    Bộ kỹ năng phục vụ đối chiếu độ phù hợp và tìm kiếm việc làm.
                  </p>
                </div>
              </div>
              <span className="rounded-pill border border-line bg-surface px-2.5 py-0.5 text-caption font-semibold tabular-nums text-mauve-ink">
                {job.skills.length} kỹ năng
              </span>
            </div>

            <div className="p-5 md:p-6">
              {job.skills.length === 0 ? (
                <p className="rounded-card border border-dashed border-line-strong bg-canvas px-4 py-5 text-center text-small text-ink-2">
                  Tin tuyển dụng chưa khai báo kỹ năng yêu cầu cụ thể.
                </p>
              ) : (
                <ul className="flex flex-wrap gap-2">
                  {job.skills.map((skill) => (
                    <li
                      key={skill.id}
                      className="inline-flex items-center gap-2 rounded-card border border-line bg-mauve-100/45 px-3 py-2 text-small"
                    >
                      <span className="font-semibold text-ink">
                        {skill.skillName}
                      </span>
                      {skill.requiredLevel && (
                        <span className="rounded-pill border border-line bg-surface px-2 py-0.5 text-caption font-medium text-mauve-ink">
                          {skill.requiredLevel}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>

        {/* Cột phụ phải: Tóm tắt & Thông tin kiểm duyệt */}
        <aside className="space-y-4 desktop:col-span-4 desktop:sticky desktop:top-20 desktop:self-start">
          {/* Card 1: Tóm tắt tuyển dụng — Sand/Clay */}
          <section className="overflow-hidden rounded-panel border border-line border-t-4 border-t-clay-600 bg-surface shadow-sm">
            <div className="flex items-center gap-2 border-b border-line bg-sand-100/50 px-5 py-3.5">
              <Banknote className="h-4 w-4 shrink-0 text-clay-600" aria-hidden="true" />
              <h2 className="text-small font-bold uppercase tracking-wider text-clay-ink">
                Tóm tắt tuyển dụng
              </h2>
            </div>

            <dl className="divide-y divide-line px-5 text-small">
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-ink-3">Mức lương</dt>
                <dd className="rounded-pill bg-clay-100 px-2.5 py-0.5 font-bold tabular-nums text-clay-ink">
                  {formatJobSalaryRange(job.salaryMin, job.salaryMax)}
                </dd>
              </div>

              <div className="flex items-start justify-between gap-3 py-3">
                <dt className="text-ink-3">Hạn nộp</dt>
                <dd className="text-right">
                  <JobDeadlineInfo
                    deadline={job.deadline}
                    status={job.status}
                    isExpired={job.isExpired}
                    todayVn={todayVn}
                  />
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-ink-3">Loại hình</dt>
                <dd className="font-semibold text-ink">
                  {EMPLOYMENT_TYPE_LABELS[job.employmentType]}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-ink-3">Hình thức</dt>
                <dd className="font-medium text-ink">
                  {job.workMode
                    ? WORK_MODE_LABELS[job.workMode]
                    : "Không chỉ định"}
                </dd>
              </div>

              <div className="flex items-start justify-between gap-3 py-3">
                <dt className="shrink-0 text-ink-3">Địa điểm</dt>
                <dd className="text-right font-medium text-ink">
                  {job.location || "Chưa xác định"}
                </dd>
              </div>
            </dl>
          </section>

          {/* Card 2: Thông tin kiểm duyệt & Lịch sử */}
          <section className="overflow-hidden rounded-panel border border-line border-t-4 border-t-brand-600 bg-surface shadow-sm">
            <div className="flex items-center gap-2 border-b border-line bg-brand-50/55 px-5 py-3.5">
              <ShieldCheck className="h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
              <h2 className="text-small font-bold uppercase tracking-wider text-brand-700">
                Kiểm duyệt &amp; Lịch sử
              </h2>
            </div>

            <dl className="divide-y divide-line px-5 text-small">
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-ink-3">Mã tin</dt>
                <dd className="font-mono text-mono text-ink" title={job.id}>
                  {job.id.slice(0, 8)}…
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="inline-flex items-center gap-1.5 text-ink-3">
                  <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ngày tạo</span>
                </dt>
                <dd className="tabular-nums text-ink">
                  {formatDateTime(job.createdAt)}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="inline-flex items-center gap-1.5 text-ink-3">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Cập nhật</span>
                </dt>
                <dd className="tabular-nums text-ink">
                  {formatDateTime(job.updatedAt)}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-ink-3">Đơn vị duyệt</dt>
                <dd className="font-medium text-ink">
                  {job.reviewedBy || "Chưa xét duyệt"}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-ink-3">Thời điểm duyệt</dt>
                <dd className="tabular-nums text-ink">
                  {job.reviewedAt ? formatDateTime(job.reviewedAt) : "—"}
                </dd>
              </div>
            </dl>
          </section>

          {/* Card 3: Khối nhấn riêng khi SUSPENDED nhưng tin vẫn PUBLISHED (tránh khóa nhầm nút Đóng tin) */}
          {job.status === "PUBLISHED" && isCompanySuspended && actions.close.allowed && (
            <section className="space-y-3 rounded-panel border border-danger-border bg-danger-bg p-4 shadow-sm">
              <div className="flex items-start gap-2 text-danger-ink">
                <AlertCircle
                  className="mt-0.5 h-4.5 w-4.5 shrink-0"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <h3 className="text-small font-bold">
                    Dừng tuyển dụng khi tài khoản tạm ngưng
                  </h3>
                  <p className="text-caption leading-relaxed">
                    Dù doanh nghiệp đang tạm ngưng tạo/sửa/gửi tin mới, bạn vẫn
                    được phép chủ động đóng tin đang tuyển này bất cứ lúc nào.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="danger"
                size="sm"
                fullWidth
                disabled={isAnyActionPending}
                onClick={() => setCloseDialogOpen(true)}
              >
                <Archive className="h-4 w-4" aria-hidden="true" />
                <span>Đóng tin tuyển dụng ngay</span>
              </Button>
            </section>
          )}
        </aside>
      </div>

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
