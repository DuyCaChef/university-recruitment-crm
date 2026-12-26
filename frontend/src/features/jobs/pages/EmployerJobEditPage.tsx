import { useEffect, useMemo, useState, type ReactElement } from "react";
import { useForm, type UseFormSetError } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  GitCompareArrows,
  Info,
  Lock,
  PencilLine,
  RefreshCw,
  Save,
  ShieldAlert,
} from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FormDialog } from "@/components/ui/FormDialog";
import {
  COMPANY_QUERY_KEYS,
  useMyCompany,
} from "@/features/companies/hooks/useCompanyQueries";
import { getCompanyInitials } from "@/features/companies/utils/verificationDisplay";
import { usePermission } from "@/shared/hooks/usePermission";
import { extractApiErrorMessage } from "@/shared/lib/apiError";
import { EMPLOYER_JOB_QUERY_KEYS } from "../api/queryKeys";
import { EmployerJobForm } from "../components/EmployerJobForm";
import { EditingActionBar } from "../components/EditingActionBar";
import { EmployerOnboardingGateBanner } from "../components/EmployerOnboardingGateBanner";
import { JobModeSwitch } from "../components/JobModeSwitch";
import { JobStatusHeroBadge } from "../components/JobStatusIndicator";
import {
  evaluateJobEditAccess,
  getEmployerOnboardingGateCopy,
  getTodayVnDateString,
} from "../constants/jobDisplay";
import { useMyJobDetail, useUpdateEmployerJob } from "../hooks/useEmployerJobs";
import {
  buildUpdateJobPayload,
  createEmployerJobSchema,
  createPublishedDescriptionOnlySchema,
  DEFAULT_EMPLOYER_JOB_FORM_VALUES,
  jobToFormValues,
  type EmployerJobFormValues,
} from "../schemas/jobForm.schema";
import type { EmployerJobItem } from "../types";

interface EditJobLocationState {
  from?: string;
}

const EDIT_FORM_ID = "employer-job-edit-form";

function countDirtyFields(value: unknown): number {
  if (value === true) return 1;
  if (Array.isArray(value)) {
    return value.reduce((count, item) => count + countDirtyFields(item), 0);
  }
  if (value && typeof value === "object") {
    return Object.values(value).reduce(
      (count, item) => count + countDirtyFields(item),
      0,
    );
  }
  return 0;
}

function mapServerValidationErrorsToFields(
  error: unknown,
  setError: UseFormSetError<EmployerJobFormValues>,
): void {
  if (!isAxiosError<{ message?: string | string[] }>(error)) return;
  const rawMessage = error.response?.data?.message;
  const messages = Array.isArray(rawMessage)
    ? rawMessage
    : typeof rawMessage === "string"
      ? [rawMessage]
      : [];

  for (const msg of messages) {
    const lower = msg.toLowerCase();
    if (lower.includes("tiêu đề") || lower.includes("title")) {
      setError("title", { type: "server", message: msg });
    } else if (lower.includes("mô tả") || lower.includes("description")) {
      setError("description", { type: "server", message: msg });
    } else if (
      lower.includes("loại hình") ||
      lower.includes("employmenttype")
    ) {
      setError("employmentType", { type: "server", message: msg });
    } else if (lower.includes("hình thức") || lower.includes("workmode")) {
      setError("workMode", { type: "server", message: msg });
    } else if (lower.includes("địa điểm") || lower.includes("location")) {
      setError("location", { type: "server", message: msg });
    } else if (lower.includes("salarymax") || lower.includes("lương tối đa")) {
      setError("salaryMax", { type: "server", message: msg });
    } else if (lower.includes("salarymin") || lower.includes("lương tối thiểu")) {
      setError("salaryMin", { type: "server", message: msg });
    } else if (lower.includes("deadline") || lower.includes("hạn nộp")) {
      setError("deadline", { type: "server", message: msg });
    } else if (lower.includes("kỹ năng") || lower.includes("skill")) {
      setError("skills", { type: "server", message: msg });
    }
  }
}

interface EmployerJobEditContentProps {
  job: EmployerJobItem;
  backTo: string;
}

function EmployerJobEditContent({
  job,
  backTo,
}: EmployerJobEditContentProps): ReactElement {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const companyQuery = useMyCompany();
  const company = companyQuery.data;
  const isCompanyApproved = company?.verificationStatus === "APPROVED";
  const canUpdatePermission = usePermission("JOB_UPDATE");
  const gateCopy = getEmployerOnboardingGateCopy(
    company?.displayVerificationState,
  );

  const editAccess = evaluateJobEditAccess(job, {
    isCompanyApproved,
    isCompanyLoading: companyQuery.isPending,
    canUpdatePermission,
  });

  const isDescriptionOnly = editAccess.mode === "description_only";
  const isFormLocked =
    companyQuery.isPending || companyQuery.isError || !editAccess.canEdit;

  const updateJobMutation = useUpdateEmployerJob();
  const [serverError, setServerError] = useState<string | null>(null);
  const [serverErrorIsEligibility, setServerErrorIsEligibility] =
    useState(false);
  const [statusConflictMessage, setStatusConflictMessage] = useState<
    string | null
  >(null);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [confirmViewOpen, setConfirmViewOpen] = useState(false);

  const schema = useMemo(
    () =>
      isDescriptionOnly
        ? createPublishedDescriptionOnlySchema()
        : createEmployerJobSchema(getTodayVnDateString),
    [isDescriptionOnly],
  );

  const initialValues = useMemo(
    () => jobToFormValues(job) ?? DEFAULT_EMPLOYER_JOB_FORM_VALUES,
    [job],
  );

  const form = useForm<EmployerJobFormValues>({
    resolver: zodResolver(schema),
    mode: "onBlur",
    values: initialValues,
  });

  const detailPath = `/employer/jobs/${job.id}`;
  const dirtyCount = countDirtyFields(form.formState.dirtyFields);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `✎ Đang sửa • ${job.title}`;
    return () => {
      document.title = previousTitle;
    };
  }, [job.title]);

  useEffect(() => {
    if (!form.formState.isDirty) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent): void => {
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [form.formState.isDirty]);

  const handleRequestCancel = (): void => {
    if (form.formState.isDirty && !updateJobMutation.isPending) {
      setConfirmLeaveOpen(true);
      return;
    }
    navigate(detailPath, { state: { from: backTo } });
  };

  const handleRequestView = (): void => {
    if (form.formState.isDirty && !updateJobMutation.isPending) {
      setConfirmViewOpen(true);
      return;
    }
    navigate(detailPath, { state: { from: backTo } });
  };

  const handleSubmitUpdate = (values: EmployerJobFormValues): void => {
    if (isFormLocked) return;

    setServerError(null);
    setServerErrorIsEligibility(false);
    setStatusConflictMessage(null);

    const mode = isDescriptionOnly ? "description_only" : "full";
    const payload = buildUpdateJobPayload(job, values, mode);

    if (!payload) {
      navigate(detailPath, {
        replace: true,
        state: {
          from: backTo,
          notice: "Không có thay đổi nào mới cần cập nhật.",
        },
      });
      return;
    }

    updateJobMutation.mutate(
      { jobId: job.id, payload },
      {
        onSuccess: (updatedJob) => {
          const successMessage =
            updatedJob.status === "REJECTED"
              ? "Đã lưu thay đổi nội dung tin. Trạng thái vẫn là Bị từ chối cho đến khi bạn bấm Gửi duyệt lại."
              : updatedJob.status === "PUBLISHED"
                ? "Đã cập nhật mô tả công việc cho tin đang tuyển thành công."
                : "Đã lưu cập nhật cho tin tuyển dụng nháp thành công.";

          navigate(`/employer/jobs/${updatedJob.id}`, {
            replace: true,
            state: {
              from: backTo,
              notice: successMessage,
            },
          });
        },
        onError: (error) => {
          const status = isAxiosError(error)
            ? error.response?.status
            : undefined;

          if (status === 403) {
            setServerErrorIsEligibility(true);
            setServerError(
              extractApiErrorMessage(
                error,
                "Doanh nghiệp chưa được xác minh pháp nhân (APPROVED), đang tạm ngưng hoặc tài khoản thiếu quyền JOB_UPDATE.",
              ),
            );
            void queryClient.invalidateQueries({
              queryKey: COMPANY_QUERY_KEYS.me(),
            });
            return;
          }

          const message = extractApiErrorMessage(
            error,
            "Không thể lưu thay đổi tin tuyển dụng. Dữ liệu bạn vừa sửa vẫn được giữ nguyên.",
          );

          const isConcurrentStatusConflict =
            status === 409 ||
            (status === 400 &&
              /không thể chỉnh sửa.*trạng thái|chỉ được phép chỉnh sửa trực tiếp trường description/i.test(
                message,
              ));

          if (isConcurrentStatusConflict) {
            setStatusConflictMessage(message);
            void queryClient.invalidateQueries({
              queryKey: EMPLOYER_JOB_QUERY_KEYS.detail(job.id),
            });
            void queryClient.invalidateQueries({
              queryKey: EMPLOYER_JOB_QUERY_KEYS.lists(),
            });
            return;
          }

          if (status === 400) {
            mapServerValidationErrorsToFields(error, form.setError);
          }

          setServerError(message);
        },
      },
    );
  };

  const companyName = company?.name?.trim() || "Doanh nghiệp đối tác";
  const saveButtonLabel = isDescriptionOnly
    ? "Lưu mô tả"
    : "Lưu thay đổi";

  const footerNote =
    job.status === "REJECTED"
      ? "Khi lưu, trạng thái tin vẫn giữ nguyên là Bị từ chối — bạn cần gửi duyệt lại sau khi hoàn tất chỉnh sửa."
      : job.status === "PUBLISHED"
        ? "Tin đang tuyển chỉ cho phép cập nhật trực tiếp phần Mô tả công việc."
        : "Thay đổi được lưu trực tiếp vào Bản nháp; bạn có thể gửi Career Center AGU duyệt khi sẵn sàng.";

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <header className="rounded-panel border border-brand-700/20 bg-[var(--c-signature-hero-from)] p-5 text-white shadow-md md:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={handleRequestCancel}
              aria-label="Quay lại chi tiết tin tuyển dụng"
              title="Quay lại chi tiết tin"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-button border border-white/25 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sand"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>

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
                <span className="inline-flex items-center gap-1.5 rounded-pill border border-warning-border bg-warning-bg px-2.5 py-1 text-caption font-bold tracking-wide text-warning-ink">
                  <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                  ĐANG CHỈNH SỬA
                </span>
                <JobStatusHeroBadge status={job.status} />
                {isCompanyApproved && (
                  <span                   className="inline-flex items-center gap-1 whitespace-nowrap rounded-pill border border-sand bg-sand px-2.5 py-0.5 text-caption font-semibold text-[var(--c-signature-hero-from)] shadow-sm">
                    <BadgeCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Đối tác xác thực AGU</span>
                  </span>
                )}
              </div>
              <h1 className="mt-1 truncate text-h2 text-white">
                {job.title}
              </h1>
              <p className="mt-0.5 truncate text-small text-white/80">
                {companyName}
              </p>
            </div>
          </div>

          <div className="flex flex-col items-start gap-2 md:items-end">
            <JobModeSwitch
              mode="edit"
              appearance="hero"
              onView={handleRequestView}
              onEdit={() => undefined}
            />
            <p className="text-caption font-medium text-white/80">
              {job.status === "DRAFT"
                ? "Bản nháp • Bước 1/4"
                : job.status === "REJECTED"
                  ? "Bị từ chối • Bước 1/4"
                  : "Đang tuyển • Chỉ sửa mô tả"}
              {" — "}
              thay đổi chỉ có hiệu lực khi bạn bấm Lưu
            </p>
          </div>
        </div>
      </header>

      {/* Onboarding Gate Banner khi doanh nghiệp chưa APPROVED */}
      <EmployerOnboardingGateBanner
        company={company}
        isLoading={companyQuery.isPending}
      />

      {/* Cảnh báo xung đột khi tin tuyển dụng vừa bị đổi trạng thái ở phiên làm việc khác */}
      {statusConflictMessage && (
        <Alert
          variant="warning"
          title="Xung đột trạng thái — Tin tuyển dụng vừa thay đổi trên máy chủ"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-start gap-2">
              <GitCompareArrows
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>
                {statusConflictMessage} Hệ thống đã đồng bộ lại trạng thái mới
                nhất của tin.
              </span>
            </span>
            <Link to={detailPath} state={{ from: backTo }}>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="bg-surface"
              >
                <span>Xem trạng thái mới của tin</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </Link>
          </div>
        </Alert>
      )}

      {/* Lỗi kiểm tra điều kiện công ty */}
      {companyQuery.isError && (
        <div className="space-y-3">
          <Alert
            variant="danger"
            title="Không thể kiểm tra trạng thái xác thực doanh nghiệp"
          >
            {extractApiErrorMessage(
              companyQuery.error,
              "Không thể đồng bộ hồ sơ doanh nghiệp để xác minh quyền chỉnh sửa tin.",
            )}
          </Alert>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void companyQuery.refetch()}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Thử tải lại</span>
          </Button>
        </div>
      )}

      {/* Trường hợp không có quyền JOB_UPDATE */}
      {!companyQuery.isPending &&
        !companyQuery.isError &&
        isCompanyApproved &&
        !canUpdatePermission && (
          <Alert variant="danger" title="Không đủ quyền chỉnh sửa tin tuyển dụng">
            <div className="flex items-start gap-2">
              <ShieldAlert
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>
                Tài khoản hiện tại không có quyền <strong>JOB_UPDATE</strong>.
              </span>
            </div>
          </Alert>
        )}

      {/* Khóa chỉnh sửa do trạng thái tin (PENDING_APPROVAL / CLOSED / PUBLISHED hết hạn) */}
      {!companyQuery.isPending &&
        !companyQuery.isError &&
        isCompanyApproved &&
        canUpdatePermission &&
        !editAccess.canEdit &&
        editAccess.lockReason && (
          <Alert variant="warning" title="Tin tuyển dụng đang khóa chỉnh sửa">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-start gap-2">
                <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{editAccess.lockReason}</span>
              </span>
              <Link to={detailPath} state={{ from: backTo }}>
                <Button type="button" variant="outline" size="sm" className="bg-surface">
                  <span>Xem chi tiết tin</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </Link>
            </div>
          </Alert>
        )}

      <EmployerJobForm
        form={form}
        company={company}
        formId={EDIT_FORM_ID}
        submitLabel={saveButtonLabel}
        currentStatus={job.status}
        descriptionOnly={isDescriptionOnly}
        rejectionReason={job.status === "REJECTED" ? job.rejectionReason : null}
        modeNotice={
          isDescriptionOnly ? (
            <Alert variant="info" title="Chế độ chỉnh sửa giới hạn (tin Đang tuyển)">
              <div className="flex items-start gap-2">
                <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Tin tuyển dụng đang hiển thị với sinh viên nên hệ thống chỉ
                  cho phép sửa trực tiếp trường <strong>Mô tả công việc</strong>
                  . Các thông tin khác (tiêu đề, loại hình, địa điểm, lương, hạn
                  nộp, kỹ năng) đã được khóa để bảo đảm nhất quán.
                </span>
              </div>
            </Alert>
          ) : null
        }
        footerNote={footerNote}
        isSubmitting={updateJobMutation.isPending}
        disabled={isFormLocked}
        lockedNotice={
          !companyQuery.isPending &&
          !companyQuery.isError &&
          !isCompanyApproved
            ? gateCopy.lockHint
            : null
        }
        serverError={serverError}
        serverErrorAction={
          serverErrorIsEligibility ? (
            <Link
              to={gateCopy.primaryCtaTo}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-button border border-danger-border bg-surface px-3 text-small font-semibold text-danger-ink transition-colors hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <span>{gateCopy.primaryCtaLabel}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          ) : null
        }
        footerActions={
          <EditingActionBar
            dirtyCount={dirtyCount}
            isSaving={updateJobMutation.isPending}
            isDisabled={isFormLocked}
            saveLabel={saveButtonLabel}
            onCancel={handleRequestCancel}
            onSave={() => form.handleSubmit(handleSubmitUpdate)()}
          />
        }
        onSubmit={handleSubmitUpdate}
        onCancel={handleRequestCancel}
      />

      {/* Hộp thoại xác nhận rời trang khi còn thay đổi chưa lưu */}
      <FormDialog
        open={confirmLeaveOpen}
        title="Hủy các thay đổi chưa lưu?"
        description="Các chỉnh sửa của bạn trên tin tuyển dụng này chưa được lưu lại."
        onClose={() => setConfirmLeaveOpen(false)}
        footer={
          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmLeaveOpen(false)}
            >
              Tiếp tục chỉnh sửa
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={() => {
                setConfirmLeaveOpen(false);
                navigate(detailPath, { state: { from: backTo } });
              }}
            >
              Rời trang và bỏ thay đổi
            </Button>
          </div>
        }
      >
        <p className="text-small text-ink-2">
          Nếu muốn lưu lại, hãy đóng hộp thoại này và bấm{" "}
          <strong className="font-semibold text-ink">{saveButtonLabel}</strong>.
        </p>
      </FormDialog>

      <FormDialog
        open={confirmViewOpen}
        title="Bạn có thay đổi chưa lưu"
        description="Lưu thay đổi trước khi xem tin, bỏ các thay đổi hiện tại hoặc tiếp tục chỉnh sửa."
        onClose={() => setConfirmViewOpen(false)}
        footer={
          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmViewOpen(false)}
            >
              Tiếp tục sửa
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={() => {
                setConfirmViewOpen(false);
                navigate(detailPath, { state: { from: backTo } });
              }}
            >
              Bỏ thay đổi
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={isFormLocked || updateJobMutation.isPending}
              isLoading={updateJobMutation.isPending}
              onClick={() => {
                setConfirmViewOpen(false);
                void form.handleSubmit(handleSubmitUpdate)();
              }}
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              Lưu &amp; xem
            </Button>
          </div>
        }
      >
        <p className="text-small text-ink-2">
          Lưu để giữ lại nội dung trước khi chuyển sang chế độ xem, hoặc bỏ các
          chỉnh sửa chưa lưu.
        </p>
      </FormDialog>
    </div>
  );
}

/**
 * EmployerJobEditPage — Trang Chỉnh sửa tin tuyển dụng (/employer/jobs/:jobId/edit).
 * Đồng bộ dữ liệu từ GET /employer/jobs/:id và gửi diff tối thiểu lên PATCH /employer/jobs/:id.
 */
export default function EmployerJobEditPage(): ReactElement {
  const { jobId } = useParams<{ jobId: string }>();
  const location = useLocation();
  const state = location.state as EditJobLocationState | null;
  const backTo =
    state?.from && state.from.startsWith("/employer/jobs")
      ? state.from
      : "/employer/jobs";

  const jobQuery = useMyJobDetail(jobId);

  if (jobQuery.isPending) {
    return (
      <div
        role="status"
        aria-label="Đang tải dữ liệu tin tuyển dụng cần chỉnh sửa"
        className="mx-auto max-w-7xl space-y-5"
      >
        <div className="h-36 animate-pulse rounded-panel border border-line bg-surface" />
        <div className="grid grid-cols-1 gap-6 desktop:grid-cols-12">
          <div className="space-y-5 desktop:col-span-8">
            <div className="h-72 animate-pulse rounded-panel border border-line bg-surface" />
            <div className="h-52 animate-pulse rounded-panel border border-line bg-surface" />
          </div>
          <div className="space-y-4 desktop:col-span-4">
            <div className="h-64 animate-pulse rounded-panel border border-line bg-surface" />
            <div className="h-44 animate-pulse rounded-panel border border-line bg-surface" />
          </div>
        </div>
      </div>
    );
  }

  if (jobQuery.isError || !jobQuery.data) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Link
          to={backTo}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-button border border-line-strong bg-surface px-3.5 text-small font-semibold text-ink transition-colors hover:border-brand-500 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Quay lại danh sách tin</span>
        </Link>

        <Alert variant="danger" title="Không thể tải tin tuyển dụng để chỉnh sửa">
          {extractApiErrorMessage(
            jobQuery.error,
            "Không tìm thấy tin tuyển dụng hoặc bạn không có quyền truy cập tin này.",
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
    );
  }

  return <EmployerJobEditContent job={jobQuery.data} backTo={backTo} />;
}
