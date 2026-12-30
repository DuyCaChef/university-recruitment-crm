import { useEffect, useState, type ReactElement } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Building2,
  Clock,
  ExternalLink,
  Handshake,
  Hash,
  PencilLine,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { Alert, Button } from "@/components/ui";
import { getSafeExternalUrl } from "@/features/companies/utils/verificationDisplay";
import { extractApiErrorMessage } from "@/shared/lib/apiError";
import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/formatDate";
import {
  CrmCompanySummarySection,
  CrmCompanyVerificationSection,
  CrmRelationshipSection,
} from "../components/CrmCompany360Sections";
import { CrmCompanyContactsSection } from "../components/CrmCompanyContactsSection";
import { CrmContactDetailDrawer } from "../components/CrmContactDetailDrawer";
import {
  CrmCompanyAvatar,
  RelationshipHeroBadge,
  VerificationHeroBadge,
} from "../components/CrmStatusIndicators";
import { UpdateRelationshipModal } from "../components/UpdateRelationshipModal";
import { useCrmCompany360 } from "../hooks/useCrmCompanies";
import {
  RELATIONSHIP_STATUS_META_MAP,
  type CompanyRelationshipStatus,
  type UpdateCompanyRelationshipResponse,
} from "../types";

const SECTION_LINKS = [
  { id: "section-summary", label: "Hồ sơ doanh nghiệp", Icon: Building2 },
  { id: "section-relationship", label: "Quan hệ CRM", Icon: Handshake },
  { id: "section-verification", label: "Thẩm định", Icon: ShieldCheck },
  { id: "section-contacts", label: "Danh bạ liên hệ", Icon: Users },
] as const;

export default function CrmCompany360Page(): ReactElement {
  const { companyId } = useParams<{ companyId: string }>();
  const navigate = useNavigate();
  const query = useCrmCompany360(companyId);

  const handleBackToList = (): void => {
    const historyIdx = (window.history.state as { idx?: number } | null)?.idx;
    if (typeof historyIdx === "number" && historyIdx > 0) {
      navigate(-1);
      return;
    }
    navigate("/career-center/companies");
  };

  const [selectedContactId, setSelectedContactId] = useState<string | null>(
    null,
  );
  const [relationshipModalState, setRelationshipModalState] = useState<{
    open: boolean;
    presetStatus?: CompanyRelationshipStatus;
  }>({ open: false });
  const [notice, setNotice] = useState<string | null>(null);
  const [activeSectionId, setActiveSectionId] =
    useState<string>("section-summary");

  // Tự động đánh dấu mục đang xem khi người dùng cuộn trang
  useEffect(() => {
    if (!query.data) return;

    const elements = SECTION_LINKS.map((s) =>
      document.getElementById(s.id),
    ).filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (a, b) => a.boundingClientRect.top - b.boundingClientRect.top,
          );
        if (visible.length > 0) {
          setActiveSectionId(visible[0].target.id);
        }
      },
      {
        rootMargin: "-140px 0px -55% 0px",
        threshold: 0,
      },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [query.data]);

  if (!companyId) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <Alert variant="danger" title="Thiếu mã doanh nghiệp">
          Đường dẫn không hợp lệ. Vui lòng quay lại danh sách doanh nghiệp CRM.
        </Alert>
        <Link to="/career-center/companies">
          <Button type="button" variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Quay lại danh sách</span>
          </Button>
        </Link>
      </div>
    );
  }

  if (query.isPending) {
    return (
      <div className="mx-auto max-w-7xl space-y-5" aria-busy="true">
        <div className="h-48 animate-pulse rounded-panel border border-line bg-surface" />
        <div className="grid grid-cols-1 gap-5 desktop:grid-cols-12">
          <div className="h-80 animate-pulse rounded-panel border border-line bg-surface desktop:col-span-7" />
          <div className="h-80 animate-pulse rounded-panel border border-line bg-surface desktop:col-span-5" />
        </div>
        <div className="h-72 animate-pulse rounded-panel border border-line bg-surface" />
      </div>
    );
  }

  if (query.isError || !query.data) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <Alert variant="danger" title="Không thể tải hồ sơ Company 360°">
          {extractApiErrorMessage(
            query.error,
            "Không tìm thấy doanh nghiệp hoặc đã xảy ra lỗi khi tải dữ liệu 360°.",
          )}
        </Alert>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/career-center/companies">
            <Button type="button" variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Quay lại danh sách</span>
            </Button>
          </Link>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void query.refetch()}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Thử tải lại</span>
          </Button>
        </div>
      </div>
    );
  }

  const data = query.data;
  const summary = data.companySummary.data;
  const verification = data.verification.data;
  const contacts = data.contacts.data;
  const relationship = data.relationship.data;
  const safeWebsite = getSafeExternalUrl(summary.website);

  const openRelationshipModal = (presetStatus?: CompanyRelationshipStatus): void => {
    setRelationshipModalState({ open: true, presetStatus });
  };

  const handleRelationshipUpdated = (
    res: UpdateCompanyRelationshipResponse,
  ): void => {
    setRelationshipModalState({ open: false });
    const nextLabel = RELATIONSHIP_STATUS_META_MAP[res.relationshipStatus].label;
    setNotice(
      res.isChanged
        ? `Đã cập nhật trạng thái quan hệ hợp tác thành "${nextLabel}".`
        : `Trạng thái quan hệ hợp tác vẫn giữ nguyên là "${nextLabel}".`,
    );
  };

  const scrollToSection = (sectionId: string): void => {
    setActiveSectionId(sectionId);
    document
      .getElementById(sectionId)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const upcomingModules = [
    { key: "jobs", label: "Tin tuyển dụng", meta: data.jobs },
    { key: "recruitment", label: "Phễu ứng tuyển", meta: data.recruitment },
    {
      key: "crmEngagement",
      label: "Nhật ký tương tác CRM",
      meta: data.crmEngagement,
    },
  ].filter((m) => m.meta.status === "NOT_IMPLEMENTED");

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      {/* Thanh điều hướng trở về + thao tác làm mới */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleBackToList}
          className="inline-flex items-center gap-1.5 rounded-button px-2 py-1.5 text-small font-semibold text-ink-2 transition-colors hover:bg-surface hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Quay lại danh sách doanh nghiệp</span>
        </button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="bg-surface"
          onClick={() => void query.refetch()}
          isLoading={query.isFetching && !query.isPending}
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          <span>Làm mới dữ liệu</span>
        </Button>
      </div>

      {notice && (
        <div className="relative">
          <Alert variant="success" title="Đã cập nhật" className="pr-11">
            {notice}
          </Alert>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Đóng thông báo"
            className="absolute right-3 top-3 rounded-button p-1 text-success-ink/80 transition-colors hover:bg-success-ink/10 hover:text-success-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Hero Header 360° mang dấu ấn AGU */}
      <section
        aria-label="Tổng quan hồ sơ doanh nghiệp 360 độ"
        className="agu-signature-hero relative isolate overflow-hidden rounded-panel border border-brand-700/20 p-5 text-white shadow-md md:p-7"
      >
        <div className="flex flex-col gap-5 desktop:flex-row desktop:items-start desktop:justify-between">
          <div className="flex items-start gap-4">
            <CrmCompanyAvatar
              name={summary.name}
              logoUrl={summary.logoUrl}
              size="lg"
              className="ring-2 ring-white/25"
            />
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-pill bg-sand/20 px-2.5 py-0.5 text-caption font-semibold text-sand">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Company 360°</span>
                </span>
                {summary.industry && (
                  <span className="rounded-pill bg-white/10 px-2.5 py-0.5 text-caption font-medium text-white/90">
                    {summary.industry}
                  </span>
                )}
                {summary.companySize && (
                  <span className="text-caption text-white/75">
                    · {summary.companySize}
                  </span>
                )}
              </div>

              <h1 className="text-h1 font-bold leading-tight text-white">
                {summary.name}
              </h1>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-small text-white/85">
                <span className="inline-flex items-center gap-1.5 font-mono text-caption tabular-nums">
                  <Hash className="h-3.5 w-3.5 text-sand" aria-hidden="true" />
                  <span>MST: {summary.taxCode ?? "Chưa cập nhật"}</span>
                </span>
                {safeWebsite && (
                  <a
                    href={safeWebsite}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-caption font-medium text-sand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                  >
                    <span>{summary.website}</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <VerificationHeroBadge
                  status={verification.verificationStatus}
                  label={verification.displayVerificationLabel}
                />
                <RelationshipHeroBadge
                  status={relationship.relationshipStatus}
                  label={
                    relationship.relationshipLabel ||
                    RELATIONSHIP_STATUS_META_MAP[
                      relationship.relationshipStatus
                    ].label
                  }
                />
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-start gap-2 desktop:items-end">
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => openRelationshipModal()}
              className="h-10 bg-sand px-4 text-small text-[var(--c-signature-hero-from)] shadow-sm hover:bg-sand-100 hover:text-[var(--c-signature-hero-from)] active:bg-sand"
            >
              <PencilLine className="h-4 w-4" aria-hidden="true" />
              <span>Cập nhật quan hệ</span>
            </Button>
            <span className="inline-flex items-center gap-1.5 text-caption text-white/70 tabular-nums">
              <Clock className="h-3.5 w-3.5 text-sand" aria-hidden="true" />
              <span>Cập nhật: {formatDate(summary.updatedAt)}</span>
            </span>
          </div>
        </div>

        {/* 4 ô tóm tắt nhanh bên trong Hero */}
        <div className="mt-5 grid grid-cols-1 gap-3 border-t border-white/15 pt-4 md:grid-cols-2 desktop:grid-cols-4">
          <div className="rounded-card border border-white/15 bg-white/10 px-3.5 py-3">
            <p className="text-caption text-white/70">Điều kiện tuyển dụng</p>
            <p className="mt-0.5 text-small font-semibold text-white">
              {verification.isEligibleToRecruit
                ? "Đã mở khóa tuyển dụng"
                : "Chưa đủ điều kiện duyệt tin"}
            </p>
          </div>

          <div className="rounded-card border border-white/15 bg-white/10 px-3.5 py-3">
            <p className="text-caption text-white/70">Lần thẩm định</p>
            <p className="mt-0.5 text-small font-semibold tabular-nums text-white">
              {verification.submissionStats.totalSubmissions} lần gửi ·{" "}
              {verification.submissionStats.approvedCount} duyệt /{" "}
              {verification.submissionStats.rejectedCount} từ chối
            </p>
          </div>

          <button
            type="button"
            disabled={!contacts.primaryContact}
            onClick={() => {
              if (contacts.primaryContact) {
                setSelectedContactId(contacts.primaryContact.id);
              }
            }}
            className={cn(
              "rounded-card border border-white/15 bg-white/10 px-3.5 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
              contacts.primaryContact
                ? "cursor-pointer hover:border-sand/60 hover:bg-white/15"
                : "cursor-default",
            )}
          >
            <p className="flex items-center gap-1.5 text-caption text-white/70">
              <UserCheck className="h-3.5 w-3.5 text-sand" aria-hidden="true" />
              <span>Người liên hệ chính</span>
            </p>
            <p className="mt-0.5 truncate text-small font-semibold text-white">
              {contacts.primaryContact
                ? contacts.primaryContact.fullName
                : "Chưa có liên hệ hoạt động"}
            </p>
          </button>

          <div className="rounded-card border border-white/15 bg-white/10 px-3.5 py-3">
            <p className="text-caption text-white/70">Danh bạ nhân sự</p>
            <p className="mt-0.5 text-small font-semibold tabular-nums text-white">
              {contacts.summary.activeCount} hoạt động /{" "}
              {contacts.summary.totalContacts} tổng (
              {contacts.summary.accountLinkedCount} tài khoản)
            </p>
          </div>
        </div>
      </section>

      {/* Thanh nhảy nhanh Sticky tự động đánh dấu mục đang xem */}
      <div className="sticky top-14 z-10 -mx-1 bg-canvas/90 px-1 py-1.5 backdrop-blur-sm md:top-16">
        <nav
          aria-label="Điều hướng nhanh các phần hồ sơ 360 độ"
          className="flex flex-nowrap items-center gap-1.5 overflow-x-auto rounded-card border border-line bg-surface p-1.5 shadow-sm no-scrollbar"
        >
          {SECTION_LINKS.map(({ id, label, Icon }) => {
            const isActive = activeSectionId === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={isActive ? "true" : undefined}
                onClick={() => scrollToSection(id)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-button px-3 py-2 text-small font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                  isActive
                    ? "bg-brand-600 text-white shadow-sm"
                    : "text-ink-2 hover:bg-brand-50 hover:text-brand-700",
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4",
                    isActive ? "text-white" : "text-brand-600",
                  )}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Khối 1: Company Summary (Chỉ đọc) */}
      <CrmCompanySummarySection summary={summary} />

      {/* Khối 2: Relationship CRM (Cho phép cập nhật hoặc bấm trực tiếp vào nấc) */}
      <CrmRelationshipSection
        relationship={relationship}
        onOpenUpdate={openRelationshipModal}
      />

      {/* Khối 3: Verification & Lịch sử thẩm định */}
      <CrmCompanyVerificationSection verification={verification} />

      {/* Khối 4: Contacts Directory (Chỉ đọc, gọi GET /career-center/companies/:id/contacts) */}
      <CrmCompanyContactsSection
        companyId={companyId}
        summary={contacts.summary}
        onSelectContact={setSelectedContactId}
      />

      {/* Dải thông tin nhẹ cho các phân hệ sắp tích hợp (Sprint 3–5 theo sectionsStatus) */}
      {upcomingModules.length > 0 && (
        <section
          aria-label="Phân hệ mở rộng dự kiến tích hợp"
          className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-dashed border-line-strong/70 bg-canvas/60 px-4 py-3 text-caption text-ink-3"
        >
          <span className="font-semibold text-ink-2">
            Phân hệ mở rộng Company 360° (chưa mở khóa):
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {upcomingModules.map((mod) => (
              <span
                key={mod.key}
                className="rounded-pill border border-line bg-surface px-2.5 py-0.5 font-medium text-ink-3"
              >
                {mod.label} · {mod.meta.targetSprint}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Drawer xem chi tiết Contact (Chỉ đọc) */}
      <CrmContactDetailDrawer
        companyId={companyId}
        contactId={selectedContactId}
        onClose={() => setSelectedContactId(null)}
      />

      {/* Modal cập nhật trạng thái quan hệ đối tác CRM */}
      {relationshipModalState.open && (
        <UpdateRelationshipModal
          open={relationshipModalState.open}
          companyId={companyId}
          companyName={summary.name}
          currentStatus={relationship.relationshipStatus}
          initialStatus={relationshipModalState.presetStatus}
          availableStatuses={relationship.availableStatuses}
          onClose={() => setRelationshipModalState({ open: false })}
          onUpdated={handleRelationshipUpdated}
        />
      )}
    </div>
  );
}
