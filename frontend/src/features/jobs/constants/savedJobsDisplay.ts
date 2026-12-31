import { formatDateOnlyVi, getTodayVnDateString } from "./jobDisplay";
import type { JobAvailabilityStatus } from "../types";

export const SAVED_JOBS_DEFAULT_PAGE = 1;
export const SAVED_JOBS_DEFAULT_LIMIT = 10;
export const SAVED_JOBS_MAX_PAGE = 100000;
export const SAVED_JOBS_MAX_LIMIT = 100;

export interface AvailabilityMeta {
  label: string;
  badgeClass: string;
  dotClass?: string;
}

/**
 * Chuẩn hóa nhãn & màu sắc badge trạng thái khả dụng của tin đã lưu.
 * Lưu ý: UNAVAILABLE giữ thông điệp trung lập, tuyệt đối không suy đoán trạng thái kiểm duyệt nội bộ.
 */
export const AVAILABILITY_META: Record<
  JobAvailabilityStatus,
  AvailabilityMeta
> = {
  AVAILABLE: {
    label: "Đang mở tuyển",
    badgeClass: "border-success-border bg-success-bg text-success-ink",
    dotClass: "bg-success-ink",
  },
  CLOSED: {
    label: "Đã đóng tuyển",
    badgeClass: "border-neutral-border bg-neutral-bg text-neutral-ink",
  },
  EXPIRED: {
    label: "Đã hết hạn nộp",
    badgeClass: "border-warning-border bg-warning-bg text-warning-ink",
  },
  UNAVAILABLE: {
    label: "Không còn tuyển",
    badgeClass: "border-neutral-border bg-subtle text-ink-2",
  },
};

export interface ParsedSavedJobsQuery {
  page: number;
  limit: number;
  isInvalid: boolean;
}

/**
 * Đọc và kiểm tra `page` / `limit` trên URL query params.
 * Không tự động ép số lỗi về 1 để có thể hiển thị trạng thái 400 / Tham số không hợp lệ kèm nút "Quay về trang 1".
 */
export function parseSavedJobsSearchParams(
  searchParams: URLSearchParams,
): ParsedSavedJobsQuery {
  const rawPage = searchParams.get("page");
  const rawLimit = searchParams.get("limit");

  let page = SAVED_JOBS_DEFAULT_PAGE;
  let limit = SAVED_JOBS_DEFAULT_LIMIT;
  let isInvalid = false;

  if (rawPage !== null) {
    const parsed = Number(rawPage);
    if (
      !rawPage ||
      !/^\d+$/.test(rawPage) ||
      !Number.isInteger(parsed) ||
      parsed < 1 ||
      parsed > SAVED_JOBS_MAX_PAGE
    ) {
      isInvalid = true;
    } else {
      page = parsed;
    }
  }

  if (rawLimit !== null) {
    const parsed = Number(rawLimit);
    if (
      !rawLimit ||
      !/^\d+$/.test(rawLimit) ||
      !Number.isInteger(parsed) ||
      parsed < 1 ||
      parsed > SAVED_JOBS_MAX_LIMIT
    ) {
      isInvalid = true;
    } else {
      limit = parsed;
    }
  }

  return { page, limit, isInvalid };
}

const VN_DATE_TIME_PARTS = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Ho_Chi_Minh",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const VN_DATE_ONLY_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function toVietnamDateOnly(rawDate: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
    return rawDate;
  }
  const timestamp = Date.parse(rawDate);
  if (!Number.isNaN(timestamp)) {
    return VN_DATE_ONLY_FORMATTER.format(new Date(timestamp));
  }
  return rawDate.includes("T") ? rawDate.split("T")[0] : rawDate;
}

/**
 * Định dạng mốc ISO UTC sang `HH:mm DD/MM/YYYY` theo múi giờ Việt Nam (UTC+7).
 */
export function formatSavedAtVn(isoDate: string): string {
  const timestamp = Date.parse(isoDate);
  if (Number.isNaN(timestamp)) return "Không xác định";

  const parts = VN_DATE_TIME_PARTS.formatToParts(new Date(timestamp));
  const map = new Map(parts.map((part) => [part.type, part.value]));
  const hour = map.get("hour") ?? "00";
  const minute = map.get("minute") ?? "00";
  const day = map.get("day") ?? "01";
  const month = map.get("month") ?? "01";
  const year = map.get("year") ?? "1970";

  return `${hour}:${minute} ${day}/${month}/${year}`;
}

/**
 * Định dạng thời gian lưu ngắn gọn dễ quét (giờ chính xác giữ ở tooltip `title`).
 */
export function formatSavedAtRelativeVn(isoDate: string): string {
  const timestamp = Date.parse(isoDate);
  if (Number.isNaN(timestamp)) return "Lưu không rõ thời điểm";

  const diffMs = Date.now() - timestamp;
  if (diffMs < 60 * 60 * 1000) return "Vừa lưu";

  const diffHours = Math.floor(diffMs / (60 * 60 * 1000));
  if (diffHours < 24) return `Lưu ${diffHours} giờ trước`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "Lưu hôm qua";
  if (diffDays <= 30) return `Lưu ${diffDays} ngày trước`;

  const dateOnly = toVietnamDateOnly(isoDate);
  return `Lưu ${formatDateOnlyVi(dateOnly)}`;
}

export interface SavedJobDeadlineMeta {
  label: string;
  urgency: "critical" | "soon" | "normal" | "open";
  isUrgent: boolean;
}

/**
 * Định dạng hạn nộp cho thẻ Việc làm đã lưu (đồng bộ 4 mức với getPublicDeadlineMeta):
 * - `null` -> "Tuyển liên tục" (open)
 * - Có ISO timestamp có múi giờ -> đổi sang ngày Việt Nam (UTC+7) trước khi so sánh
 * - `diffDays < 0` -> "Đã hết hạn · DD/MM/YYYY" (critical)
 * - `diffDays === 0` -> "Hết hạn hôm nay · DD/MM/YYYY" (critical)
 * - `1 <= diffDays <= 3` -> "Còn N ngày · DD/MM/YYYY" (soon)
 */
export function getSavedJobDeadlineMeta(
  deadline: string | null,
  isAvailable: boolean,
  todayVn: string = getTodayVnDateString(),
): SavedJobDeadlineMeta {
  if (!deadline) {
    return {
      label: "Tuyển liên tục",
      urgency: "open",
      isUrgent: false,
    };
  }

  const clean = toVietnamDateOnly(deadline);
  const formatted = formatDateOnlyVi(clean);

  if (!isAvailable) {
    return {
      label: `Hạn nộp: ${formatted}`,
      urgency: "normal",
      isUrgent: false,
    };
  }

  const startMs = Date.parse(`${todayVn}T00:00:00Z`);
  const endMs = Date.parse(`${clean}T00:00:00Z`);

  if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
    return {
      label: `Hạn nộp: ${formatted}`,
      urgency: "normal",
      isUrgent: false,
    };
  }

  const diffDays = Math.round((endMs - startMs) / (24 * 60 * 60 * 1000));

  if (diffDays < 0) {
    return {
      label: `Đã hết hạn · ${formatted}`,
      urgency: "critical",
      isUrgent: true,
    };
  }

  if (diffDays === 0) {
    return {
      label: `Hết hạn hôm nay · ${formatted}`,
      urgency: "critical",
      isUrgent: true,
    };
  }

  if (diffDays <= 3) {
    return {
      label: `Còn ${diffDays} ngày · ${formatted}`,
      urgency: "soon",
      isUrgent: true,
    };
  }

  return {
    label: `Hạn nộp: ${formatted}`,
    urgency: "normal",
    isUrgent: false,
  };
}

/**
 * Lấy chữ cái đầu tên công ty làm avatar fallback khi không có logo hoặc logo lỗi.
 */
export function getCompanyInitials(companyName: string): string {
  const words = companyName
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) return "DN";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] ?? ""}${words[words.length - 1][0] ?? ""}`.toUpperCase();
}

/**
 * Kiểm tra chặt mức lương (`!== null && !== undefined`), xử lý đúng trường hợp giá trị `0`.
 */
export function formatSavedJobSalary(
  salaryMin: number | null | undefined,
  salaryMax: number | null | undefined,
  formatRange: (min: number | null, max: number | null) => string,
): { label: string; isNegotiable: boolean } {
  const minVal =
    salaryMin !== null && salaryMin !== undefined ? salaryMin : null;
  const maxVal =
    salaryMax !== null && salaryMax !== undefined ? salaryMax : null;

  if (minVal === null && maxVal === null) {
    return { label: "Thỏa thuận", isNegotiable: true };
  }

  return {
    label: formatRange(minVal, maxVal),
    isNegotiable: false,
  };
}
