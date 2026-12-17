import type { ReactElement } from "react";
import { Link } from "react-router-dom";
import {
  Briefcase,
  Building2,
  Calendar,
  Check,
  ExternalLink,
  FileText,
  Globe,
  Handshake,
  Hash,
  History,
  Info,
  Lock,
  Mail,
  MapPin,
  PencilLine,
  Phone,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Alert, Button } from "@/components/ui";
import { RequestStatusPill } from "@/features/companies/components/CompanyApprovalMobileCard";
import { getSafeExternalUrl } from "@/features/companies/utils/verificationDisplay";
import { cn } from "@/shared/lib/cn";
import { formatDateTime } from "@/shared/lib/formatDate";
import {
  RELATIONSHIP_FILTER_OPTIONS,
  RELATIONSHIP_STATUS_META_MAP,
  type CompanyRelationshipStatus,
  type CrmCompany360Response,
} from "../types";
import {
  RelationshipStatusIcon,
  RelationshipStatusInline,
  VerificationStatusInline,
} from "./CrmStatusIndicators";

/* ── Khối 1: Company Summary (Chỉ đọc) ──────────────────────────────────── */

export function CrmCompanySummarySection({
  summary,
}: {
  summary: CrmCompany360Response["companySummary"]["data"];
}): ReactElement {
  const safeWebsite = getSafeExternalUrl(summary.website);

  return (
    <section
      id="section-summary"
      aria-label="Thông tin hồ sơ doanh nghiệp"
      className="scroll-mt-24 rounded-panel border border-line bg-surface p-5 shadow-sm md:p-6"
    >
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-card border border-brand-200 bg-brand-50 text-brand-600">
            <Building2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-h3 font-bold text-ink">
              Hồ sơ pháp nhân &amp; Giới thiệu
            </h2>
            <p className="text-small text-ink-2">
              Thông tin doanh nghiệp đồng bộ từ cổng Nhà tuyển dụng
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-pill border border-line bg-canvas px-3 py-1 text-caption font-medium text-ink-3">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Chỉ đọc</span>
        </span>
      </div>

      <dl className="grid grid-cols-1 gap-x-6 gap-y-4 md:grid-cols-2">
        <div className="space-y-1">
          <dt className="flex items-center gap-1.5 text-caption font-semibold uppercase tracking-wide text-ink-3">
            <Hash className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Mã số thuế</span>
          </dt>
          <dd className="font-mono text-body font-semibold tabular-nums text-ink">
            {summary.taxCode ?? (
              <span className="font-sans font-normal text-ink-3">
                Chưa cập nhật
              </span>
            )}
          </dd>
        </div>

        <div className="space-y-1">
          <dt className="flex items-center gap-1.5 text-caption font-semibold uppercase tracking-wide text-ink-3">
            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Email doanh nghiệp</span>
          </dt>
          <dd className="break-all text-body font-medium text-ink">
            <a
              href={`mailto:${summary.email}`}
              className="text-brand-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              {summary.email}
            </a>
          </dd>
        </div>

        <div className="space-y-1">
          <dt className="flex items-center gap-1.5 text-caption font-semibold uppercase tracking-wide text-ink-3">
            <Phone className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Số điện thoại tổng đài</span>
          </dt>
          <dd className="text-body font-medium tabular-nums text-ink">
            {summary.phone ? (
              <a
                href={`tel:${summary.phone}`}
                className="text-brand-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                {summary.phone}
              </a>
            ) : (
              <span className="text-ink-3">Chưa cập nhật</span>
            )}
          </dd>
        </div>

        <div className="space-y-1">
          <dt className="flex items-center gap-1.5 text-caption font-semibold uppercase tracking-wide text-ink-3">
            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Website</span>
          </dt>
          <dd className="break-all text-body font-medium text-ink">
            {safeWebsite ? (
              <a
                href={safeWebsite}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-brand-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <span>{summary.website}</span>
                <ExternalLink
                  className="h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
              </a>
            ) : (
              <span className="text-ink-3">Chưa cập nhật</span>
            )}
          </dd>
        </div>

        <div className="space-y-1">
          <dt className="flex items-center gap-1.5 text-caption font-semibold uppercase tracking-wide text-ink-3">
            <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Lĩnh vực hoạt động</span>
          </dt>
          <dd className="text-body font-medium text-ink">
            {summary.industry ? (
              <span className="inline-flex items-center rounded-pill border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-small font-medium text-brand-700">
                {summary.industry}
              </span>
            ) : (
              <span className="text-ink-3">Chưa cập nhật</span>
            )}
          </dd>
        </div>

        <div className="space-y-1">
          <dt className="flex items-center gap-1.5 text-caption font-semibold uppercase tracking-wide text-ink-3">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Quy mô nhân sự</span>
          </dt>
          <dd className="text-body font-medium text-ink">
            {summary.companySize ?? (
              <span className="text-ink-3">Chưa cập nhật</span>
            )}
          </dd>
        </div>

        <div className="space-y-1 md:col-span-2">
          <dt className="flex items-center gap-1.5 text-caption font-semibold uppercase tracking-wide text-ink-3">
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Địa chỉ trụ sở / Chi nhánh</span>
          </dt>
          <dd className="text-body font-medium text-ink">
            {summary.address ?? (
              <span className="text-ink-3">Chưa cập nhật</span>
            )}
          </dd>
        </div>
      </dl>

      {/* Giới thiệu doanh nghiệp */}
      <div className="mt-5 border-t border-line pt-4">
        <div className="mb-2 flex items-center gap-1.5 text-caption font-semibold uppercase tracking-wide text-ink-3">
          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Giới thiệu doanh nghiệp</span>
        </div>
        {summary.description ? (
          <p className="whitespace-pre-line text-small leading-relaxed text-ink-2">
            {summary.description}
          </p>
        ) : (
          <p className="text-small italic text-ink-3">
            Doanh nghiệp chưa bổ sung nội dung giới thiệu.
          </p>
        )}
      </div>

      {/* Mốc thời gian tạo / cập nhật */}
      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line pt-3.5 text-caption text-ink-3 tabular-nums">
        <span className="inline-flex items-center gap-1.5">
          <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Ngày tạo hồ sơ: {formatDateTime(summary.createdAt)}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <History className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Cập nhật gần nhất: {formatDateTime(summary.updatedAt)}</span>
        </span>
      </div>
    </section>
  );
}

/* ── Khối 2: Relationship CRM (Cho phép Career Center cập nhật) ──────────── */

const PIPELINE_STAGES: CompanyRelationshipStatus[] = [
  "NEW",
  "POTENTIAL",
  "ACTIVE",
  "PARTNER",
];

export function CrmRelationshipSection({
  relationship,
  onOpenUpdate,
}: {
  relationship: CrmCompany360Response["relationship"]["data"];
  onOpenUpdate: (presetStatus?: CompanyRelationshipStatus) => void;
}): ReactElement {
  const currentStatus = relationship.relationshipStatus;
  const currentMeta = RELATIONSHIP_STATUS_META_MAP[currentStatus];
  const activePipelineIdx = PIPELINE_STAGES.indexOf(currentStatus);

  return (
    <section
      id="section-relationship"
      aria-label="Phân loại quan hệ hợp tác CRM"
      className="scroll-mt-24 rounded-panel border border-line bg-surface p-5 shadow-sm md:p-6"
    >
      <div className="flex flex-col gap-3 border-b border-line pb-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-card border border-brand-200 bg-brand-50 text-brand-600">
            <Handshake className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-h3 font-bold text-ink">
              Quan hệ hợp tác đối tác (CRM)
            </h2>
            <p className="text-small text-ink-2">
              Phân loại mức độ gắn kết giữa doanh nghiệp với Career Center AGU
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="primary"
          size="sm"
          className="w-fit"
          onClick={() => onOpenUpdate()}
        >
          <PencilLine className="h-4 w-4" aria-hidden="true" />
          <span>Cập nhật quan hệ</span>
        </Button>
      </div>

      {/* Thẻ trạng thái hiện tại + mô tả */}
      <div className="mt-4 flex flex-col gap-3 rounded-card border border-line bg-canvas/60 p-4 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <p className="text-caption font-semibold uppercase tracking-wide text-ink-3">
            Phân loại hiện tại
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <RelationshipStatusInline
              status={currentStatus}
              labelOverride={relationship.relationshipLabel || currentMeta.label}
            />
            <span className="text-caption text-ink-3">·</span>
            <span className="text-small text-ink-2">
              {currentMeta.description}
            </span>
          </div>
        </div>
        <span className="shrink-0 text-caption text-ink-3 tabular-nums">
          Cập nhật: {formatDateTime(relationship.updatedAt)}
        </span>
      </div>

      {/* Lộ trình 4 nấc hợp tác + trạng thái Tạm ngừng */}
      <div className="mt-4 grid grid-cols-2 gap-2.5 md:grid-cols-5">
        {RELATIONSHIP_FILTER_OPTIONS.map((opt, idx) => {
          const isCurrent = opt.value === currentStatus;
          const isPassed =
            activePipelineIdx >= 0 &&
            opt.value !== "INACTIVE" &&
            idx < activePipelineIdx;

          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onOpenUpdate(opt.value)}
              title={`Chuyển nhanh sang "${opt.label}"`}
              className={cn(
                "rounded-card border p-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                isCurrent
                  ? "border-brand-500 bg-brand-50/80 ring-2 ring-brand-100 hover:bg-brand-50"
                  : isPassed
                    ? "border-success-border/60 bg-success-bg/35 hover:border-brand-400 hover:bg-brand-50/40"
                    : "border-line bg-surface hover:border-brand-400 hover:bg-brand-50/40 hover:shadow-sm",
              )}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 text-caption font-bold",
                    isCurrent
                      ? "text-brand-800"
                      : isPassed
                        ? "text-success-ink"
                        : "text-ink-2",
                  )}
                >
                  <RelationshipStatusIcon status={opt.value} />
                  <span>{opt.label}</span>
                </span>
                {isCurrent ? (
                  <span className="rounded-pill bg-brand-600 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                    Hiện tại
                  </span>
                ) : isPassed ? (
                  <Check
                    className="h-3.5 w-3.5 shrink-0 text-success-ink"
                    aria-hidden="true"
                  />
                ) : null}
              </div>
              <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-ink-3">
                {opt.description}
              </p>
            </button>
          );
        })}
      </div>

      <p className="mt-4 flex items-start gap-2 text-caption text-ink-3">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          Trạng thái quan hệ hợp tác CRM hoạt động độc lập với trạng thái thẩm
          định pháp nhân. Mọi lần cập nhật kèm lý do đều được lưu vào nhật ký
          kiểm toán.
        </span>
      </p>
    </section>
  );
}

/* ── Khối 3: Verification (Thẩm định pháp nhân & lịch sử) ───────────────── */

export function CrmCompanyVerificationSection({
  verification,
}: {
  verification: CrmCompany360Response["verification"]["data"];
}): ReactElement {
  const { submissionStats, history, latestRequest } = verification;

  return (
    <section
      id="section-verification"
      aria-label="Thẩm định pháp nhân và lịch sử xét duyệt"
      className="scroll-mt-24 rounded-panel border border-line bg-surface p-5 shadow-sm md:p-6"
    >
      <div className="flex flex-col gap-3 border-b border-line pb-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-card border border-brand-200 bg-brand-50 text-brand-600">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-h3 font-bold text-ink">
                Thẩm định pháp nhân
              </h2>
              <VerificationStatusInline
                status={verification.verificationStatus}
                labelOverride={verification.displayVerificationLabel}
              />
            </div>
            <p className="mt-0.5 text-small text-ink-2">
              {verification.isEligibleToRecruit
                ? "Doanh nghiệp đủ điều kiện đăng tin tuyển dụng và tiếp nhận ứng viên."
                : "Doanh nghiệp chưa mở khóa quyền đăng tin tuyển dụng chính thức."}
            </p>
          </div>
        </div>

        <Link to="/career-center/approvals/companies">
          <Button type="button" variant="outline" size="sm" className="bg-surface">
            <span>Tới hàng đợi thẩm định</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </Link>
      </div>

      {/* Thống kê số lần gửi */}
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-card border border-line bg-canvas/60 px-3.5 py-2.5">
          <p className="text-caption text-ink-3">Tổng lần gửi</p>
          <p className="mt-0.5 text-h3 font-bold tabular-nums text-ink">
            {submissionStats.totalSubmissions}
          </p>
        </div>
        <div className="rounded-card border border-success-border/60 bg-success-bg/30 px-3.5 py-2.5">
          <p className="text-caption text-success-ink">Đã phê duyệt</p>
          <p className="mt-0.5 text-h3 font-bold tabular-nums text-success-ink">
            {submissionStats.approvedCount}
          </p>
        </div>
        <div className="rounded-card border border-warning-border/60 bg-warning-bg/30 px-3.5 py-2.5">
          <p className="text-caption text-warning-ink">Đang chờ duyệt</p>
          <p className="mt-0.5 text-h3 font-bold tabular-nums text-warning-ink">
            {submissionStats.pendingCount}
          </p>
        </div>
        <div className="rounded-card border border-danger-border/60 bg-danger-bg/30 px-3.5 py-2.5">
          <p className="text-caption text-danger-ink">Bị từ chối</p>
          <p className="mt-0.5 text-h3 font-bold tabular-nums text-danger-ink">
            {submissionStats.rejectedCount}
          </p>
        </div>
      </div>

      {/* Lý do từ chối gần nhất (nếu yêu cầu gần nhất bị REJECTED) */}
      {latestRequest?.status === "REJECTED" && latestRequest.reason && (
        <Alert
          variant="danger"
          title="Lý do từ chối ở lần thẩm định gần nhất"
          className="mt-4"
        >
          {latestRequest.reason}
        </Alert>
      )}

      {/* Lịch sử xét duyệt */}
      <div className="mt-5">
        <h3 className="mb-3 flex items-center gap-2 text-small font-bold uppercase tracking-wide text-ink-2">
          <History className="h-4 w-4 text-brand-600" aria-hidden="true" />
          <span>Lịch sử yêu cầu xét duyệt ({history.length})</span>
        </h3>

        {history.length === 0 ? (
          <div className="rounded-card border border-line bg-canvas/50 p-6 text-center text-small text-ink-3">
            Doanh nghiệp chưa gửi yêu cầu thẩm định pháp nhân nào.
          </div>
        ) : (
          <>
            {/* Mobile cards */}
            <ul className="space-y-2.5 md:hidden">
              {history.map((item, idx) => {
                const attempt = history.length - idx;
                return (
                  <li
                    key={item.requestId}
                    className="rounded-card border border-line bg-canvas/40 p-3.5 text-small"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold tabular-nums text-ink">
                        Lần #{attempt}
                      </span>
                      <RequestStatusPill status={item.status} />
                    </div>
                    <div className="mt-2 space-y-1 text-caption text-ink-2 tabular-nums">
                      <p>Gửi lúc: {formatDateTime(item.submittedAt)}</p>
                      <p>Người gửi: {item.submitter?.email ?? "—"}</p>
                      <p>
                        Duyệt lúc:{" "}
                        {item.reviewedAt ? formatDateTime(item.reviewedAt) : "—"}
                      </p>
                      <p>Người duyệt: {item.reviewer?.email ?? "—"}</p>
                    </div>
                    {item.reason && (
                      <p className="mt-2 rounded-xs bg-danger-bg/50 px-2.5 py-1.5 text-caption font-medium text-danger-ink">
                        Lý do: {item.reason}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>

            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-small">
                <thead>
                  <tr className="border-b border-line bg-canvas/70 text-caption uppercase tracking-wider text-ink-3">
                    <th className="px-3.5 py-2.5 font-semibold">Lần</th>
                    <th className="px-3.5 py-2.5 font-semibold">Trạng thái</th>
                    <th className="px-3.5 py-2.5 font-semibold">
                      Người gửi / Thời điểm
                    </th>
                    <th className="px-3.5 py-2.5 font-semibold">
                      Người duyệt / Thời điểm
                    </th>
                    <th className="px-3.5 py-2.5 font-semibold">
                      Lý do / Ghi chú
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {history.map((item, idx) => {
                    const attempt = history.length - idx;
                    return (
                      <tr key={item.requestId} className="align-top">
                        <td className="px-3.5 py-3 font-semibold tabular-nums text-ink">
                          #{attempt}
                        </td>
                        <td className="px-3.5 py-3">
                          <RequestStatusPill status={item.status} />
                        </td>
                        <td className="px-3.5 py-3">
                          <p className="text-small text-ink">
                            {item.submitter?.email ?? "—"}
                          </p>
                          <p className="text-caption tabular-nums text-ink-3">
                            {formatDateTime(item.submittedAt)}
                          </p>
                        </td>
                        <td className="px-3.5 py-3">
                          <p className="text-small text-ink">
                            {item.reviewer?.email ?? "—"}
                          </p>
                          <p className="text-caption tabular-nums text-ink-3">
                            {item.reviewedAt
                              ? formatDateTime(item.reviewedAt)
                              : "Chưa xử lý"}
                          </p>
                        </td>
                        <td className="px-3.5 py-3">
                          {item.reason ? (
                            <span className="font-medium text-danger-ink">
                              {item.reason}
                            </span>
                          ) : (
                            <span className="text-ink-3">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
