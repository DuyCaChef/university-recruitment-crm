import { useState, type ReactElement } from "react";
import {
  ArrowDown,
  ArrowUp,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import { Alert, Button } from "@/components/ui";
import { useDebounce } from "@/shared/hooks/useDebounce";
import { extractApiErrorMessage } from "@/shared/lib/apiError";
import { cn } from "@/shared/lib/cn";
import { formatDateTime } from "@/shared/lib/formatDate";
import {
  CompanyApprovalMobileCard,
  CompanyLogoThumbnail,
  RequestStatusPill,
  ResubmitChip,
} from "../components/CompanyApprovalMobileCard";
import { CompanyVerificationDetailDrawer } from "../components/CompanyVerificationDetailDrawer";
import {
  ApproveCompanyDialog,
  RejectCompanyDialog,
} from "../components/VerifyCompanyModals";
import {
  useCompanyVerificationQueue,
  useVerifyCompany,
} from "../hooks/useCompanyQueries";
import type {
  SortDirection,
  VerificationQueueSortField,
  VerificationQueueStatusFilter,
} from "../types";

const STATUS_TABS: Array<{
  value: VerificationQueueStatusFilter;
  label: string;
}> = [
  { value: "PENDING", label: "Chờ duyệt" },
  { value: "APPROVED", label: "Đã duyệt" },
  { value: "REJECTED", label: "Từ chối" },
  { value: "ALL", label: "Tất cả" },
];

const PAGE_SIZE = 10;

interface DecisionTarget {
  companyId: string;
  companyName: string;
}

export default function CompanyApprovalsPage(): ReactElement {
  const [statusFilter, setStatusFilter] =
    useState<VerificationQueueStatusFilter>("PENDING");
  const [searchInput, setSearchInput] = useState("");
  const [sortBy, setSortBy] = useState<VerificationQueueSortField>("createdAt");
  const [sortOrder, setSortOrder] = useState<SortDirection>("asc");
  const [page, setPage] = useState(1);

  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(
    null,
  );
  const [approveTarget, setApproveTarget] = useState<DecisionTarget | null>(
    null,
  );
  const [rejectTarget, setRejectTarget] = useState<DecisionTarget | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const debouncedSearch = useDebounce(searchInput, 350);

  const queueQuery = useCompanyVerificationQueue({
    page,
    limit: PAGE_SIZE,
    status: statusFilter,
    search: debouncedSearch,
    sortBy,
    sortOrder,
  });

  const verifyMutation = useVerifyCompany();

  const handleStatusTabChange = (
    nextStatus: VerificationQueueStatusFilter,
  ): void => {
    setStatusFilter(nextStatus);
    setPage(1);
    setSortBy(nextStatus === "PENDING" ? "createdAt" : "reviewedAt");
    setSortOrder(nextStatus === "PENDING" ? "asc" : "desc");
  };

  const handleSearchChange = (value: string): void => {
    setSearchInput(value);
    setPage(1);
  };

  const handleToggleSortOrder = (): void => {
    setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    setPage(1);
  };

  const handleOpenApprove = (target: DecisionTarget): void => {
    verifyMutation.reset();
    setApproveTarget(target);
  };

  const handleOpenReject = (target: DecisionTarget): void => {
    verifyMutation.reset();
    setRejectTarget(target);
  };

  const handleConfirmApprove = (): void => {
    if (!approveTarget) return;

    verifyMutation.mutate(
      {
        companyId: approveTarget.companyId,
        payload: { status: "APPROVED" },
      },
      {
        onSuccess: () => {
          setActionNotice(
            `Đã phê duyệt doanh nghiệp "${approveTarget.companyName}".`,
          );
          setApproveTarget(null);
          setSelectedCompanyId(null);
        },
      },
    );
  };

  const handleConfirmReject = (reason: string): void => {
    if (!rejectTarget) return;

    verifyMutation.mutate(
      {
        companyId: rejectTarget.companyId,
        payload: {
          status: "REJECTED",
          rejection_reason: reason,
        },
      },
      {
        onSuccess: () => {
          setActionNotice(
            `Đã từ chối hồ sơ doanh nghiệp "${rejectTarget.companyName}".`,
          );
          setRejectTarget(null);
          setSelectedCompanyId(null);
        },
      },
    );
  };

  const items = queueQuery.data?.items ?? [];
  const queueCompanyIds = Array.from(
    new Set(items.map((item) => item.company.id)),
  );
  const meta = queueQuery.data?.meta ?? {
    total: 0,
    page: 1,
    limit: PAGE_SIZE,
    totalPages: 0,
  };
  const safeTotalPages = Math.max(meta.totalPages, 1);

  return (
    <div className="space-y-5">
      {/* Header trang tối giản, giàu ngữ cảnh */}
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-pill border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-caption font-semibold text-brand-700">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thẩm định pháp nhân</span>
          </span>

          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <h1 className="text-h1 text-ink">Thẩm định Doanh nghiệp</h1>
            {!queueQuery.isPending && (
              <span className="rounded-pill border border-line bg-surface px-2.5 py-0.5 text-caption font-semibold text-ink-2 tabular-nums shadow-sm">
                {meta.total} hồ sơ
              </span>
            )}
          </div>

          <p className="mt-1 text-small text-ink-2">
            Hàng đợi xét duyệt pháp nhân doanh nghiệp đăng ký tham gia tuyển
            dụng sinh viên AGU
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-fit bg-surface"
          onClick={() => void queueQuery.refetch()}
          isLoading={queueQuery.isFetching && !queueQuery.isPending}
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          <span>Làm mới hàng đợi</span>
        </Button>
      </div>

      {actionNotice && (
        <Alert variant="success" title="Đã xử lý yêu cầu xét duyệt">
          {actionNotice}
        </Alert>
      )}

      {/* Thanh Toolbar hợp nhất trên 1 trục ngang */}
      <section
        aria-label="Bộ lọc hàng đợi xét duyệt"
        className="rounded-panel border border-line-strong/75 bg-surface p-3 shadow-sm md:p-3.5"
      >
        <div className="flex flex-col gap-3 desktop:flex-row desktop:items-center desktop:justify-between">
          {/* Segmented Control trạng thái */}
          <div
            role="tablist"
            aria-label="Lọc theo trạng thái xét duyệt"
            className="flex flex-nowrap items-center gap-1 overflow-x-auto rounded-pill border border-line bg-canvas p-1 no-scrollbar desktop:w-fit"
          >
            {STATUS_TABS.map((tab) => {
              const isActive = statusFilter === tab.value;
              return (
                <button
                  key={tab.value}
                  role="tab"
                  type="button"
                  aria-selected={isActive}
                  onClick={() => handleStatusTabChange(tab.value)}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-pill px-3.5 py-1.5 text-small font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                    isActive
                      ? "bg-brand-600 text-white shadow-sm"
                      : "text-ink-2 hover:bg-surface/80 hover:text-ink",
                  )}
                >
                  <span>{tab.label}</span>
                  {isActive && !queueQuery.isPending && (
                    <span className="rounded-pill bg-white/20 px-1.5 py-0.5 text-caption leading-none tabular-nums text-white">
                      {meta.total}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Ô tìm kiếm & sắp xếp thẳng hàng */}
          <div className="flex flex-col gap-2.5 md:flex-row md:items-center">
            <div className="relative w-full md:w-64 desktop:w-72">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3"
                aria-hidden="true"
              />
              <input
                id="company-verification-search"
                type="search"
                aria-label="Tìm kiếm doanh nghiệp theo tên, mã số thuế hoặc email"
                value={searchInput}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Tìm tên công ty, MST, email..."
                className="h-10 w-full rounded-input border border-line-strong bg-canvas/40 pl-9 pr-9 text-small text-ink placeholder:text-ink-3 transition-colors hover:border-brand-400 focus:border-brand-600 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand-100 [&::-webkit-search-cancel-button]:appearance-none"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => handleSearchChange("")}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xs p-1 text-ink-3 transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 md:flex-none">
                <select
                  id="company-verification-sort-by"
                  aria-label="Sắp xếp theo trường"
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value as VerificationQueueSortField);
                    setPage(1);
                  }}
                  className="h-10 w-full appearance-none rounded-input border border-line-strong bg-surface pl-3 pr-8 text-small font-medium text-ink transition-colors hover:border-brand-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
                >
                  <option value="createdAt">Ngày gửi yêu cầu</option>
                  <option value="reviewedAt">Ngày xét duyệt</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3"
                  aria-hidden="true"
                />
              </div>

              <Button
                type="button"
                variant="outline"
                size="md"
                className="group h-11 shrink-0 gap-2 rounded-pill border-line-strong bg-surface px-2.5 text-ink-2 shadow-sm hover:border-brand-400 hover:bg-brand-100 hover:text-brand-800"
                onClick={handleToggleSortOrder}
                aria-pressed={sortOrder === "asc"}
                title={
                  sortOrder === "asc"
                    ? "Đang sắp xếp tăng dần (cũ nhất trước) — bấm để chuyển giảm dần"
                    : "Đang sắp xếp giảm dần (mới nhất trước) — bấm để chuyển tăng dần"
                }
                aria-label={
                  sortOrder === "asc"
                    ? "Thứ tự tăng dần, cũ nhất trước; bấm để đổi sang giảm dần"
                    : "Thứ tự giảm dần, mới nhất trước; bấm để đổi sang tăng dần"
                }
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-pill bg-brand-600 text-white shadow-sm transition-colors group-hover:bg-brand-700">
                  {sortOrder === "asc" ? (
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  )}
                </span>
                <span className="hidden text-caption font-semibold desktop:inline">
                  {sortOrder === "asc" ? "Tăng dần" : "Giảm dần"}
                </span>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Bảng / Thẻ hàng đợi phân trang */}
      <section
        aria-label="Danh sách yêu cầu xét duyệt doanh nghiệp"
        className="overflow-hidden rounded-panel border border-line-strong/75 bg-surface shadow-sm"
      >
        {queueQuery.isError ? (
          <div className="space-y-3 p-6">
            <Alert variant="danger" title="Không thể tải hàng đợi xét duyệt">
              {extractApiErrorMessage(
                queueQuery.error,
                "Đã xảy ra lỗi khi tải danh sách xét duyệt doanh nghiệp.",
              )}
            </Alert>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void queueQuery.refetch()}
            >
              Thử lại
            </Button>
          </div>
        ) : queueQuery.isPending ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="h-16 animate-pulse rounded-card border border-line bg-subtle/70"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2.5 px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-card border border-line bg-canvas text-ink-3">
              <Building2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="text-h3 text-ink">
              Không có yêu cầu xét duyệt phù hợp
            </h2>
            <p className="max-w-md text-small text-ink-2">
              {statusFilter === "PENDING"
                ? "Hiện tại chưa có doanh nghiệp nào đang chờ thẩm định trong hàng đợi."
                : "Không tìm thấy hồ sơ doanh nghiệp khớp với bộ lọc hiện tại."}
            </p>
          </div>
        ) : (
          <>
            {/* Danh sách thẻ dành riêng cho Mobile (< 768px) */}
            <div className="space-y-3 bg-canvas/40 p-3.5 md:hidden">
              {items.map((item) => (
                <CompanyApprovalMobileCard
                  key={item.requestId}
                  item={item}
                  onViewDetail={setSelectedCompanyId}
                  onApprove={handleOpenApprove}
                  onReject={handleOpenReject}
                />
              ))}
            </div>

            {/* Bảng dữ liệu thanh thoát cho Tablet & Desktop (>= 768px) */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[780px] border-collapse text-left text-small">
                <thead>
                  <tr className="border-b border-line bg-canvas/70 text-caption uppercase tracking-wider text-ink-3">
                    <th className="px-5 py-3 font-semibold">Doanh nghiệp</th>
                    <th className="px-4 py-3 font-semibold">
                      Người liên hệ chính
                    </th>
                    <th className="px-4 py-3 font-semibold">Lần / Ngày gửi</th>
                    <th className="px-4 py-3 font-semibold">Trạng thái</th>
                    <th className="whitespace-nowrap px-5 py-3 text-right font-semibold">
                      Thao tác
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {items.map((item) => {
                    const isPendingRequest = item.status === "PENDING";

                    return (
                      <tr
                        key={item.requestId}
                        onClick={() => setSelectedCompanyId(item.company.id)}
                        className="group cursor-pointer transition-colors hover:bg-brand-50/35"
                      >
                        {/* Doanh nghiệp */}
                        <td className="px-5 py-4 align-top">
                          <div className="flex items-start gap-3">
                            <CompanyLogoThumbnail
                              name={item.company.name}
                              logoUrl={item.company.logoUrl}
                            />

                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  setSelectedCompanyId(item.company.id);
                                }}
                                className="text-left font-semibold text-ink transition-colors group-hover:text-brand-text group-hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                              >
                                {item.company.name}
                              </button>

                              {(item.company.industry ||
                                item.company.companySize) && (
                                <p className="mt-0.5 text-caption text-ink-3">
                                  {[
                                    item.company.industry,
                                    item.company.companySize,
                                  ]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </p>
                              )}

                              <div className="mt-1 flex flex-wrap items-center gap-2">
                                <span className="text-small text-ink-2">
                                  {item.company.email}
                                </span>
                                <span className="rounded-xs border border-line bg-canvas px-1.5 py-0.5 font-mono text-caption text-ink-2 tabular-nums">
                                  MST:{" "}
                                  {item.company.taxCode ?? "Chưa cập nhật"}
                                </span>
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Primary Contact */}
                        <td className="px-4 py-4 align-top text-small">
                          {item.company.primaryContact ? (
                            <div className="space-y-0.5">
                              <p className="font-semibold text-ink">
                                {item.company.primaryContact.fullName}
                              </p>
                              {item.company.primaryContact.position && (
                                <p className="text-caption text-ink-2">
                                  {item.company.primaryContact.position}
                                </p>
                              )}
                              <p className="text-caption text-ink-3 tabular-nums">
                                {item.company.primaryContact.phone ||
                                  item.company.primaryContact.email}
                              </p>
                            </div>
                          ) : (
                            <span className="text-ink-3">
                              {item.submitter?.email ?? "—"}
                            </span>
                          )}
                        </td>

                        {/* Lần gửi & ngày gửi */}
                        <td className="px-4 py-4 align-top text-small">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-ink tabular-nums">
                              Lần gửi #{item.submissionCount}
                            </span>
                            {item.submissionCount > 1 && <ResubmitChip />}
                          </div>
                          <p className="mt-1 text-caption text-ink-2 tabular-nums">
                            {formatDateTime(item.submittedAt)}
                          </p>
                          {item.reviewedAt && (
                            <p className="mt-0.5 text-caption text-ink-3 tabular-nums">
                              Duyệt: {formatDateTime(item.reviewedAt)}
                            </p>
                          )}
                        </td>

                        {/* Trạng thái */}
                        <td className="px-4 py-4 align-top">
                          <RequestStatusPill status={item.status} />
                          {item.reason && (
                            <p className="mt-1.5 max-w-xs line-clamp-2 text-caption text-danger-ink">
                              {item.reason}
                            </p>
                          )}
                        </td>

                        {/* Thao tác: Soft-tinted -> Solid on Hover */}
                        <td
                          className="whitespace-nowrap px-5 py-4 text-right align-top"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <div className="inline-flex shrink-0 items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedCompanyId(item.company.id)
                              }
                              title="Xem chi tiết hồ sơ"
                              aria-label={`Xem chi tiết ${item.company.name}`}
                              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-button border border-line-strong/80 bg-surface text-ink-2 transition-all duration-150 hover:-translate-y-0.5 hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                            >
                              <Eye
                                className="h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                              />
                            </button>

                            {isPendingRequest && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleOpenApprove({
                                      companyId: item.company.id,
                                      companyName: item.company.name,
                                    })
                                  }
                                  className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-button border border-success-border bg-success-bg/70 px-3 text-small font-semibold text-success-ink transition-all duration-150 hover:-translate-y-0.5 hover:border-green-600 hover:bg-green-600 hover:text-white hover:shadow-sm active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                                >
                                  <CheckCircle2
                                    className="h-3.5 w-3.5 shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span>Duyệt</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    handleOpenReject({
                                      companyId: item.company.id,
                                      companyName: item.company.name,
                                    })
                                  }
                                  className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-button border border-danger-border bg-danger-bg/70 px-3 text-small font-semibold text-danger-ink transition-all duration-150 hover:-translate-y-0.5 hover:border-red-600 hover:bg-red-600 hover:text-white hover:shadow-sm active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                                >
                                  <XCircle
                                    className="h-3.5 w-3.5 shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span>Từ chối</span>
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Phân trang */}
            <div className="flex flex-col gap-3 border-t border-line bg-canvas/50 px-4 py-3 text-small text-ink-2 md:flex-row md:items-center md:justify-between md:px-5">
              <p className="tabular-nums">
                Hiển thị trang <strong className="text-ink">{meta.page}</strong>{" "}
                / <strong className="text-ink">{safeTotalPages}</strong> • Tổng{" "}
                <strong className="text-ink">{meta.total}</strong> yêu cầu
              </p>

              <div className="grid grid-cols-2 gap-2 md:flex md:items-center">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-10 bg-surface md:h-9"
                  disabled={meta.page <= 1 || queueQuery.isFetching}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Trước</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-10 bg-surface md:h-9"
                  disabled={
                    meta.page >= safeTotalPages || queueQuery.isFetching
                  }
                  onClick={() => setPage((p) => p + 1)}
                >
                  <span>Sau</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </>
        )}
      </section>

      {/* Drawer xem chi tiết hồ sơ + lịch sử các lần từ chối cũ */}
      <CompanyVerificationDetailDrawer
        companyId={selectedCompanyId}
        queueCompanyIds={queueCompanyIds}
        isModalOpen={Boolean(approveTarget || rejectTarget)}
        onSelectCompanyId={setSelectedCompanyId}
        onClose={() => setSelectedCompanyId(null)}
        onRequestApprove={handleOpenApprove}
        onRequestReject={handleOpenReject}
      />

      {/* Modal xác nhận Phê duyệt */}
      <ApproveCompanyDialog
        target={approveTarget}
        isPending={verifyMutation.isPending}
        error={approveTarget ? verifyMutation.error : null}
        onClose={() => setApproveTarget(null)}
        onConfirm={handleConfirmApprove}
      />

      {/* Modal Từ chối (bắt buộc nhập lý do) */}
      <RejectCompanyDialog
        target={rejectTarget}
        isPending={verifyMutation.isPending}
        error={rejectTarget ? verifyMutation.error : null}
        onClose={() => setRejectTarget(null)}
        onSubmitReason={handleConfirmReject}
      />
    </div>
  );
}
