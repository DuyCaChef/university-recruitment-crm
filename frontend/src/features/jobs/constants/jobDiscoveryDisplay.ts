import { formatDateOnlyVi, getTodayVnDateString } from "./jobDisplay";
import type {
  EmploymentType,
  QueryPublicJobsParams,
  WorkMode,
} from "../types";

export const PUBLIC_JOB_PAGE_SIZES = [10, 20, 50] as const;

export const MAX_PUBLIC_JOB_SKILL_FILTERS = 20;

export const INDUSTRY_FILTER_SUGGESTIONS: readonly string[] = [
  "Công nghệ thông tin",
  "Nông nghiệp",
  "Kế toán",
  "Marketing",
  "Giáo dục",
  "Kỹ thuật",
];

export const SKILL_FILTER_SUGGESTIONS: readonly string[] = [
  "Tiếng Anh",
  "Excel",
  "Giao tiếp",
  "React",
  "SQL",
  "Python",
  "Nông học",
  "Kế toán",
  "Marketing",
  "UI/UX",
];

export interface SalaryPreset {
  id: string;
  label: string;
  min?: number;
  max?: number;
}

export const SALARY_PRESETS: readonly SalaryPreset[] = [
  { id: "under-5m", label: "Dưới 5tr", min: 0, max: 5_000_000 },
  { id: "5m-10m", label: "5 – 10tr", min: 5_000_000, max: 10_000_000 },
  { id: "10m-20m", label: "10 – 20tr", min: 10_000_000, max: 20_000_000 },
  { id: "over-20m", label: "Trên 20tr", min: 20_000_000, max: undefined },
];

export interface DeadlinePreset {
  id: string;
  label: string;
  daysAhead: number;
}

export const DEADLINE_PRESETS: readonly DeadlinePreset[] = [
  { id: "urgent-3d", label: "≤ 3 ngày", daysAhead: 3 },
  { id: "next-7d", label: "7 ngày tới", daysAhead: 7 },
  { id: "next-30d", label: "30 ngày tới", daysAhead: 30 },
];

/**
 * Cộng số ngày vào chuỗi YYYY-MM-DD (UTC thuần để không lệch múi giờ).
 */
export function addDaysToDateOnly(dateOnly: string, days: number): string {
  const baseMs = Date.parse(`${dateOnly}T00:00:00Z`);
  if (Number.isNaN(baseMs)) return dateOnly;
  const target = new Date(baseMs + days * 24 * 60 * 60 * 1000);
  const y = target.getUTCFullYear();
  const m = String(target.getUTCMonth() + 1).padStart(2, "0");
  const d = String(target.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const VALID_EMPLOYMENT_TYPES = new Set<EmploymentType>([
  "FULL_TIME",
  "PART_TIME",
  "INTERNSHIP",
  "CONTRACT",
]);

const VALID_WORK_MODES = new Set<WorkMode>(["ONSITE", "REMOTE", "HYBRID"]);

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function parsePositiveInt(
  raw: string | null,
  fallback: number,
  max: number,
): number {
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, max);
}

function parseNonNegativeNumber(raw: string | null): number | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) return undefined;
  return parsed;
}

/**
 * Đọc và chuẩn hóa URL search params sang `QueryPublicJobsParams`.
 */
export function parsePublicJobSearchParams(
  searchParams: URLSearchParams,
): QueryPublicJobsParams {
  const page = parsePositiveInt(searchParams.get("page"), 1, 100000);
  const rawLimit = parsePositiveInt(searchParams.get("limit"), 10, 100);
  const limit = PUBLIC_JOB_PAGE_SIZES.includes(
    rawLimit as (typeof PUBLIC_JOB_PAGE_SIZES)[number],
  )
    ? rawLimit
    : 10;

  const keyword = searchParams.get("keyword")?.trim() || undefined;
  const industry = searchParams.get("industry")?.trim() || undefined;
  const location = searchParams.get("location")?.trim() || undefined;

  const rawEmpType = searchParams.get("employmentType")?.toUpperCase();
  const employmentType =
    rawEmpType && VALID_EMPLOYMENT_TYPES.has(rawEmpType as EmploymentType)
      ? (rawEmpType as EmploymentType)
      : undefined;

  const rawWorkMode = searchParams.get("workMode")?.toUpperCase();
  const workMode =
    rawWorkMode && VALID_WORK_MODES.has(rawWorkMode as WorkMode)
      ? (rawWorkMode as WorkMode)
      : undefined;

  const rawCompanyId = searchParams.get("companyId")?.trim();
  const companyId =
    rawCompanyId && UUID_V4_REGEX.test(rawCompanyId) ? rawCompanyId : undefined;

  const rawSkills = searchParams.get("skills");
  const skills = rawSkills
    ? Array.from(
      new Set(
        rawSkills
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, MAX_PUBLIC_JOB_SKILL_FILTERS),
      ),
    )
    : undefined;

  const rawDeadlineFrom = searchParams.get("deadlineFrom")?.trim();
  const rawDeadlineTo = searchParams.get("deadlineTo")?.trim();
  let deadlineFrom =
    rawDeadlineFrom && DATE_ONLY_REGEX.test(rawDeadlineFrom)
      ? rawDeadlineFrom
      : undefined;
  let deadlineTo =
    rawDeadlineTo && DATE_ONLY_REGEX.test(rawDeadlineTo)
      ? rawDeadlineTo
      : undefined;
  if (deadlineFrom && deadlineTo && deadlineFrom > deadlineTo) {
    deadlineFrom = undefined;
    deadlineTo = undefined;
  }

  let salaryMin = parseNonNegativeNumber(searchParams.get("salaryMin"));
  let salaryMax = parseNonNegativeNumber(searchParams.get("salaryMax"));
  if (salaryMin !== undefined && salaryMax !== undefined && salaryMin > salaryMax) {
    salaryMin = undefined;
    salaryMax = undefined;
  }

  return {
    page,
    limit,
    keyword,
    industry,
    location,
    employmentType,
    workMode,
    companyId,
    skills: skills && skills.length > 0 ? skills : undefined,
    deadlineFrom,
    deadlineTo,
    salaryMin,
    salaryMax,
  };
}

/**
 * Chuyển `QueryPublicJobsParams` sang `URLSearchParams` sạch (bỏ giá trị mặc định/rỗng).
 */
export function serializePublicJobSearchParams(
  params: QueryPublicJobsParams,
): URLSearchParams {
  const next = new URLSearchParams();

  if (params.page && params.page > 1) {
    next.set("page", String(params.page));
  }
  if (params.limit && params.limit !== 10) {
    next.set("limit", String(params.limit));
  }
  if (params.keyword?.trim()) {
    next.set("keyword", params.keyword.trim());
  }
  if (params.industry?.trim()) {
    next.set("industry", params.industry.trim());
  }
  if (params.location?.trim()) {
    next.set("location", params.location.trim());
  }
  if (params.employmentType) {
    next.set("employmentType", params.employmentType);
  }
  if (params.workMode) {
    next.set("workMode", params.workMode);
  }
  if (params.companyId) {
    next.set("companyId", params.companyId);
  }
  if (params.skills && params.skills.length > 0) {
    next.set("skills", params.skills.join(","));
  }
  if (params.deadlineFrom) {
    next.set("deadlineFrom", params.deadlineFrom);
  }
  if (params.deadlineTo) {
    next.set("deadlineTo", params.deadlineTo);
  }
  if (params.salaryMin !== undefined) {
    next.set("salaryMin", String(params.salaryMin));
  }
  if (params.salaryMax !== undefined) {
    next.set("salaryMax", String(params.salaryMax));
  }

  return next;
}

export function countActivePublicJobFilters(
  params: QueryPublicJobsParams,
): number {
  let count = 0;
  if (params.keyword) count += 1;
  if (params.industry) count += 1;
  if (params.location) count += 1;
  if (params.employmentType) count += 1;
  if (params.workMode) count += 1;
  if (params.companyId) count += 1;
  if (params.skills && params.skills.length > 0) count += 1;
  if (params.deadlineFrom || params.deadlineTo) count += 1;
  if (params.salaryMin !== undefined || params.salaryMax !== undefined) count += 1;
  return count;
}

export interface DeadlineUrgencyMeta {
  label: string;
  urgency: "critical" | "soon" | "normal" | "open";
}

/**
 * Định dạng hạn nộp kèm mức độ khẩn cấp theo mốc ngày Việt Nam (UTC+7):
 * - critical: Hạn hôm nay hoặc đã hết hạn (đỏ nổi bật)
 * - soon: Còn 1–3 ngày (vàng cam cảnh báo)
 * - normal: Còn > 3 ngày
 * - open: Không giới hạn
 */
export function getPublicDeadlineMeta(
  deadline: string | null,
  todayVn: string = getTodayVnDateString(),
): DeadlineUrgencyMeta {
  if (!deadline) {
    return {
      label: "Không giới hạn thời hạn",
      urgency: "open",
    };
  }

  const clean = deadline.includes("T") ? deadline.split("T")[0] : deadline;
  const startMs = Date.parse(`${todayVn}T00:00:00Z`);
  const endMs = Date.parse(`${clean}T00:00:00Z`);

  if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
    return {
      label: `Hạn ${formatDateOnlyVi(clean)}`,
      urgency: "normal",
    };
  }

  const diffDays = Math.round((endMs - startMs) / (24 * 60 * 60 * 1000));
  if (diffDays < 0) {
    return {
      label: `Đã hết hạn · ${formatDateOnlyVi(clean)}`,
      urgency: "critical",
    };
  }
  if (diffDays === 0) {
    return {
      label: `Hạn hôm nay · ${formatDateOnlyVi(clean)}`,
      urgency: "critical",
    };
  }
  if (diffDays <= 3) {
    return {
      label: `Còn ${diffDays} ngày · ${formatDateOnlyVi(clean)}`,
      urgency: "soon",
    };
  }

  return {
    label: `Hạn ${formatDateOnlyVi(clean)}`,
    urgency: "normal",
  };
}

export const PUBLIC_JOB_TYPE_BADGE_CLASS: Record<EmploymentType, string> = {
  INTERNSHIP: "border-warning-border bg-sand-100 text-sand-ink",
  FULL_TIME: "border-brand-200 bg-brand-50 text-brand-700",
  PART_TIME: "border-info-border bg-mist-100 text-mist-ink",
  CONTRACT: "border-line bg-mauve-100 text-mauve-ink",
};

/**
 * Kiểu chữ trần + vạch dọc ngữ nghĩa cho dòng meta đầu thẻ (Registry Stamp).
 * Không dùng nền pastel hay viền pill bo tròn.
 */
export const PUBLIC_JOB_TYPE_BAR_STYLE: Record<
  EmploymentType,
  { bar: string; text: string }
> = {
  FULL_TIME: { bar: "bg-brand-600", text: "text-brand-700" },
  INTERNSHIP: { bar: "bg-sand", text: "text-sand-ink" },
  PART_TIME: { bar: "bg-mist-ink", text: "text-mist-ink" },
  CONTRACT: { bar: "bg-mauve-ink", text: "text-mauve-ink" },
};

function formatAmountShortVi(amount: number): string {
  if (amount >= 1_000_000) {
    const millions = amount / 1_000_000;
    return Number.isInteger(millions)
      ? String(millions)
      : millions.toFixed(1).replace(/\.0$/, "").replace(".", ",");
  }
  if (amount >= 1_000) {
    return `${Math.round(amount / 1_000)} nghìn`;
  }
  return String(amount);
}

/**
 * Định dạng lương rút gọn để sinh viên quét nhanh trên thẻ danh sách.
 * VD: 9.000.000 – 14.000.000 -> "9 – 14 triệu", 3.500.000 – 5.000.000 -> "3,5 – 5 triệu".
 */
export function formatSalaryShortVi(
  salaryMin: number | null,
  salaryMax: number | null,
): string {
  if (salaryMin === null && salaryMax === null) {
    return "Thỏa thuận";
  }
  if (salaryMin !== null && salaryMax !== null) {
    if (salaryMin === salaryMax) {
      if (salaryMin === 0) return "0 ₫";
      return salaryMin >= 1_000_000
        ? `${formatAmountShortVi(salaryMin)} triệu`
        : `${formatAmountShortVi(salaryMin)} ₫`;
    }
    if (salaryMin === 0) {
      return salaryMax >= 1_000_000
        ? `Dưới ${formatAmountShortVi(salaryMax)} triệu`
        : `Dưới ${formatAmountShortVi(salaryMax)} ₫`;
    }
    if (salaryMin >= 1_000_000 && salaryMax >= 1_000_000) {
      return `${formatAmountShortVi(salaryMin)} – ${formatAmountShortVi(salaryMax)} triệu`;
    }
    const minStr =
      salaryMin >= 1_000_000
        ? `${formatAmountShortVi(salaryMin)} triệu`
        : `${formatAmountShortVi(salaryMin)} ₫`;
    const maxStr =
      salaryMax >= 1_000_000
        ? `${formatAmountShortVi(salaryMax)} triệu`
        : `${formatAmountShortVi(salaryMax)} ₫`;
    return `${minStr} – ${maxStr}`;
  }
  if (salaryMin !== null) {
    if (salaryMin === 0) return "Từ 0 ₫";
    return salaryMin >= 1_000_000
      ? `Từ ${formatAmountShortVi(salaryMin)} triệu`
      : `Từ ${formatAmountShortVi(salaryMin)} ₫`;
  }
  const maxVal = salaryMax as number;
  if (maxVal === 0) return "Tối đa 0 ₫";
  return maxVal >= 1_000_000
    ? `Tối đa ${formatAmountShortVi(maxVal)} triệu`
    : `Tối đa ${formatAmountShortVi(maxVal)} ₫`;
}

/**
 * Xác định tin mới đăng (trong vòng 48 giờ) để hiển thị tín hiệu nổi bật.
 */
export function isRecentlyPostedJob(isoDate: string): boolean {
  const createdMs = Date.parse(isoDate);
  if (Number.isNaN(createdMs)) return false;
  return Date.now() - createdMs <= 48 * 60 * 60 * 1000;
}

/**
 * Định dạng thời điểm đăng tin tương đối dễ quét cho sinh viên.
 */
export function formatPostedRelativeVi(isoDate: string): string {
  const createdMs = Date.parse(isoDate);
  if (Number.isNaN(createdMs)) return "";

  const diffMs = Date.now() - createdMs;
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  if (diffHours < 1) return "Vừa đăng";
  if (diffHours < 24) return `${diffHours} giờ trước`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "Hôm qua";
  if (diffDays <= 30) return `${diffDays} ngày trước`;

  return `Đăng ${formatDateOnlyVi(isoDate)}`;
}
