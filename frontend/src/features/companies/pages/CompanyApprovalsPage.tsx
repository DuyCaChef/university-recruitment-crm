import { useState, type ReactElement } from "react";
import {
  ArrowDownUp,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  RefreshCw,
  Search,
  XCircle,
} from "lucide-react";
import { Alert, Badge, Button, Input } from "@/components/ui";
import { useDebounce } from "@/shared/hooks/useDebounce";
import { extractApiErrorMessage } from "@/shared/lib/apiError";
import { cn } from "@/shared/lib/cn";
import { formatDateTime } from "@/shared/lib/formatDate";
import {
  CompanyApprovalMobileCard,
  CompanyLogoThumbnail,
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
import { REQUEST_STATUS_META } from "../utils/verificationDisplay";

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
    <div className="space-y-6">
      {/* Header trang */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-h1 text-ink">
            Thẩm định Doanh nghiệp
          </h1>
          <p className="mt-1 text-small text-ink-2">
            Hàng đợi xét duyệt pháp nhân doanh nghiệp đăng ký tham gia tuyển
            dụng sinh viên AGU
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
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

      {/* Bộ lọc trạng thái, tìm kiếm & sắp xếp */}
      <section
        aria-label="Bộ lọc hàng đợi xét duyệt"
        className="rounded-panel border border-line bg-surface p-4 shadow-sm md:p-5"
      >
        <div className="flex flex-col gap-4 desktop:flex-row desktop:items-center desktop:justify-between">
          {/* Tabs trạng thái */}
          <div
            role="tablist"
            aria-label="Lọc theo trạng thái xét duyệt"
            className="flex flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 md:flex-wrap md:overflow-visible md:pb-0"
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
                    "shrink-0 whitespace-nowrap rounded-pill border px-3.5 py-1.5 text-small font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                    isActive
                      ? "border-brand-600 bg-brand-600 text-white"
                      : "border-line bg-subtle text-ink-2 hover:bg-surface hover:text-ink",
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Ô tìm kiếm & sắp xếp */}
          <div className="flex flex-col gap-3 md:flex-row md:items-end">
            <div className="w-full md:w-72">
              <Input
                id="company-verification-search"
                type="search"
                label="Tìm kiếm"
                value={searchInput}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Tên công ty, MST, email..."
                rightElement={
                  <Search className="h-4 w-4 text-ink-3" aria-hidden="true" />
                }
              />
            </div>

            <div className="flex items-end gap-2">
              <div className="flex min-w-0 flex-1 flex-col gap-1.5 md:flex-none">
                <label
                  htmlFor="company-verification-sort-by"
                  className="text-caption font-semibold text-ink-2"
                >
                  Sắp xếp
                </label>
                <select
                  id="company-verification-sort-by"
                  aria-label="Sắp xếp theo trường"
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value as VerificationQueueSortField);
                    setPage(1);
                  }}
                  className="h-11 w-full rounded-input border border-line-strong bg-surface px-3 text-body font-medium text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                >
                  <option value="createdAt">Ngày gửi yêu cầu</option>
                  <option value="reviewedAt">Ngày xét duyệt</option>
                </select>
              </div>

              <Button
                type="button"
                variant="outline"
                size="md"
                className="shrink-0"
                onClick={handleToggleSortOrder}
                title={
                  sortOrder === "asc"
                    ? "Đang xếp tăng dần (Cũ nhất trước)"
                    : "Đang xếp giảm dần (Mới nhất trước)"
                }
              >
                <ArrowDownUp className="h-4 w-4" aria-hidden="true" />
                <span>{sortOrder === "asc" ? "Cũ nhất" : "Mới nhất"}</span>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Bảng hàng đợi phân trang */}
      <section
        aria-label="Danh sách yêu cầu xét duyệt doanh nghiệp"
        className="overflow-hidden rounded-panel border border-line bg-surface shadow-sm"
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
          <div className="space-y-3 p-6">
            {[1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="h-16 animate-pulse rounded-card border border-line bg-subtle"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
            <Building2 className="h-10 w-10 text-ink-3" aria-hidden="true" />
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

            {/* Bảng dữ liệu đầy đủ cho Tablet & Desktop (>= 768px) */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[780px] border-collapse text-left text-small">
                <thead>
                  <tr className="border-b border-line bg-subtle/70 text-caption uppercase text-ink-3">
                    <th className="px-5 py-3 font-semibold">Doanh nghiệp</th>
                    <th className="px-4 py-3 font-semibold">
                      Người liên hệ chính
                    </th>
                    <th className="px-4 py-3 font-semibold">Lần / Ngày gửi</th>
                    <th className="px-4 py-3 font-semibold">Trạng thái</th>
                    <th className="px-5 py-3 text-right font-semibold">
                      Thao tác
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {items.map((item) => {
                    const statusMeta = REQUEST_STATUS_META[item.status];
                    const isPendingRequest = item.status === "PENDING";

                    return (
                      <tr
                        key={item.requestId}
                        className="transition-colors hover:bg-subtle/40"
                      >
                        {/* Doanh nghiệp */}
                        <td className="px-5 py-3.5 align-top">
                          <div className="flex items-start gap-3">
                            <CompanyLogoThumbnail
                              name={item.company.name}
                              logoUrl={item.company.logoUrl}
                            />

                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedCompanyId(item.company.id)
                                }
                                className="text-left font-semibold text-ink hover:text-brand-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                              >
                                {item.company.name}
                              </button>
                              <p className="text-small text-ink-2">
                                {item.company.email}
                              </p>
                              <p className="mt-0.5 text-mono font-mono text-ink-3">
                                MST: {item.company.taxCode ?? "Chưa cập nhật"}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Primary Contact */}
                        <td className="px-4 py-3.5 align-top text-small">
                          {item.company.primaryContact ? (
                            <div className="space-y-0.5">
                              <p className="font-semibold text-ink">
                                {item.company.primaryContact.fullName}
                              </p>
                              {item.company.primaryContact.position && (
                                <p className="text-ink-2">
                                  {item.company.primaryContact.position}
                                </p>
                              )}
                              <p className="text-ink-3">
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
                        <td className="px-4 py-3.5 align-top text-small">
                          <p className="font-semibold text-ink tabular-nums">
                            Lần gửi #{item.submissionCount}
                          </p>
                          <p className="mt-0.5 text-ink-2 tabular-nums">
                            {formatDateTime(item.submittedAt)}
                          </p>
                          {item.reviewedAt && (
                            <p className="mt-0.5 text-ink-3 tabular-nums">
                              Duyệt: {formatDateTime(item.reviewedAt)}
                            </p>
                          )}
                        </td>

                        {/* Trạng thái */}
                        <td className="px-4 py-3.5 align-top">
                          <Badge variant={statusMeta.variant}>
                            {statusMeta.label}
                          </Badge>
                          {item.reason && (
                            <p className="mt-1.5 max-w-xs line-clamp-2 text-small text-danger-ink">
                              {item.reason}
                            </p>
                          )}
                        </td>

                        {/* Thao tác */}
                        <td className="px-5 py-3.5 text-right align-top">
                          <div className="inline-flex flex-wrap items-center justify-end gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setSelectedCompanyId(item.company.id)
                              }
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Chi tiết</span>
                            </Button>

                            {isPendingRequest && (
                              <>
                                <Button
                                  type="button"
                                  variant="success"
                                  size="sm"
                                  onClick={() =>
                                    handleOpenApprove({
                                      companyId: item.company.id,
                                      companyName: item.company.name,
                                    })
                                  }
                                >
                                  <CheckCircle2
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>Duyệt</span>
                                </Button>

                                <Button
                                  type="button"
                                  variant="danger"
                                  size="sm"
                                  onClick={() =>
                                    handleOpenReject({
                                      companyId: item.company.id,
                                      companyName: item.company.name,
                                    })
                                  }
                                >
                                  <XCircle
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>Từ chối</span>
                                </Button>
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
            <div className="flex flex-col gap-3 border-t border-line bg-subtle/40 px-4 py-3.5 text-small text-ink-2 md:flex-row md:items-center md:justify-between md:px-5">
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
                  className="h-10 md:h-9"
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
                  className="h-10 md:h-9"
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
