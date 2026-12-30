import { useEffect, useRef, useState, type ReactElement } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { isAxiosError } from "axios";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Copy,
  Printer,
  RefreshCw,
  ShieldAlert,
  UserX,
} from "lucide-react";
import { Alert, Button, buttonVariants } from "@/components/ui";
import {
  getEmployerVerificationInfo,
  getStoredUser,
} from "@/features/auth/utils/authSession";
import { cn } from "@/shared/lib/cn";
import { extractApiErrorMessage } from "@/shared/lib/apiError";
import { CareerProfileDetailHeader } from "../components/CareerProfileDetailHeader";
import {
  CareerProfileBioSection,
  CareerProfileExperiencesSection,
  CareerProfilePrivacyCard,
  CareerProfileProjectsSection,
  CareerProfileSkillsSection,
} from "../components/CareerProfileDetailSections";
import { useCareerProfileDetailQuery } from "../hooks/useCareerProfileDetailQuery";

function CareerProfileDetailSkeleton(): ReactElement {
  return (
    <div
      aria-busy="true"
      aria-label="Đang tải hồ sơ ứng viên chi tiết"
      className="animate-pulse space-y-5"
    >
      {/* Header skeleton */}
      <div className="rounded-panel border border-line bg-surface p-5 md:p-7">
        <div className="flex flex-col gap-5 desktop:flex-row desktop:items-center desktop:justify-between">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 shrink-0 rounded-full bg-subtle md:h-20 md:w-20" />
            <div className="space-y-2.5">
              <div className="h-6 w-52 rounded-xs bg-subtle" />
              <div className="h-4 w-44 rounded-xs bg-subtle" />
              <div className="h-3.5 w-36 rounded-xs bg-subtle" />
            </div>
          </div>
          <div className="h-20 w-full rounded-card bg-subtle desktop:w-[290px]" />
        </div>
      </div>

      {/* 2-column body skeleton */}
      <div className="grid gap-5 desktop:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          <div className="h-64 rounded-card border border-line bg-surface p-5" />
          <div className="h-56 rounded-card border border-line bg-surface p-5" />
        </div>
        <div className="space-y-4">
          <div className="h-40 rounded-card border border-line bg-surface p-5" />
          <div className="h-28 rounded-card border border-line bg-surface p-5" />
          <div className="h-24 rounded-card border border-line bg-surface p-4" />
        </div>
      </div>
    </div>
  );
}

export function CareerProfileDetailPage(): ReactElement {
  const { studentId } = useParams<{ studentId: string }>();
  const location = useLocation();
  const navigate = useNavigate();

  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const listPath = location.pathname.startsWith("/career-center")
    ? "/career-center/students"
    : "/employer/candidates";
  const isEmployer = location.pathname.startsWith("/employer");
  const employerVerification = getEmployerVerificationInfo(getStoredUser());

  const handleBackToList = (): void => {
    const historyIdx = (window.history.state as { idx?: number } | null)?.idx;
    if (typeof historyIdx === "number" && historyIdx > 0) {
      navigate(-1);
      return;
    }
    navigate(listPath);
  };

  const handleCopyLink = (): void => {
    const clipboard = navigator.clipboard;
    if (!clipboard?.writeText) return;
    void clipboard.writeText(window.location.href).then(() => {
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 2200);
    });
  };

  const handlePrint = (): void => {
    window.print();
  };

  const { data: profile, error, isPending, isError, refetch } =
    useCareerProfileDetailQuery(studentId);

  const errorStatus =
    isError && isAxiosError(error) ? error.response?.status : undefined;
  const isInvalidRequest = !studentId || errorStatus === 400;
  const isForbidden = !isInvalidRequest && errorStatus === 403;
  const isNotFound = !isInvalidRequest && errorStatus === 404;

  const isApprovalGate =
    isEmployer &&
    isForbidden &&
    (Boolean(
      employerVerification.verificationStatus &&
        employerVerification.verificationStatus !== "APPROVED",
    ) ||
      /chưa được phê duyệt|chưa được duyệt|APPROVED|tạm ngưng/i.test(
        extractApiErrorMessage(error, ""),
      ));

  return (
    <div className="mx-auto max-w-7xl space-y-5 pb-8">
      {/* Top Navigation & Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 print:hidden">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleBackToList}
          className="bg-surface"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Quay lại danh sách</span>
        </Button>

        {!isPending && !isError && profile && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopyLink}
              className="bg-surface"
            >
              {copied ? (
                <Check className="h-4 w-4 text-sage-ink" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{copied ? "Đã sao chép" : "Sao chép liên kết"}</span>
            </Button>

            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handlePrint}
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>In hồ sơ</span>
            </Button>
          </div>
        )}
      </div>

      {/* Loading State */}
      {isPending && studentId && <CareerProfileDetailSkeleton />}

      {/* 400 Invalid Request State */}
      {!isPending && isInvalidRequest && (
        <div
          role="alert"
          className="rounded-card border border-warning-border bg-surface p-8 text-center shadow-sm md:p-12"
        >
          <div className="mx-auto flex max-w-lg flex-col items-center gap-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-pill bg-warning-bg text-warning-ink">
              <AlertCircle className="h-7 w-7" aria-hidden="true" />
            </div>

            <h1 className="text-h2 text-ink">
              Đường dẫn hồ sơ không hợp lệ
            </h1>

            <p className="text-small text-ink-2">
              {isError
                ? extractApiErrorMessage(
                    error,
                    "Mã định danh hồ sơ sinh viên không đúng định dạng. Vui lòng quay lại danh sách và chọn lại.",
                  )
                : "Mã định danh hồ sơ sinh viên không đúng định dạng. Vui lòng quay lại danh sách và chọn lại."}
            </p>

            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handleBackToList}
              className="mt-2"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Quay lại danh sách</span>
            </Button>
          </div>
        </div>
      )}

      {/* 403 Forbidden State */}
      {!isPending && isForbidden && (
        <div
          role="alert"
          className={cn(
            "rounded-card border bg-surface p-8 text-center shadow-sm md:p-12",
            isApprovalGate && employerVerification.verificationStatus === "REJECTED"
              ? "border-danger-border"
              : "border-warning-border",
          )}
        >
          <div className="mx-auto flex max-w-lg flex-col items-center gap-3">
            <div
              className={cn(
                "flex h-14 w-14 items-center justify-center rounded-pill",
                isApprovalGate &&
                  employerVerification.verificationStatus === "REJECTED"
                  ? "bg-danger-bg text-danger-ink"
                  : "bg-warning-bg text-warning-ink",
              )}
            >
              <ShieldAlert className="h-7 w-7" aria-hidden="true" />
            </div>

            <h1 className="text-h2 text-ink">
              {isApprovalGate
                ? "Doanh nghiệp cần được xác minh để xem hồ sơ ứng viên"
                : "Bạn không có quyền xem hồ sơ này"}
            </h1>

            <p className="text-small text-ink-2">
              {isApprovalGate
                ? employerVerification.verificationStatus === "PENDING"
                  ? "Hồ sơ doanh nghiệp đang chờ Career Center thẩm định. Bạn có thể xem chi tiết hồ sơ ứng viên sau khi được phê duyệt."
                  : employerVerification.verificationStatus === "REJECTED"
                    ? employerVerification.rejectionReason
                      ? `Hồ sơ doanh nghiệp bị từ chối: ${employerVerification.rejectionReason}`
                      : "Hồ sơ doanh nghiệp chưa được phê duyệt. Vui lòng kiểm tra trạng thái và cập nhật hồ sơ."
                    : employerVerification.verificationStatus === "SUSPENDED"
                      ? "Doanh nghiệp đang tạm ngưng quyền tra cứu hồ sơ. Vui lòng liên hệ Career Center để được hỗ trợ."
                      : extractApiErrorMessage(
                          error,
                          "Tài khoản doanh nghiệp chưa đủ điều kiện xem hồ sơ công khai.",
                        )
                : extractApiErrorMessage(
                    error,
                    "Tài khoản hiện tại không có quyền truy cập hồ sơ nghề nghiệp công khai này.",
                  )}
            </p>

            <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5">
              {isApprovalGate && (
                <Link
                  to="/employer/verification-status"
                  className={buttonVariants({ variant: "primary", size: "sm" })}
                >
                  Xem trạng thái xác minh
                </Link>
              )}
              <Button
                type="button"
                variant={isApprovalGate ? "outline" : "primary"}
                size="sm"
                onClick={handleBackToList}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Quay lại danh sách</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* 404 Not Found State */}
      {!isPending && isNotFound && (
        <div className="rounded-card border border-line bg-surface p-8 text-center shadow-sm md:p-12">
          <div className="mx-auto flex max-w-lg flex-col items-center gap-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-pill bg-warning-bg text-warning-ink">
              <UserX className="h-7 w-7" aria-hidden="true" />
            </div>

            <h1 className="text-h2 text-ink">
              Không tìm thấy hồ sơ nghề nghiệp công khai
            </h1>

            <p className="text-small text-ink-2">
              Không tìm thấy hồ sơ nghề nghiệp công khai (hồ sơ có thể không tồn
              tại hoặc sinh viên đã chuyển sang chế độ riêng tư).
            </p>

            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handleBackToList}
              className="mt-2 text-white hover:text-white"
            >
              <ArrowLeft className="h-4 w-4 text-white" aria-hidden="true" />
              <span className="text-white">Quay lại danh sách</span>
            </Button>
          </div>
        </div>
      )}

      {/* Network / 5xx / Other Error State */}
      {!isPending && isError && !isInvalidRequest && !isForbidden && !isNotFound && (
        <Alert variant="danger" title="Không thể tải hồ sơ ứng viên">
          <div className="space-y-3">
            <p>
              {extractApiErrorMessage(
                error,
                "Đã xảy ra lỗi khi tải chi tiết hồ sơ nghề nghiệp công khai.",
              )}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void refetch()}
                className="bg-surface"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Thử lại</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleBackToList}
              >
                Quay lại danh sách
              </Button>
            </div>
          </div>
        </Alert>
      )}

      {/* Profile Content — PA1 Executive 2-Column Layout */}
      {!isPending && !isError && profile && (
        <div className="space-y-5">
          <CareerProfileDetailHeader profile={profile} />

          <div className="grid items-start gap-5 desktop:grid-cols-[minmax(0,1fr)_320px]">
            {/* Cột chính (70%): Timeline Kinh nghiệm + Lưới Dự án tự xuống dòng */}
            <div className="min-w-0 space-y-5">
              <CareerProfileExperiencesSection
                experiences={profile.experiences}
              />
              <CareerProfileProjectsSection projects={profile.projects} />
            </div>

            {/* Sidebar phải sticky (30%): Kỹ năng + Giới thiệu + Quyền riêng tư */}
            <aside className="space-y-4 desktop:sticky desktop:top-20">
              <CareerProfileSkillsSection skills={profile.skills} />
              <CareerProfileBioSection bio={profile.bio} />
              <CareerProfilePrivacyCard />
            </aside>
          </div>
        </div>
      )}
    </div>
  );
}

export default CareerProfileDetailPage;
