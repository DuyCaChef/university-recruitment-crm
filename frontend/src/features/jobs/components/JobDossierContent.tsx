import type { ReactElement } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  Archive,
  Award,
  BadgeCheck,
  Banknote,
  Briefcase,
  Building2,
  CalendarClock,
  Clock,
  ExternalLink,
  FileText,
  Globe,
  Laptop,
  Mail,
  MapPin,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { MyCompanyProfile } from "@/features/companies/types";
import {
  getCompanyInitials,
  getSafeExternalUrl,
} from "@/features/companies/utils/verificationDisplay";
import { cn } from "@/shared/lib/cn";
import { formatDateTime } from "@/shared/lib/formatDate";
import {
  EMPLOYMENT_TYPE_LABELS,
  formatJobSalaryRange,
  WORK_MODE_LABELS,
  type JobLifecycleActions,
} from "../constants/jobDisplay";
import type { EmployerJobItem } from "../types";
import { JobDeadlineInfo, JobStatusInline } from "./JobStatusIndicator";

type DescriptionBlock =
  | { kind: "heading"; text: string }
  | { kind: "bullets"; items: string[] }
  | { kind: "paragraph"; text: string };

const HEADING_LINE_REGEX = /^(?:\d+\.\s*)?[^:]{2,70}:$/;
const BULLET_LINE_REGEX = /^(?:[-•*+]\s+)(.+)$/;

/**
 * Chuyển đổi văn bản mô tả công việc thuần (TEXT) thành các khối có cấu trúc
 * (tiêu đề mục, danh sách gạch đầu dòng, đoạn văn) để hiển thị chuẩn biên tập như một bản CV/JD.
 */
function parseDescriptionBlocks(raw: string): DescriptionBlock[] {
  const lines = raw.split(/\r?\n/);
  const blocks: DescriptionBlock[] = [];
  let pendingBullets: string[] = [];

  const flushBullets = (): void => {
    if (pendingBullets.length > 0) {
      blocks.push({ kind: "bullets", items: pendingBullets });
      pendingBullets = [];
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flushBullets();
      continue;
    }

    const bulletMatch = trimmed.match(BULLET_LINE_REGEX);
    if (bulletMatch) {
      pendingBullets.push(bulletMatch[1].trim());
      continue;
    }

    flushBullets();

    if (HEADING_LINE_REGEX.test(trimmed)) {
      blocks.push({ kind: "heading", text: trimmed });
    } else {
      blocks.push({ kind: "paragraph", text: trimmed });
    }
  }

  flushBullets();
  return blocks;
}

function FormattedJobDescription({
  description,
}: {
  description: string;
}): ReactElement {
  const blocks = parseDescriptionBlocks(description);

  if (blocks.length === 0) {
    return (
      <p className="text-body text-ink-3">Chưa có mô tả công việc chi tiết.</p>
    );
  }

  return (
    <div className="max-w-prose space-y-3.5">
      {blocks.map((block, index) => {
        if (block.kind === "heading") {
          return (
            <h3
              key={`h-${index}-${block.text.slice(0, 20)}`}
              className="border-l-4 border-l-brand-600 pl-3 pt-1 text-body font-bold text-ink"
            >
              {block.text}
            </h3>
          );
        }

        if (block.kind === "bullets") {
          return (
            <ul
              key={`ul-${index}`}
              className="space-y-2 pl-1 text-body leading-relaxed text-ink-2"
            >
              {block.items.map((item, itemIdx) => (
                <li
                  key={`li-${index}-${itemIdx}`}
                  className="flex items-start gap-2.5"
                >
                  <span
                    aria-hidden="true"
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-pill bg-brand-600"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          );
        }

        return (
          <p
            key={`p-${index}`}
            className="text-body leading-relaxed text-ink-2"
          >
            {block.text}
          </p>
        );
      })}
    </div>
  );
}

function getSkillLevelBadgeClass(level: string | null): string {
  if (!level) {
    return "border-line bg-surface text-ink-2";
  }
  const normalized = level.toLowerCase();
  if (normalized.includes("chuyên sâu")) {
    return "border-clay-600/30 bg-clay-100 text-clay-ink";
  }
  if (normalized.includes("thành thạo")) {
    return "border-success-border bg-success-bg text-success-ink";
  }
  if (normalized.includes("khá")) {
    return "border-brand-200 bg-brand-50 text-brand-700";
  }
  return "border-line bg-surface text-ink-2";
}

export interface JobDossierDocumentProps {
  job: EmployerJobItem;
  company: MyCompanyProfile | undefined;
  todayVn: string;
  actions: JobLifecycleActions;
  isCompanyApproved: boolean;
  isCompanySuspended: boolean;
  isAnyActionPending: boolean;
  onRequestCloseJob: () => void;
}

/**
 * JobDossierDocument — Trình bày tin tuyển dụng theo bố cục "Executive Job Dossier" (chuẩn CV 2 cột):
 * - Dải nhận diện AGU phía trên
 * - Corporate Letterhead (Logo + Chức danh + Công ty + Đãi ngộ)
 * - Key Facts Bar (4 thông số cốt lõi, không lặp lại)
 * - Thân 2 cột: Trái là Nội dung JD biên tập & Ma trận Kỹ năng; Phải là Hồ sơ Doanh nghiệp & Phiếu Kiểm duyệt AGU.
 */
export function JobDossierDocument({
  job,
  company,
  todayVn,
  actions,
  isCompanyApproved,
  isCompanySuspended,
  isAnyActionPending,
  onRequestCloseJob,
}: JobDossierDocumentProps): ReactElement {
  const companyName = company?.name?.trim() || "Doanh nghiệp đối tác AGU";
  const safeWebsiteUrl = getSafeExternalUrl(company?.website);
  const hasIncompleteCompanyProfile =
    company !== undefined &&
    (!company.description?.trim() ||
      !company.address?.trim() ||
      !company.website?.trim());

  const keyFacts = [
    {
      label: "Loại hình",
      value: EMPLOYMENT_TYPE_LABELS[job.employmentType],
      icon: Briefcase,
    },
    {
      label: "Hình thức làm việc",
      value: job.workMode
        ? WORK_MODE_LABELS[job.workMode]
        : "Chưa chỉ định",
      icon: Laptop,
    },
    {
      label: "Địa điểm làm việc",
      value: job.location || "Chưa xác định",
      icon: MapPin,
    },
    {
      label: "Yêu cầu năng lực",
      value:
        job.skills.length > 0
          ? `${job.skills.length} kỹ năng`
          : "Không giới hạn",
      icon: Award,
    },
  ] as const;

  return (
    <article
      aria-label="Hồ sơ tin tuyển dụng chi tiết"
      className="overflow-hidden rounded-panel border border-line bg-surface shadow-md"
    >
      {/* Dải màu thương hiệu đỉnh tờ hồ sơ */}
      <div className="agu-signature-hero h-2 w-full" aria-hidden="true" />

      {/* 1. Corporate Letterhead Header */}
      <header className="flex flex-col gap-5 border-b border-line p-5 md:p-7 desktop:flex-row desktop:items-center desktop:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          {company?.logoUrl ? (
            <img
              src={company.logoUrl}
              alt={`Logo ${companyName}`}
              className="h-16 w-16 shrink-0 rounded-card border border-line bg-surface object-cover shadow-sm md:h-[72px] md:w-[72px]"
            />
          ) : (
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-card border border-brand-200 bg-mist-100 text-h3 font-bold text-mist-ink shadow-sm md:h-[72px] md:w-[72px]">
              {getCompanyInitials(companyName)}
            </div>
          )}

          <div className="min-w-0 space-y-1.5">
            <p className="text-caption font-bold uppercase tracking-wider text-brand-700">
              Hồ sơ vị trí tuyển dụng
            </p>
            <h2 className="text-h1 text-ink">{job.title}</h2>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-small">
              <span className="font-semibold text-ink">{companyName}</span>
              {isCompanyApproved && (
                <span className="inline-flex items-center gap-1 rounded-pill border border-success-border bg-success-bg px-2 py-0.5 text-caption font-semibold text-success-ink">
                  <BadgeCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Đối tác xác thực AGU</span>
                </span>
              )}
              {company?.industry && (
                <span className="text-ink-2">• {company.industry}</span>
              )}
              {company?.companySize && (
                <span className="text-ink-3">• {company.companySize}</span>
              )}
            </div>
          </div>
        </div>

        {/* Khối Mức đãi ngộ & Hạn nộp nổi bật */}
        <div className="shrink-0 rounded-card border border-warning-border/70 bg-sand-100/55 px-4 py-3.5 desktop:min-w-[260px]">
          <div className="flex items-center gap-1.5 text-caption font-bold uppercase tracking-wider text-clay-ink">
            <Banknote className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Mức đãi ngộ dự kiến</span>
          </div>
          <p className="mt-1 text-h3 font-bold tabular-nums text-clay-ink">
            {formatJobSalaryRange(job.salaryMin, job.salaryMax)}
          </p>
          <div className="mt-2 border-t border-warning-border/40 pt-2">
            <JobDeadlineInfo
              deadline={job.deadline}
              status={job.status}
              isExpired={job.isExpired}
              todayVn={todayVn}
            />
          </div>
        </div>
      </header>

      {/* 2. Key Facts Bar (4 thông số cốt lõi, không lặp lại) */}
      <dl className="grid grid-cols-2 divide-y divide-line border-b border-line bg-canvas/60 desktop:grid-cols-4 desktop:divide-x desktop:divide-y-0">
        {keyFacts.map((fact) => {
          const Icon = fact.icon;
          return (
            <div key={fact.label} className="flex items-center gap-3 px-5 py-3.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-input border border-line bg-surface text-brand-600">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <dt className="text-caption text-ink-3">{fact.label}</dt>
                <dd className="truncate text-small font-semibold text-ink">
                  {fact.value}
                </dd>
              </div>
            </div>
          );
        })}
      </dl>

      {/* 3. Thân Dossier 2 cột kiểu CV */}
      <div className="grid grid-cols-1 desktop:grid-cols-12">
        {/* Cột chính (8/12): Mô tả biên tập + Ma trận kỹ năng */}
        <div className="min-w-0 space-y-8 p-5 md:p-7 desktop:col-span-8">
          <section aria-labelledby="dossier-jd-heading" className="space-y-4">
            <div className="flex items-center gap-2.5 border-b border-line pb-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-input bg-brand-600 text-white">
                <FileText className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h3
                  id="dossier-jd-heading"
                  className="text-body-lg font-bold uppercase tracking-wide text-ink"
                >
                  I. Mô tả &amp; Yêu cầu công việc
                </h3>
              </div>
            </div>

            <FormattedJobDescription description={job.description} />
          </section>

          <section aria-labelledby="dossier-skills-heading" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-input bg-mauve-ink text-surface">
                  <Award className="h-4 w-4" aria-hidden="true" />
                </span>
                <h3
                  id="dossier-skills-heading"
                  className="text-body-lg font-bold uppercase tracking-wide text-ink"
                >
                  II. Hồ sơ năng lực &amp; Kỹ năng
                </h3>
              </div>
              <span className="rounded-pill border border-line bg-mauve-100/60 px-2.5 py-0.5 text-caption font-semibold tabular-nums text-mauve-ink">
                {job.skills.length} tiêu chí
              </span>
            </div>

            {job.skills.length === 0 ? (
              <p className="rounded-card border border-dashed border-line-strong bg-canvas px-4 py-5 text-center text-small text-ink-2">
                Vị trí này chưa khai báo danh sách kỹ năng chuyên môn bắt buộc.
              </p>
            ) : (
              <ul className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {job.skills.map((skill) => (
                  <li
                    key={skill.id}
                    className="flex items-center justify-between gap-3 rounded-card border border-line bg-canvas/70 px-4 py-3"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 shrink-0 rounded-pill bg-mauve-ink"
                      />
                      <span className="truncate text-small font-semibold text-ink">
                        {skill.skillName}
                      </span>
                    </div>

                    <span
                      className={cn(
                        "shrink-0 whitespace-nowrap rounded-pill border px-2.5 py-0.5 text-caption font-semibold",
                        getSkillLevelBadgeClass(skill.requiredLevel),
                      )}
                    >
                      {skill.requiredLevel || "Yêu cầu"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Cột bên CV (4/12): Hồ sơ Doanh nghiệp & Phiếu Kiểm duyệt AGU */}
        <aside
          aria-label="Hồ sơ doanh nghiệp và thông tin kiểm duyệt"
          className="space-y-6 border-t border-line bg-canvas/75 p-5 md:p-6 desktop:col-span-4 desktop:border-l desktop:border-t-0"
        >
          {/* Khối A: Hồ sơ Pháp nhân Doanh nghiệp */}
          <section className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="inline-flex items-center gap-1.5 text-caption font-bold uppercase tracking-wider text-brand-700">
                <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hồ sơ doanh nghiệp</span>
              </h3>
              {hasIncompleteCompanyProfile && (
                <Link
                  to="/employer/profile"
                  className="text-caption font-semibold text-brand-text hover:underline"
                >
                  Bổ sung
                </Link>
              )}
            </div>

            {company?.description?.trim() ? (
              <p className="line-clamp-4 text-small leading-relaxed text-ink-2">
                {company.description}
              </p>
            ) : (
              <p className="text-caption italic text-ink-3">
                Doanh nghiệp chưa cập nhật phần giới thiệu chung.
              </p>
            )}

            <dl className="space-y-2.5 border-t border-line pt-3 text-small">
              <div className="flex items-start gap-2.5">
                <Users
                  className="mt-0.5 h-4 w-4 shrink-0 text-ink-3"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <dt className="text-caption text-ink-3">Quy mô nhân sự</dt>
                  <dd className="font-medium text-ink">
                    {company?.companySize || "Chưa cập nhật"}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <MapPin
                  className="mt-0.5 h-4 w-4 shrink-0 text-ink-3"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <dt className="text-caption text-ink-3">Trụ sở chính</dt>
                  <dd className="font-medium text-ink">
                    {company?.address || "Chưa cập nhật"}
                  </dd>
                </div>
              </div>

              {company?.email && (
                <div className="flex items-start gap-2.5">
                  <Mail
                    className="mt-0.5 h-4 w-4 shrink-0 text-ink-3"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <dt className="text-caption text-ink-3">Email liên hệ</dt>
                    <dd className="break-all font-medium text-ink">
                      {company.email}
                    </dd>
                  </div>
                </div>
              )}

              {safeWebsiteUrl && (
                <div className="flex items-start gap-2.5">
                  <Globe
                    className="mt-0.5 h-4 w-4 shrink-0 text-ink-3"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <dt className="text-caption text-ink-3">Website</dt>
                    <dd>
                      <a
                        href={safeWebsiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 break-all font-semibold text-brand-text hover:underline"
                      >
                        <span>
                          {safeWebsiteUrl.replace(/^https?:\/\//i, "")}
                        </span>
                        <ExternalLink
                          className="h-3 w-3 shrink-0"
                          aria-hidden="true"
                        />
                      </a>
                    </dd>
                  </div>
                </div>
              )}
            </dl>
          </section>

          {/* Khối B: Phiếu kiểm duyệt AGU */}
          <section className="space-y-3 border-t border-line pt-5">
            <h3 className="inline-flex items-center gap-1.5 text-caption font-bold uppercase tracking-wider text-ink-2">
              <ShieldCheck
                className="h-3.5 w-3.5 text-brand-600"
                aria-hidden="true"
              />
              <span>Phiếu kiểm duyệt AGU</span>
            </h3>

            <dl className="space-y-2 text-small">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-caption text-ink-3">Trạng thái</dt>
                <dd>
                  <JobStatusInline
                    status={job.status}
                    isExpired={job.isExpired}
                  />
                </dd>
              </div>

              <div className="flex items-center justify-between gap-2">
                <dt className="text-caption text-ink-3">Mã hồ sơ</dt>
                <dd className="font-mono text-mono text-ink" title={job.id}>
                  #{job.id.slice(0, 8)}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-2">
                <dt className="inline-flex items-center gap-1 text-caption text-ink-3">
                  <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Khởi tạo</span>
                </dt>
                <dd className="text-caption tabular-nums text-ink">
                  {formatDateTime(job.createdAt)}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-2">
                <dt className="inline-flex items-center gap-1 text-caption text-ink-3">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Cập nhật</span>
                </dt>
                <dd className="text-caption tabular-nums text-ink">
                  {formatDateTime(job.updatedAt)}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-2">
                <dt className="text-caption text-ink-3">Đơn vị duyệt</dt>
                <dd className="text-caption font-semibold text-ink">
                  {job.reviewedBy || "Chưa xét duyệt"}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-2">
                <dt className="text-caption text-ink-3">Ngày duyệt</dt>
                <dd className="text-caption tabular-nums text-ink">
                  {job.reviewedAt ? formatDateTime(job.reviewedAt) : "—"}
                </dd>
              </div>
            </dl>
          </section>

          {/* Khối C: Nhấn mạnh quyền tự đóng tin PUBLISHED khi tài khoản bị SUSPENDED */}
          {job.status === "PUBLISHED" &&
            isCompanySuspended &&
            actions.close.allowed && (
              <section className="space-y-3 rounded-card border border-danger-border bg-danger-bg p-4">
                <div className="flex items-start gap-2 text-danger-ink">
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <div className="space-y-1">
                    <h4 className="text-caption font-bold">
                      Dừng tuyển dụng khi tài khoản tạm ngưng
                    </h4>
                    <p className="text-caption leading-relaxed">
                      Dù doanh nghiệp đang tạm ngưng tạo/sửa/gửi tin mới, bạn
                      vẫn được phép chủ động đóng tin đang tuyển này.
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  fullWidth
                  disabled={isAnyActionPending}
                  onClick={onRequestCloseJob}
                >
                  <Archive className="h-4 w-4" aria-hidden="true" />
                  <span>Đóng tin tuyển dụng ngay</span>
                </Button>
              </section>
            )}
        </aside>
      </div>

      {/* 4. Chân trang văn bản Dossier */}
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-canvas px-5 py-3 text-caption text-ink-3 md:px-7">
        <span>
          Cổng Việc làm &amp; Kết nối Doanh nghiệp • Trường Đại học An Giang
          (VNU-HCM)
        </span>
        <span className="font-mono text-mono">JOB-{job.id.slice(0, 8)}</span>
      </footer>
    </article>
  );
}
