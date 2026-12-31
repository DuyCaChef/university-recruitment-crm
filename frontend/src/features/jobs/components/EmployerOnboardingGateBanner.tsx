import type { ReactElement } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Ban,
  Check,
  Clock,
  Lock,
  ShieldAlert,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import type { MyCompanyProfile } from "@/features/companies/types";
import { cn } from "@/shared/lib/cn";
import { getEmployerOnboardingGateCopy } from "../constants/jobDisplay";

interface EmployerOnboardingGateBannerProps {
  company: MyCompanyProfile | undefined;
  isLoading: boolean;
}

/**
 * Onboarding Gate hiển thị trên không gian quản lý tin tuyển dụng khi doanh nghiệp
 * chưa đạt trạng thái APPROVED, giúp người dùng biết rõ lý do khóa tạo/sửa/gửi tin
 * và điều hướng thẳng tới bước mở khóa thay vì gặp lỗi 403 từ API về sau.
 */
export function EmployerOnboardingGateBanner({
  company,
  isLoading,
}: EmployerOnboardingGateBannerProps): ReactElement | null {
  if (isLoading) {
    return (
      <div
        aria-label="Đang kiểm tra điều kiện tuyển dụng của doanh nghiệp"
        className="rounded-panel border border-line bg-surface p-5 shadow-sm"
      >
        <div className="flex items-start gap-3.5">
          <div className="h-10 w-10 shrink-0 animate-pulse rounded-card bg-subtle" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-56 animate-pulse rounded-xs bg-subtle" />
            <div className="h-3.5 w-3/4 animate-pulse rounded-xs bg-subtle" />
          </div>
        </div>
      </div>
    );
  }

  if (!company || company.verificationStatus === "APPROVED") {
    return null;
  }

  const displayState = company.displayVerificationState;
  const copy = getEmployerOnboardingGateCopy(displayState);
  const isDanger = copy.tone === "danger";

  const step1Done = displayState !== "NOT_SUBMITTED";
  const step2Active = displayState === "PENDING_REVIEW";
  const step2Failed = displayState === "REJECTED";

  const GateIcon =
    displayState === "SUSPENDED"
      ? Ban
      : displayState === "REJECTED"
        ? AlertCircle
        : displayState === "PENDING_REVIEW"
          ? Clock
          : AlertTriangle;

  return (
    <section
      role={isDanger ? "alert" : "status"}
      aria-label="Điều kiện mở khóa đăng tin tuyển dụng"
      className={cn(
        "rounded-panel border p-5 shadow-sm transition-colors md:p-6",
        isDanger
          ? "border-danger-border bg-danger-bg"
          : "border-warning-border bg-warning-bg",
      )}
    >
      <div className="flex flex-col gap-4 desktop:flex-row desktop:items-start desktop:justify-between">
        <div className="flex items-start gap-3.5">
          <div
            className={cn(
              "flex h-11 w-11 shrink-0 items-center justify-center rounded-card border bg-surface shadow-sm",
              isDanger
                ? "border-danger-border text-danger-ink"
                : "border-warning-border text-warning-ink",
            )}
          >
            <GateIcon className="h-5 w-5" aria-hidden="true" />
          </div>

          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={isDanger ? "danger" : "warning"}
                className="bg-surface normal-case tracking-normal"
                icon={<Lock className="h-3 w-3 shrink-0" aria-hidden="true" />}
              >
                Điều kiện đăng tin • {copy.badgeLabel}
              </Badge>
              <span
                className={cn(
                  "text-caption font-semibold",
                  isDanger ? "text-danger-ink" : "text-warning-ink",
                )}
              >
                Tạm khóa tạo &amp; gửi duyệt tin mới
              </span>
            </div>

            <div>
              <h2 className="text-h3 text-ink">{copy.title}</h2>
              <p className="mt-1 max-w-3xl text-small text-ink-2">
                {copy.description}
              </p>
            </div>

            {displayState === "REJECTED" && company.latestRejectionReason && (
              <div className="rounded-card border border-danger-border bg-surface p-3.5">
                <p className="inline-flex items-center gap-1.5 text-caption font-bold uppercase tracking-wider text-danger-ink">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Lý do từ chối từ Career Center AGU</span>
                </p>
                <p className="mt-1 text-small font-medium text-ink">
                  {company.latestRejectionReason}
                </p>
              </div>
            )}

            {/* Tiến trình 3 bước mở khóa đăng tin (ẩn khi tài khoản bị SUSPENDED sau duyệt) */}
            {displayState !== "SUSPENDED" && (
              <ol
                aria-label="Các bước mở khóa quyền đăng tin tuyển dụng"
                className="flex flex-wrap items-center gap-2 pt-0.5 text-caption"
              >
                <li
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-pill border bg-surface px-2.5 py-1 font-semibold",
                    step1Done
                      ? "border-success-border text-success-ink"
                      : "border-warning-border text-warning-ink",
                  )}
                >
                  {step1Done ? (
                    <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <span className="font-mono text-mono">1.</span>
                  )}
                  <span>Hoàn thiện &amp; gửi hồ sơ</span>
                </li>

                <li
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-pill border bg-surface px-2.5 py-1 font-semibold",
                    step2Failed
                      ? "border-danger-border text-danger-ink"
                      : step2Active
                        ? "border-warning-border text-warning-ink"
                        : "border-line text-ink-3",
                  )}
                >
                  <span className="font-mono text-mono">2.</span>
                  <span>
                    {step2Failed
                      ? "Thẩm định chưa đạt"
                      : step2Active
                        ? "Đang chờ Career Center duyệt"
                        : "Career Center thẩm định"}
                  </span>
                </li>

                <li className="inline-flex items-center gap-1.5 rounded-pill border border-line bg-surface px-2.5 py-1 font-medium text-ink-3">
                  <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>3. Mở khóa tạo &amp; đăng tin</span>
                </li>
              </ol>
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5 desktop:justify-end">
          <Link
            to={copy.primaryCtaTo}
            className={cn(
              "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-button px-4 text-small font-semibold text-white shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2",
              isDanger
                ? "bg-danger-600 hover:bg-danger-700"
                : "bg-brand-600 hover:bg-brand-solid-hover",
            )}
          >
            <span>{copy.primaryCtaLabel}</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>

          {copy.secondaryCtaLabel && copy.secondaryCtaTo && (
            <Link
              to={copy.secondaryCtaTo}
              className={cn(
                "inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-button border bg-surface px-3.5 text-small font-semibold transition-colors hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2",
                isDanger
                  ? "border-danger-border text-danger-ink"
                  : "border-warning-border text-warning-ink",
              )}
            >
              <span>{copy.secondaryCtaLabel}</span>
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
