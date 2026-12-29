import { useEffect, useRef, useState, type ReactElement } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { isAxiosError } from "axios";
import {
  ArrowLeft,
  Check,
  Copy,
  Printer,
  RefreshCw,
  UserX,
} from "lucide-react";
import { Alert, Button } from "@/components/ui";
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

  const isNotFoundOrInvalid =
    !studentId ||
    (isError &&
      isAxiosError(error) &&
      (error.response?.status === 404 || error.response?.status === 400));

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

      {/* 404 / 400 Not Found State */}
      {!isPending && isNotFoundOrInvalid && (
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

      {/* 403 Forbidden / Network / Other Error State */}
      {!isPending && isError && !isNotFoundOrInvalid && (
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
