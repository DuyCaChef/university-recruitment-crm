import { useEffect, useRef, useState, type ReactElement } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  History,
  X,
  XCircle,
} from "lucide-react";
import { Alert, Badge, Button } from "@/components/ui";
import { extractApiErrorMessage } from "@/shared/lib/apiError";
import { cn } from "@/shared/lib/cn";
import { formatDateTime } from "@/shared/lib/formatDate";
import { useCompanyVerificationDetail } from "../hooks/useCompanyQueries";
import type { DerivedVerificationDisplayState } from "../types";
import {
  DERIVED_VERIFICATION_UI,
  getCompanyInitials,
  RELATIONSHIP_STATUS_LABELS,
} from "../utils/verificationDisplay";
import {
  VerificationContactsCard,
  VerificationHistoryTimeline,
  VerificationLegalInfoCard,
  VerificationQuickChecksBar,
} from "./VerificationDetailSections";

type DrawerTab = "overview" | "history";

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

const VERIFICATION_STATE_ICONS: Record<
  DerivedVerificationDisplayState,
  typeof Clock
> = {
  NOT_SUBMITTED: AlertTriangle,
  PENDING_REVIEW: Clock,
  REJECTED: XCircle,
  APPROVED: CheckCircle2,
  SUSPENDED: AlertTriangle,
};

export interface CompanyVerificationDetailDrawerProps {
  companyId: string | null;
  queueCompanyIds?: string[];
  isModalOpen?: boolean;
  onSelectCompanyId?: (companyId: string) => void;
  onClose: () => void;
  onRequestApprove: (target: { companyId: string; companyName: string }) => void;
  onRequestReject: (target: { companyId: string; companyName: string }) => void;
}

export function CompanyVerificationDetailDrawer({
  companyId,
  queueCompanyIds,
  isModalOpen = false,
  onSelectCompanyId,
  onClose,
  onRequestApprove,
  onRequestReject,
}: CompanyVerificationDetailDrawerProps): ReactElement | null {
  const open = Boolean(companyId);
  const drawerRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  const [tabState, setTabState] = useState<{
    ownerCompanyId: string | null;
    tab: DrawerTab;
  }>({
    ownerCompanyId: null,
    tab: "overview",
  });

  const activeTab: DrawerTab =
    tabState.ownerCompanyId === companyId ? tabState.tab : "overview";

  const setActiveTab = (tab: DrawerTab): void => {
    setTabState({ ownerCompanyId: companyId, tab });
  };

  const {
    data: detail,
    isPending,
    isError,
    error,
    refetch,
  } = useCompanyVerificationDetail(companyId);

  // Khóa cuộn nền + trả focus về phần tử mở Drawer khi đóng
  useEffect(() => {
    if (!open) return;

    const previousActive =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const rafId = window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      document.body.style.overflow = previousOverflow;
      previousActive?.focus();
    };
  }, [open]);

  // Xử lý Escape & Focus Trap bên trong Drawer (tạm nhường khi modal xác nhận mở đè)
  useEffect(() => {
    if (!open || isModalOpen) return;

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key !== "Tab" || !drawerRef.current) return;

      const focusables = Array.from(
        drawerRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter(
        (el) => el.offsetParent !== null || el === document.activeElement,
      );

      if (focusables.length === 0) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (event.shiftKey) {
        if (
          document.activeElement === first ||
          !drawerRef.current.contains(document.activeElement)
        ) {
          event.preventDefault();
          last.focus();
        }
      } else if (
        document.activeElement === last ||
        !drawerRef.current.contains(document.activeElement)
      ) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, isModalOpen, onClose]);

  if (!open) return null;

  const canDecide = Boolean(
    detail &&
      detail.company.verificationStatus === "PENDING" &&
      detail.verificationHistory.some((item) => item.status === "PENDING"),
  );

  const companyName = detail?.company.name ?? "Chi tiết hồ sơ doanh nghiệp";
  const latestAttempt = detail?.verificationHistory[0] ?? detail?.request ?? null;
  const latestRejected = detail?.verificationHistory.find(
    (item) => item.status === "REJECTED",
  );

  const queueIds = queueCompanyIds ?? [];
  const currentQueueIndex = companyId ? queueIds.indexOf(companyId) : -1;
  const hasQueueNav =
    Boolean(onSelectCompanyId) && queueIds.length > 1 && currentQueueIndex >= 0;
  const hasPrev = hasQueueNav && currentQueueIndex > 0;
  const hasNext = hasQueueNav && currentQueueIndex < queueIds.length - 1;

  const StateIcon = detail
    ? VERIFICATION_STATE_ICONS[detail.company.displayVerificationState]
    : Clock;

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-ink/45 backdrop-blur-[2px] animate-agu-backdrop-in"
      onClick={onClose}
    >
      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="company-drawer-title"
        onClick={(event) => event.stopPropagation()}
        className="flex h-full w-full max-w-2xl flex-col border-l border-line bg-surface shadow-lg animate-agu-drawer-in"
      >
        {/* Header Drawer */}
        <header className="shrink-0 border-b border-line bg-surface px-5 pt-4 pb-3 md:px-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3.5">
              {detail?.company.logoUrl ? (
                <img
                  src={detail.company.logoUrl}
                  alt={`Logo ${companyName}`}
                  className="h-12 w-12 shrink-0 rounded-input border border-line object-cover"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-input border border-line bg-mist-100 text-body font-bold text-mist-ink">
                  {getCompanyInitials(companyName)}
                </div>
              )}

              <div className="min-w-0">
                <h2
                  id="company-drawer-title"
                  className="truncate text-h2 font-bold text-ink"
                  title={companyName}
                >
                  {companyName}
                </h2>

                {detail ? (
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <Badge
                      variant={
                        DERIVED_VERIFICATION_UI[
                          detail.company.displayVerificationState
                        ].badgeVariant
                      }
                      icon={<StateIcon className="h-3 w-3" aria-hidden="true" />}
                    >
                      {detail.company.displayVerificationLabel}
                    </Badge>
                    <Badge variant="neutral">
                      {
                        RELATIONSHIP_STATUS_LABELS[
                          detail.company.relationshipStatus
                        ]
                      }
                    </Badge>
                    {latestAttempt && (
                      <span className="text-caption text-ink-3 tabular-nums">
                        · Lần #{detail.submissionStats.totalSubmissions} ·{" "}
                        {formatDateTime(latestAttempt.submittedAt)}
                      </span>
                    )}
                  </div>
                ) : (
                  <p className="mt-1 text-small text-ink-3">
                    Đang tải hồ sơ doanh nghiệp...
                  </p>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {hasQueueNav && onSelectCompanyId && (
                <div
                  aria-label="Điều hướng hàng đợi hồ sơ"
                  className="mr-1 flex items-center gap-1 rounded-button border border-line bg-canvas/70 px-1 py-0.5"
                >
                  <button
                    type="button"
                    disabled={!hasPrev}
                    onClick={() =>
                      onSelectCompanyId(queueIds[currentQueueIndex - 1])
                    }
                    aria-label="Hồ sơ trước"
                    title="Hồ sơ trước"
                    className="rounded-xs p-1 text-ink-2 transition-colors hover:bg-surface hover:text-ink disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <span className="px-1 text-caption font-medium text-ink-2 tabular-nums">
                    {currentQueueIndex + 1}/{queueIds.length}
                  </span>
                  <button
                    type="button"
                    disabled={!hasNext}
                    onClick={() =>
                      onSelectCompanyId(queueIds[currentQueueIndex + 1])
                    }
                    aria-label="Hồ sơ tiếp theo"
                    title="Hồ sơ tiếp theo"
                    className="rounded-xs p-1 text-ink-2 transition-colors hover:bg-surface hover:text-ink disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}

              <button
                ref={closeButtonRef}
                type="button"
                onClick={onClose}
                aria-label="Đóng chi tiết hồ sơ"
                className="rounded-button p-1.5 text-ink-3 transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Segmented Tabs chuyển nhanh Hồ sơ & Lịch sử */}
          {detail && (
            <div
              role="tablist"
              aria-label="Phân mục chi tiết hồ sơ"
              className="mt-3.5 inline-flex items-center gap-1 rounded-input border border-line/70 bg-canvas p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "overview"}
                onClick={() => setActiveTab("overview")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-button px-3 py-1.5 text-small font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                  activeTab === "overview"
                    ? "bg-surface text-ink shadow-sm"
                    : "text-ink-2 hover:text-ink",
                )}
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hồ sơ pháp nhân</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "history"}
                onClick={() => setActiveTab("history")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-button px-3 py-1.5 text-small font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                  activeTab === "history"
                    ? "bg-surface text-ink shadow-sm"
                    : "text-ink-2 hover:text-ink",
                )}
              >
                <History className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Lịch sử xét duyệt</span>
                <span
                  className={cn(
                    "inline-flex min-w-[20px] items-center justify-center rounded-pill px-1.5 py-0.5 text-caption font-semibold tabular-nums",
                    detail.submissionStats.rejectedCount > 0
                      ? "bg-danger-bg text-danger-ink"
                      : "bg-subtle text-ink-2",
                  )}
                >
                  {detail.submissionStats.totalSubmissions}
                </span>
              </button>
            </div>
          )}
        </header>

        {/* Nội dung cuộn */}
        <div className="flex-1 space-y-4 overflow-y-auto bg-canvas/50 px-5 py-4 md:px-6 md:py-5">
          {isPending && (
            <div className="space-y-4">
              <div className="h-8 w-3/4 animate-pulse rounded-pill bg-subtle" />
              <div className="h-48 animate-pulse rounded-card border border-line bg-surface" />
              <div className="h-36 animate-pulse rounded-card border border-line bg-surface" />
            </div>
          )}

          {isError && (
            <div className="space-y-3 rounded-card border border-line bg-surface p-4">
              <Alert variant="danger" title="Không thể tải chi tiết doanh nghiệp">
                {extractApiErrorMessage(
                  error,
                  "Đã xảy ra lỗi khi tải chi tiết hồ sơ doanh nghiệp.",
                )}
              </Alert>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void refetch()}
              >
                Thử lại
              </Button>
            </div>
          )}

          {detail && activeTab === "overview" && (
            <>
              {/* Cảnh báo ngay đầu trang nếu doanh nghiệp từng bị từ chối và đang nộp lại */}
              {canDecide &&
                detail.submissionStats.rejectedCount > 0 &&
                latestRejected && (
                  <Alert
                    variant="warning"
                    title={`Hồ sơ nộp lại (lần #${detail.submissionStats.totalSubmissions}) — Đã từng bị từ chối ${detail.submissionStats.rejectedCount} lần`}
                  >
                    <div className="space-y-1.5">
                      {latestRejected.reason ? (
                        <p className="leading-relaxed">
                          <span className="font-semibold">
                            Lý do từ chối gần nhất:
                          </span>{" "}
                          {latestRejected.reason}
                        </p>
                      ) : (
                        <p>
                          Doanh nghiệp đã chỉnh sửa và gửi lại hồ sơ sau lần từ
                          chối trước.
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveTab("history")}
                        className="inline-flex items-center gap-1 text-caption font-semibold text-warning-ink underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                      >
                        <span>Xem toàn bộ lịch sử xét duyệt</span>
                        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </Alert>
                )}

              <VerificationQuickChecksBar
                company={detail.company}
                primaryContact={detail.primaryContact}
              />

              <VerificationLegalInfoCard company={detail.company} />

              <VerificationContactsCard
                primaryContact={detail.primaryContact}
                contacts={detail.contacts}
              />
            </>
          )}

          {detail && activeTab === "history" && (
            <VerificationHistoryTimeline
              history={detail.verificationHistory}
              stats={detail.submissionStats}
            />
          )}
        </div>

        {/* Footer hành động Phê duyệt / Từ chối */}
        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-line bg-surface px-5 py-3.5 md:px-6">
          <div className="flex items-center gap-2.5">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Đóng
            </Button>
            <span className="hidden text-caption text-ink-3 md:inline">
              Nhấn <kbd className="rounded-xs border border-line bg-canvas px-1.5 py-0.5 font-mono text-caption text-ink-2">Esc</kbd> để đóng
            </span>
          </div>

          {canDecide && detail && (
            <div className="flex items-center gap-2.5">
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() =>
                  onRequestReject({
                    companyId: detail.company.id,
                    companyName: detail.company.name,
                  })
                }
              >
                <XCircle className="h-4 w-4" aria-hidden="true" />
                <span>Từ chối</span>
              </Button>

              <Button
                type="button"
                variant="success"
                size="sm"
                onClick={() =>
                  onRequestApprove({
                    companyId: detail.company.id,
                    companyName: detail.company.name,
                  })
                }
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Phê duyệt</span>
              </Button>
            </div>
          )}
        </footer>
      </aside>
    </div>
  );
}
