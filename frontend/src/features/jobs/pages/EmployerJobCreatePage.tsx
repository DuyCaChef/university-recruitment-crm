import { useMemo, useState, type ReactElement } from "react";
import { useForm, type UseFormSetError } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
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
import { cn } from "@/shared/lib/cn";
import { EmployerJobForm } from "../components/EmployerJobForm";
import { EmployerOnboardingGateBanner } from "../components/EmployerOnboardingGateBanner";
import {
  getEmployerOnboardingGateCopy,
  getTodayVnDateString,
} from "../constants/jobDisplay";
import { useCreateEmployerJob } from "../hooks/useEmployerJobs";
import {
  buildCreateJobPayload,
  createEmployerJobSchema,
  DEFAULT_EMPLOYER_JOB_FORM_VALUES,
  type EmployerJobFormValues,
} from "../schemas/jobForm.schema";

interface CreateJobLocationState {
  from?: string;
}

const CREATE_FORM_ID = "employer-job-create-form";

const LIFECYCLE_STEPS = [
  { step: 1, label: "Soạn bản nháp", active: true },
  { step: 2, label: "Gửi Career Center duyệt", active: false },
  { step: 3, label: "Hiển thị cho SV AGU", active: false },
  { step: 4, label: "Tiếp nhận hồ sơ", active: false },
] as const;

/**
 * Ánh xạ thông báo lỗi validation 400 từ Backend về đúng trường trên form
 * để người dùng sửa ngay tại chỗ thay vì chỉ xem banner lỗi chung.
 */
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

/**
 * EmployerJobCreatePage — Trang Tạo tin tuyển dụng nháp (/employer/jobs/new).
 * - CRM Workspace Command Header gọn: nhận diện đối tác AGU, nút Lưu/Hủy trên đầu trang và tiến trình 4 bước.
 * - Kiểm tra điều kiện doanh nghiệp APPROVED (Onboarding Gate) và quyền JOB_CREATE trước khi mở khóa form.
 * - Validate client-side bằng Zod (BR-JOB-12, OQ-JOB-08, mốc ngày Việt Nam UTC+7).
 */
export default function EmployerJobCreatePage(): ReactElement {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const state = location.state as CreateJobLocationState | null;
  const backTo =
    state?.from && state.from.startsWith("/employer/jobs")
      ? state.from
      : "/employer/jobs";

  const companyQuery = useMyCompany();
  const company = companyQuery.data;
  const isCompanyApproved = company?.verificationStatus === "APPROVED";
  const canCreatePermission = usePermission("JOB_CREATE");
  const gateCopy = getEmployerOnboardingGateCopy(
    company?.displayVerificationState,
  );

  const createJobMutation = useCreateEmployerJob();

  const [serverError, setServerError] = useState<string | null>(null);
  const [serverErrorIsEligibility, setServerErrorIsEligibility] =
    useState(false);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);

  const schema = useMemo(
    () => createEmployerJobSchema(getTodayVnDateString),
    [],
  );

  const form = useForm<EmployerJobFormValues>({
    resolver: zodResolver(schema),
    mode: "onBlur",
    defaultValues: DEFAULT_EMPLOYER_JOB_FORM_VALUES,
  });

  const isFormLocked =
    companyQuery.isPending ||
    companyQuery.isError ||
    !isCompanyApproved ||
    !canCreatePermission;

  const lockedNotice = useMemo(() => {
    if (companyQuery.isPending) {
      return "Đang kiểm tra trạng thái xác thực doanh nghiệp...";
    }
    if (companyQuery.isError) {
      return "Chưa thể xác minh điều kiện tuyển dụng của doanh nghiệp. Vui lòng thử tải lại trang.";
    }
    if (!isCompanyApproved) {
      return gateCopy.lockHint;
    }
    if (!canCreatePermission) {
      return "Tài khoản hiện tại không có quyền tạo tin tuyển dụng (JOB_CREATE).";
    }
    return null;
  }, [
    companyQuery.isPending,
    companyQuery.isError,
    isCompanyApproved,
    canCreatePermission,
    gateCopy.lockHint,
  ]);

  const handleRequestCancel = (): void => {
    if (form.formState.isDirty && !createJobMutation.isPending) {
      setConfirmLeaveOpen(true);
      return;
    }
    navigate(backTo);
  };

  const handleSubmitCreate = (values: EmployerJobFormValues): void => {
    if (isFormLocked) return;

    setServerError(null);
    setServerErrorIsEligibility(false);

    const payload = buildCreateJobPayload(values);

    createJobMutation.mutate(payload, {
      onSuccess: (createdJob) => {
        navigate(`/employer/jobs/${createdJob.id}`, {
          replace: true,
          state: {
            from: backTo,
            notice:
              "Đã lưu tin tuyển dụng nháp (DRAFT) thành công. Bạn có thể kiểm tra lại nội dung trước khi gửi xét duyệt.",
          },
        });
      },
      onError: (error) => {
        const status = isAxiosError(error) ? error.response?.status : undefined;

        if (status === 403) {
          setServerErrorIsEligibility(true);
          setServerError(
            extractApiErrorMessage(
              error,
              "Doanh nghiệp chưa được xác minh pháp nhân (APPROVED), đang tạm ngưng hoặc tài khoản thiếu quyền JOB_CREATE.",
            ),
          );
          void queryClient.invalidateQueries({
            queryKey: COMPANY_QUERY_KEYS.me(),
          });
          return;
        }

        if (status === 400) {
          mapServerValidationErrorsToFields(error, form.setError);
        }

        setServerError(
          extractApiErrorMessage(
            error,
            "Không thể tạo tin tuyển dụng nháp. Dữ liệu bạn đã nhập vẫn được giữ nguyên, vui lòng kiểm tra và thử lại.",
          ),
        );
      },
    });
  };

  const companyName = company?.name?.trim() || "Doanh nghiệp đối tác";

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      {/* CRM Workspace Command Header — AGU Signature Hero (Teal + Sand) phân cấp rõ với phần form */}
      <header className="agu-signature-hero rounded-panel border border-brand-700/20 p-5 text-white shadow-md md:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={handleRequestCancel}
              aria-label="Quay lại danh sách tin tuyển dụng"
              title="Quay lại danh sách tin"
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
              <div className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-input border border-sand/40 bg-white/15 text-small font-bold text-sand md:flex">
                {getCompanyInitials(companyName)}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-h2 text-white">
                  Soạn tin tuyển dụng mới
                </h1>
                {isCompanyApproved && (
                  <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-pill bg-sand/20 px-2.5 py-0.5 text-caption font-semibold text-sand">
                    <BadgeCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Đối tác xác thực AGU</span>
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate text-small text-white/80">
                {companyName} • Lưu dưới dạng Bản nháp trước khi gửi Career
                Center AGU thẩm định
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 md:flex md:shrink-0 md:items-center">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-[40px] border-white/30 bg-white/10 text-white hover:border-white/50 hover:bg-white/20 hover:text-white"
              disabled={createJobMutation.isPending}
              onClick={handleRequestCancel}
            >
              <span>Hủy</span>
            </Button>

            <Button
              type="submit"
              form={CREATE_FORM_ID}
              variant="primary"
              size="sm"
              className="min-h-[40px] bg-sand font-semibold text-[var(--c-signature-hero-from)] shadow-sm hover:bg-sand-100 hover:text-[var(--c-signature-hero-from)] active:bg-sand"
              disabled={isFormLocked || createJobMutation.isPending}
              isLoading={createJobMutation.isPending}
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>Lưu bản nháp</span>
            </Button>
          </div>
        </div>

        {/* Thanh tiến trình vòng đời 4 bước trên nền AGU Signature */}
        <ol
          aria-label="Quy trình xuất bản tin tuyển dụng AGU"
          className="mt-4 grid grid-cols-2 gap-2 border-t border-white/15 pt-3.5 desktop:grid-cols-4"
        >
          {LIFECYCLE_STEPS.map((item) => (
            <li
              key={item.step}
              aria-current={item.active ? "step" : undefined}
              className={cn(
                "flex items-center gap-2 rounded-input border px-3 py-2 text-caption",
                item.active
                  ? "border-sand/60 bg-sand/20 font-semibold text-white"
                  : "border-white/15 bg-white/5 font-medium text-white/70",
              )}
            >
              <span
                className={cn(
                  "flex h-5 w-5 shrink-0 items-center justify-center rounded-pill font-mono text-caption font-bold",
                  item.active
                    ? "bg-sand text-[var(--c-signature-hero-from)]"
                    : "bg-white/15 text-white/80",
                )}
              >
                {item.step}
              </span>
              <span className="truncate">{item.label}</span>
            </li>
          ))}
        </ol>
      </header>

      {/* Onboarding Gate Banner khi doanh nghiệp chưa APPROVED */}
      <EmployerOnboardingGateBanner
        company={company}
        isLoading={companyQuery.isPending}
      />

      {/* Lỗi kiểm tra điều kiện công ty (fail-closed) */}
      {companyQuery.isError && (
        <div className="space-y-3">
          <Alert
            variant="danger"
            title="Không thể kiểm tra trạng thái xác thực doanh nghiệp"
          >
            {extractApiErrorMessage(
              companyQuery.error,
              "Không thể đồng bộ hồ sơ doanh nghiệp để xác minh quyền tạo tin tuyển dụng.",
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

      {/* Thiếu quyền RBAC JOB_CREATE dù công ty đã APPROVED */}
      {!companyQuery.isPending &&
        !companyQuery.isError &&
        isCompanyApproved &&
        !canCreatePermission && (
          <Alert variant="danger" title="Không đủ quyền tạo tin tuyển dụng">
            <div className="flex items-start gap-2">
              <ShieldAlert
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>
                Tài khoản hiện tại không có quyền <strong>JOB_CREATE</strong>.
                Vui lòng liên hệ quản trị viên doanh nghiệp hoặc Trung tâm Hướng
                nghiệp AGU nếu cần cấp quyền.
              </span>
            </div>
          </Alert>
        )}

      {/* Trạng thái tải điều kiện công ty */}
      {companyQuery.isPending ? (
        <div
          role="status"
          aria-label="Đang tải biểu mẫu tạo tin tuyển dụng"
          className="grid grid-cols-1 gap-6 desktop:grid-cols-12"
        >
          <div className="space-y-5 desktop:col-span-8">
            <div className="h-72 animate-pulse rounded-panel border border-line bg-surface" />
            <div className="h-52 animate-pulse rounded-panel border border-line bg-surface" />
          </div>
          <div className="space-y-4 desktop:col-span-4">
            <div className="h-64 animate-pulse rounded-panel border border-line bg-surface" />
            <div className="h-44 animate-pulse rounded-panel border border-line bg-surface" />
          </div>
        </div>
      ) : (
        <EmployerJobForm
          form={form}
          company={company}
          formId={CREATE_FORM_ID}
          submitLabel="Lưu bản nháp"
          isSubmitting={createJobMutation.isPending}
          disabled={isFormLocked}
          lockedNotice={lockedNotice}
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
          onSubmit={handleSubmitCreate}
          onCancel={handleRequestCancel}
        />
      )}

      {/* Hộp thoại xác nhận rời trang khi còn thay đổi chưa lưu */}
      <FormDialog
        open={confirmLeaveOpen}
        title="Rời khỏi trang tạo tin?"
        description="Các thông tin bạn đã nhập vào bản nháp này sẽ không được lưu nếu bạn rời đi ngay bây giờ."
        onClose={() => setConfirmLeaveOpen(false)}
        footer={
          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmLeaveOpen(false)}
            >
              Tiếp tục soạn
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={() => {
                setConfirmLeaveOpen(false);
                navigate(backTo);
              }}
            >
              Rời trang và bỏ nháp
            </Button>
          </div>
        }
      >
        <p className="text-small text-ink-2">
          Nếu muốn lưu lại công việc đang soạn, hãy đóng hộp thoại này và bấm{" "}
          <strong className="font-semibold text-ink">Lưu bản nháp</strong>.
        </p>
      </FormDialog>
    </div>
  );
}
