import type { ReactElement } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { AlertCircle, ArrowLeft, Briefcase, Eye, Pencil } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { useMyCompany } from "@/features/companies/hooks/useCompanyQueries";
import { usePermission } from "@/shared/hooks/usePermission";
import { extractApiErrorMessage } from "@/shared/lib/apiError";
import { EmployerOnboardingGateBanner } from "../components/EmployerOnboardingGateBanner";
import {
  JobDeadlineInfo,
  JobEmploymentMeta,
  JobStatusHeroBadge,
} from "../components/JobStatusIndicator";
import {
  evaluateJobEditAccess,
  formatJobSalaryRange,
  getTodayVnDateString,
} from "../constants/jobDisplay";
import { useMyJobDetail } from "../hooks/useEmployerJobs";

interface EmployerJobPlaceholderPageProps {
  mode: "detail" | "edit";
}

interface LocationBackState {
  from?: string;
  notice?: string;
}

/**
 * Trang đích điều hướng cho /employer/jobs/:jobId và /employer/jobs/:jobId/edit.
 * Bảo đảm luồng điều hướng từ Danh sách tin & Tạo tin nháp hoạt động trọn vẹn,
 * hiển thị dữ liệu thực từ GET /employer/jobs/:id (bao gồm kỹ năng, lương, hạn nộp).
 */
export default function EmployerJobPlaceholderPage({
  mode,
}: EmployerJobPlaceholderPageProps): ReactElement {
  const { jobId } = useParams<{ jobId: string }>();
  const location = useLocation();
  const state = location.state as LocationBackState | null;
  const backTo =
    state?.from && state.from.startsWith("/employer/jobs")
      ? state.from
      : "/employer/jobs";
  const notice = state?.notice;

  const companyQuery = useMyCompany();
  const company = companyQuery.data;
  const isCompanyApproved = company?.verificationStatus === "APPROVED";
  const canUpdatePermission = usePermission("JOB_UPDATE");

  const shouldLoadJob = Boolean(jobId);
  const jobQuery = useMyJobDetail(shouldLoadJob ? jobId : undefined);
  const job = jobQuery.data;
  const todayVn = getTodayVnDateString();

  const editAccess = job
    ? evaluateJobEditAccess(job, {
        isCompanyApproved,
        isCompanyLoading: companyQuery.isPending,
        canUpdatePermission,
      })
    : null;

  const ModeIcon = mode === "edit" ? Pencil : Eye;
  const heading =
    mode === "edit" ? "Chỉnh sửa tin tuyển dụng" : "Chi tiết tin tuyển dụng";

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {notice && (
        <Alert variant="success" title="Thành công">
          {notice}
        </Alert>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={backTo}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-button border border-line-strong bg-surface px-3.5 text-small font-semibold text-ink transition-colors hover:border-brand-500 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Quay lại danh sách tin</span>
        </Link>

        {mode === "detail" && job && editAccess?.canEdit && (
          <Link
            to={`/employer/jobs/${job.id}/edit`}
            state={{ from: backTo }}
          >
            <Button type="button" variant="primary" size="sm">
              <Pencil className="h-4 w-4" aria-hidden="true" />
              <span>{editAccess.actionLabel}</span>
            </Button>
          </Link>
        )}
      </div>

      {mode === "edit" && (
        <EmployerOnboardingGateBanner
          company={company}
          isLoading={companyQuery.isPending}
        />
      )}

      {shouldLoadJob && jobQuery.isPending ? (
        <div className="space-y-4 rounded-panel border border-line bg-surface p-6 shadow-sm">
          <div className="h-6 w-2/3 animate-pulse rounded-xs bg-subtle" />
          <div className="h-4 w-1/3 animate-pulse rounded-xs bg-subtle" />
          <div className="h-28 w-full animate-pulse rounded-card bg-subtle" />
        </div>
      ) : shouldLoadJob && jobQuery.isError ? (
        <Alert variant="danger" title="Không thể tải thông tin tin tuyển dụng">
          {extractApiErrorMessage(
            jobQuery.error,
            "Không tìm thấy tin tuyển dụng hoặc bạn không có quyền truy cập.",
          )}
        </Alert>
      ) : (
        <section className="rounded-panel border border-line bg-surface p-6 shadow-sm space-y-5">
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-card bg-brand-50 text-brand-600">
                <ModeIcon className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-caption font-semibold uppercase tracking-wider text-brand-700">
                  {heading}
                </p>
                <h1 className="mt-0.5 text-h2 text-ink">
                  {job ? job.title : heading}
                </h1>
                {jobId && (
                  <p className="mt-1 font-mono text-mono text-ink-3">
                    Mã tin: {jobId}
                  </p>
                )}
              </div>
            </div>

            {job && <JobStatusHeroBadge status={job.status} />}
          </div>

          {job && (
            <div className="space-y-4 border-t border-line pt-4">
              <JobEmploymentMeta
                employmentType={job.employmentType}
                workMode={job.workMode}
                location={job.location}
              />

              <div className="grid grid-cols-1 gap-3 rounded-card border border-line bg-canvas p-4 md:grid-cols-2">
                <div>
                  <p className="text-caption text-ink-3">Mức lương</p>
                  <p className="mt-0.5 text-body font-semibold tabular-nums text-ink">
                    {formatJobSalaryRange(job.salaryMin, job.salaryMax)}
                  </p>
                </div>
                <div>
                  <p className="text-caption text-ink-3">Hạn nộp hồ sơ</p>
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
                <div className="flex items-start gap-2.5 rounded-card border border-danger-border bg-danger-bg p-4 text-small text-danger-ink">
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-semibold">Lý do từ chối từ Career Center:</p>
                    <p className="mt-0.5">{job.rejectionReason}</p>
                  </div>
                </div>
              )}

              <div>
                <p className="text-caption font-semibold uppercase tracking-wider text-ink-3">
                  Mô tả công việc
                </p>
                <p className="mt-1.5 whitespace-pre-line text-body text-ink-2">
                  {job.description}
                </p>
              </div>

              {job.skills.length > 0 && (
                <div>
                  <p className="text-caption font-semibold uppercase tracking-wider text-ink-3">
                    Kỹ năng yêu cầu ({job.skills.length})
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {job.skills.map((skill) => (
                      <span
                        key={skill.id}
                        className="inline-flex items-center gap-1.5 rounded-pill border border-brand-200 bg-brand-50 px-3 py-1 text-caption font-semibold text-brand-700"
                      >
                        <span>{skill.skillName}</span>
                        {skill.requiredLevel && (
                          <span className="rounded-pill bg-surface px-2 py-0.5 text-caption font-medium text-ink-2">
                            {skill.requiredLevel}
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center gap-2.5 rounded-card border border-info-border bg-info-bg p-3.5 text-small text-info-ink">
            <Briefcase className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {mode === "edit"
                ? "Khung điều hướng Chỉnh sửa tin đã đồng bộ dữ liệu thực và sẽ được nâng cấp lên Form chỉnh sửa theo ma trận trạng thái ở task kế tiếp."
                : "Trang chi tiết đã kết nối dữ liệu thực từ API và sẽ bổ sung đầy đủ thao tác Gửi duyệt / Gửi lại / Đóng tin ở task Chi tiết tin."}
            </span>
          </div>
        </section>
      )}
    </div>
  );
}
