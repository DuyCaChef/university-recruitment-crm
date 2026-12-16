import type { BadgeProps } from "@/components/ui/Badge";
import type {
  CompanyContactSummary,
  CompanyRelationshipStatus,
  CompanyVerificationDetailResponse,
  DerivedVerificationDisplayState,
  VerificationRequestStatus,
} from "../types";

export interface DerivedStateUiConfig {
  badgeLabel: string;
  badgeVariant: NonNullable<BadgeProps["variant"]>;
  title: string;
  description: string;
  canRecruit: boolean;
}

export const DERIVED_VERIFICATION_UI: Record<
  DerivedVerificationDisplayState,
  DerivedStateUiConfig
> = {
  NOT_SUBMITTED: {
    badgeLabel: "Chưa gửi xét duyệt",
    badgeVariant: "warning",
    title: "Hồ sơ doanh nghiệp chưa gửi xét duyệt",
    description:
      "Bạn có thể cập nhật thông tin pháp nhân và tải lên logo doanh nghiệp. Khi thông tin đã đầy đủ, hãy bấm \"Gửi yêu cầu xét duyệt\" để Trung tâm Hướng nghiệp AGU thẩm định.",
    canRecruit: false,
  },
  PENDING_REVIEW: {
    badgeLabel: "Đang chờ duyệt",
    badgeVariant: "warning",
    title: "Hồ sơ doanh nghiệp đang chờ Career Center thẩm định",
    description:
      "Yêu cầu xét duyệt của doanh nghiệp đã được gửi tới Career Center AGU. Trong thời gian chờ kết quả, hồ sơ tạm khóa chỉnh sửa để bảo đảm tính nhất quán với nội dung đã nộp.",
    canRecruit: false,
  },
  REJECTED: {
    badgeLabel: "Bị từ chối — cần chỉnh sửa",
    badgeVariant: "danger",
    title: "Hồ sơ chưa đạt yêu cầu xác thực",
    description:
      "Career Center đã từ chối yêu cầu xét duyệt hiện tại. Vui lòng xem lý do từ chối bên dưới, cập nhật lại hồ sơ doanh nghiệp và bấm \"Nộp lại hồ sơ\" để được xét duyệt lại.",
    canRecruit: false,
  },
  APPROVED: {
    badgeLabel: "Đã xác minh",
    badgeVariant: "success",
    title: "Doanh nghiệp đã được xác thực",
    description:
      "Hồ sơ pháp nhân của doanh nghiệp đã được Career Center AGU phê duyệt chính thức. Toàn bộ tính năng tạo, gửi duyệt tin tuyển dụng và điều phối ứng viên đã được mở khóa.",
    canRecruit: true,
  },
  SUSPENDED: {
    badgeLabel: "Tạm ngưng",
    badgeVariant: "danger",
    title: "Tài khoản tuyển dụng đang tạm ngưng hoạt động",
    description:
      "Hoạt động tuyển dụng của doanh nghiệp hiện đang bị tạm ngưng theo quy định của Nhà trường. Dữ liệu tuyển dụng trước đây vẫn được bảo toàn; vui lòng liên hệ Career Center AGU để được hỗ trợ.",
    canRecruit: false,
  },
};

export const REQUEST_STATUS_META: Record<
  VerificationRequestStatus,
  {
    label: string;
    variant: NonNullable<BadgeProps["variant"]>;
    dotClass: string;
  }
> = {
  PENDING: {
    label: "Đang chờ duyệt",
    variant: "warning",
    dotClass: "bg-warning-border",
  },
  APPROVED: {
    label: "Đã phê duyệt",
    variant: "success",
    dotClass: "bg-green-600",
  },
  REJECTED: {
    label: "Bị từ chối",
    variant: "danger",
    dotClass: "bg-red-600",
  },
};

export const RELATIONSHIP_STATUS_LABELS: Record<
  CompanyRelationshipStatus,
  string
> = {
  NEW: "Đối tác mới",
  POTENTIAL: "Tiềm năng",
  ACTIVE_PARTNER: "Đang hợp tác",
  STRATEGIC: "Đối tác chiến lược",
  INACTIVE: "Tạm ngừng hợp tác",
};

export const RELATIONSHIP_STATUS_META: Record<
  CompanyRelationshipStatus,
  {
    label: string;
    variant: NonNullable<BadgeProps["variant"]>;
    dotClass: string;
  }
> = {
  NEW: {
    label: "Đối tác mới",
    variant: "info",
    dotClass: "bg-info-ink",
  },
  POTENTIAL: {
    label: "Tiềm năng",
    variant: "warning",
    dotClass: "bg-warning-ink",
  },
  ACTIVE_PARTNER: {
    label: "Đang hợp tác",
    variant: "success",
    dotClass: "bg-success-ink",
  },
  STRATEGIC: {
    label: "Đối tác chiến lược",
    variant: "clay",
    dotClass: "bg-clay-600",
  },
  INACTIVE: {
    label: "Tạm ngừng hợp tác",
    variant: "neutral",
    dotClass: "bg-neutral-ink",
  },
};

const FREE_EMAIL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.com.vn",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "icloud.com",
  "me.com",
  "proton.me",
  "protonmail.com",
]);

const GENERIC_COMPANY_PREFIXES = new Set([
  "cong",
  "ty",
  "tnhh",
  "cp",
  "co",
  "phan",
  "tap",
  "doan",
  "mtv",
]);

/**
 * Tạo 2 chữ cái viết tắt đại diện cho doanh nghiệp khi chưa có logo
 * (theo chuẩn DESIGN_SYSTEM.md mục 6.10).
 */
export function getCompanyInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "DN";

  const significant = words.filter((word) => {
    const normalized = word
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/gi, "d")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
    return normalized.length > 0 && !GENERIC_COMPANY_PREFIXES.has(normalized);
  });

  const source = significant.length > 0 ? significant : words;
  if (source.length >= 2) {
    return `${source[0].charAt(0)}${source[1].charAt(0)}`.toUpperCase();
  }
  return source[0].slice(0, 2).toUpperCase();
}

/**
 * Kiểm tra email thuộc nhóm nhà cung cấp miễn phí hay tên miền riêng của doanh nghiệp.
 */
export function isFreeEmailDomain(email: string | null | undefined): boolean {
  if (!email) return false;
  const domain = email.trim().toLowerCase().split("@")[1];
  return Boolean(domain && FREE_EMAIL_DOMAINS.has(domain));
}

/**
 * Chuẩn hóa URL ngoài để chỉ cho phép giao thức http/https an toàn.
 */
export function getSafeExternalUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : trimmed.includes(".") && !trimmed.includes(" ")
      ? `https://${trimmed}`
      : null;
  if (!candidate) return null;

  try {
    const parsed = new URL(candidate);
    return parsed.protocol === "http:" || parsed.protocol === "https:"
      ? parsed.toString()
      : null;
  } catch {
    return null;
  }
}

export interface CompanyCompletenessSummary {
  filledCount: number;
  totalCount: number;
  missingLabels: string[];
}

/**
 * Đánh giá độ đầy đủ của hồ sơ pháp nhân giúp cán bộ thẩm định rà soát nhanh.
 */
export function getCompanyCompleteness(
  company: CompanyVerificationDetailResponse["company"],
  primaryContact: CompanyContactSummary | null,
): CompanyCompletenessSummary {
  const checks: Array<{ label: string; present: boolean }> = [
    { label: "Mã số thuế", present: Boolean(company.taxCode?.trim()) },
    { label: "Email doanh nghiệp", present: Boolean(company.email?.trim()) },
    { label: "Số điện thoại", present: Boolean(company.phone?.trim()) },
    { label: "Website", present: Boolean(company.website?.trim()) },
    { label: "Lĩnh vực", present: Boolean(company.industry?.trim()) },
    { label: "Quy mô", present: Boolean(company.companySize?.trim()) },
    { label: "Địa chỉ trụ sở", present: Boolean(company.address?.trim()) },
    { label: "Người liên hệ", present: Boolean(primaryContact) },
  ];

  const missingLabels = checks
    .filter((item) => !item.present)
    .map((item) => item.label);

  return {
    filledCount: checks.length - missingLabels.length,
    totalCount: checks.length,
    missingLabels,
  };
}
