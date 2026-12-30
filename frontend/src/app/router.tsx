// src/app/router.tsx
import { Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";
import { AppLayout } from "@/layouts/AppLayout";
import { AuthLayout } from "@/layouts/AuthLayout";
import { FocusLayout } from "@/layouts/FocusLayout";
import {
  ProtectedWorkspaceGuard,
  FocusLayoutGuard,
} from "@/features/auth/components/AuthGuards";

/* ── Lazy-loaded pages ──────────────────────────── */
const LoginPage              = lazy(() => import("@/features/auth/pages/LoginPage"));
const CompanyRegisterPage    = lazy(() => import("@/features/auth/pages/CompanyRegisterPage"));
const AuthCallbackPage       = lazy(() => import("@/features/auth/pages/AuthCallbackPage"));
const UnauthorizedPage       = lazy(() => import("@/features/auth/pages/UnauthorizedPage"));
const ForbiddenPage          = lazy(() => import("@/features/auth/pages/ForbiddenPage"));
const ChangePasswordPage     = lazy(() => import("@/features/auth/pages/ChangePasswordPage"));
const StudentJobsPage        = lazy(() => import("@/features/students/pages/StudentJobsPage"));
const StudentJobDetailPage   = lazy(() => import("@/features/jobs/pages/StudentJobDetailPage"));
const StudentSavedJobsPage   = lazy(() => import("@/features/jobs/pages/StudentSavedJobsPage"));
const StudentProfilePage     = lazy(() => import("@/features/students/pages/StudentProfilePage"));
const EmployerJobsPage       = lazy(() => import("@/features/jobs/pages/EmployerJobsPage"));
const EmployerJobCreatePage  = lazy(() => import("@/features/jobs/pages/EmployerJobCreatePage"));
const EmployerJobDetailPage  = lazy(() => import("@/features/jobs/pages/EmployerJobDetailPage"));
const EmployerJobEditPage    = lazy(() => import("@/features/jobs/pages/EmployerJobEditPage"));
const EmployerPipelinePage   = lazy(() => import("@/features/pipeline/pages/EmployerPipelinePage"));
const CareerCenterCrmPage    = lazy(() => import("@/features/crm/pages/CareerCenterCrmPage"));
const CareerCenterJobApprovalsPage = lazy(
  () => import("@/features/jobs/pages/CareerCenterJobApprovalsPage"),
);
const CareerCenterJobReviewDetailPage = lazy(
  () => import("@/features/jobs/pages/CareerCenterJobReviewDetailPage"),
);
const CrmCompaniesPage       = lazy(() => import("@/features/crm/pages/CrmCompaniesPage"));
const CrmCompany360Page      = lazy(() => import("@/features/crm/pages/CrmCompany360Page"));
const CareerProfilesPage       = lazy(() => import("@/features/career-profiles/pages/CareerProfilesPage"));
const CareerProfileDetailPage  = lazy(() => import("@/features/career-profiles/pages/CareerProfileDetailPage"));
const CompanyVerificationStatusPage = lazy(() => import("@/features/companies/pages/CompanyVerificationStatusPage"));
const EmployerProfilePage      = lazy(() => import("@/features/companies/pages/EmployerProfilePage"));
const CompanyApprovalsPage     = lazy(() => import("@/features/companies/pages/CompanyApprovalsPage"));
const NotFoundPage             = lazy(() => import("@/pages/NotFoundPage"));

/* ── Page loading fallback ──────────────────────── */
function PageLoader() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div
        className="h-8 w-8 animate-spin rounded-pill border-4 border-line border-t-brand-600"
        aria-label="Đang tải..."
      />
    </div>
  );
}

/* ── Redirect tương thích ngược cho route CRM cũ ── */
function LegacyCrmCompaniesRedirect() {
  const location = useLocation();
  return (
    <Navigate
      to={`/career-center/companies${location.search}${location.hash}`}
      replace
    />
  );
}

function LegacyCrmCompanyDetailRedirect() {
  const { companyId } = useParams<{ companyId: string }>();
  const location = useLocation();
  const target = companyId
    ? `/career-center/companies/${encodeURIComponent(companyId)}${location.search}${location.hash}`
    : `/career-center/companies${location.search}${location.hash}`;
  return <Navigate to={target} replace />;
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* Điều hướng mặc định về /login */}
          <Route path="/" element={<Navigate to="/login" replace />} />

          {/* Auth routes — AuthLayout */}
          <Route element={<AuthLayout />}>
            <Route path="/login"    element={<LoginPage />} />
            <Route path="/register" element={<CompanyRegisterPage />} />
          </Route>

          {/* Google SSO callback & Error pages */}
          <Route path="/auth/callback" element={<AuthCallbackPage />} />
          <Route path="/unauthorized"  element={<UnauthorizedPage />} />
          <Route path="/forbidden"     element={<ForbiddenPage />} />

          {/* FocusLayout: Chỉ dùng cho luồng bắt buộc đổi mật khẩu lần đầu */}
          <Route element={<FocusLayoutGuard />}>
            <Route element={<FocusLayout />}>
              <Route path="/change-password" element={<ChangePasswordPage />} />
            </Route>
          </Route>

          {/* Không gian làm việc được bảo vệ (Router Guard đẩy ngược về /change-password nếu mustChangePassword == true) */}
          <Route element={<ProtectedWorkspaceGuard />}>
            {/* Student — AppLayout role=STUDENT */}
            <Route element={<AppLayout role="STUDENT" userName="Sinh viên AGU" />}>
              <Route path="/student" element={<Navigate to="/student/jobs" replace />} />
              <Route path="/student/jobs/:jobId" element={<StudentJobDetailPage />} />
              <Route path="/student/jobs"          element={<StudentJobsPage />} />
              <Route
                element={
                  <ProtectedWorkspaceGuard
                    allowedRoles={["STUDENT"]}
                    redirectTo="/forbidden"
                  />
                }
              >
                <Route path="/student/saved-jobs"    element={<StudentSavedJobsPage />} />
                <Route path="/student/profile"       element={<StudentProfilePage />} />
                <Route path="/student/applications"  element={<StudentJobsPage />} />
                <Route path="/student/interviews"    element={<StudentJobsPage />} />
                <Route path="/student/notifications" element={<StudentJobsPage />} />
              </Route>
            </Route>

            {/* Employer — AppLayout role=EMPLOYER (chỉ cho phép vai trò EMPLOYER) */}
            <Route element={<ProtectedWorkspaceGuard allowedRoles={["EMPLOYER"]} />}>
              <Route element={<AppLayout role="EMPLOYER" userName="Nhà Tuyển Dụng" />}>
                <Route path="/pending-approval"              element={<CompanyVerificationStatusPage />} />
                <Route path="/employer"                      element={<Navigate to="/employer/jobs" replace />} />
                <Route path="/employer/verification-status"  element={<CompanyVerificationStatusPage />} />
                <Route path="/employer/dashboard"            element={<EmployerPipelinePage />} />
                <Route path="/employer/jobs"                 element={<EmployerJobsPage />} />
                <Route path="/employer/jobs/new"             element={<EmployerJobCreatePage />} />
                <Route path="/employer/jobs/:jobId"          element={<EmployerJobDetailPage />} />
                <Route path="/employer/jobs/:jobId/edit"     element={<EmployerJobEditPage />} />
                <Route path="/employer/pipeline"             element={<EmployerPipelinePage />} />
                <Route path="/employer/candidates"             element={<CareerProfilesPage />} />
                <Route path="/employer/candidates/:studentId"  element={<CareerProfileDetailPage />} />
                <Route path="/employer/interviews"           element={<EmployerPipelinePage />} />
                <Route path="/employer/profile"              element={<EmployerProfilePage />} />
                <Route path="/employer/notifications"        element={<EmployerPipelinePage />} />
              </Route>
            </Route>

            {/* Career Center — AppLayout role=CAREER_CENTER */}
            <Route element={<ProtectedWorkspaceGuard allowedRoles={["CAREER_CENTER"]} />}>
              <Route element={<AppLayout role="CAREER_CENTER" userName="Cán bộ Hướng nghiệp" />}>
                <Route path="/career-center" element={<Navigate to="/career-center/approvals/companies" replace />} />
                <Route path="/career-center/dashboard"           element={<CareerCenterCrmPage />} />
                <Route path="/career-center/approvals/companies" element={<CompanyApprovalsPage />} />
                <Route
                  path="/career-center/approvals/jobs"
                  element={<CareerCenterJobApprovalsPage />}
                />
                <Route
                  path="/career-center/approvals/jobs/:jobId"
                  element={<CareerCenterJobReviewDetailPage />}
                />
                <Route path="/career-center/companies"                  element={<CrmCompaniesPage />} />
                <Route path="/career-center/companies/:companyId"       element={<CrmCompany360Page />} />
                <Route path="/career-center/crm"                        element={<Navigate to="/career-center/companies" replace />} />
                <Route path="/career-center/crm/companies"              element={<LegacyCrmCompaniesRedirect />} />
                <Route path="/career-center/crm/companies/:companyId"   element={<LegacyCrmCompanyDetailRedirect />} />
                <Route path="/career-center/students"            element={<CareerProfilesPage />} />
                <Route path="/career-center/students/:studentId" element={<CareerProfileDetailPage />} />
                <Route path="/career-center/events"              element={<CareerCenterCrmPage />} />
                <Route path="/career-center/reports"             element={<CareerCenterCrmPage />} />
              </Route>
            </Route>

            {/* System Admin — AppLayout role=SYSTEM_ADMIN */}
            <Route element={<ProtectedWorkspaceGuard allowedRoles={["SYSTEM_ADMIN"]} />}>
              <Route element={<AppLayout role="SYSTEM_ADMIN" userName="Quản trị viên" />}>
                <Route path="/admin" element={<Navigate to="/admin/users" replace />} />
                <Route
                  path="/admin/users"
                  element={
                    <div className="rounded-card bg-surface p-6 text-h3 font-semibold text-ink shadow-sm border border-line">
                      Quản lý người dùng
                    </div>
                  }
                />
                <Route
                  path="/admin/roles"
                  element={
                    <div className="rounded-card bg-surface p-6 text-h3 font-semibold text-ink shadow-sm border border-line">
                      Phân quyền
                    </div>
                  }
                />
                <Route
                  path="/admin/audit"
                  element={
                    <div className="rounded-card bg-surface p-6 text-h3 font-semibold text-ink shadow-sm border border-line">
                      Nhật ký kiểm toán
                    </div>
                  }
                />
              </Route>
            </Route>
          </Route>

          {/* 404 */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default AppRouter;
