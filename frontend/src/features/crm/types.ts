import type { BadgeProps } from "@/components/ui/Badge";
import type {
  CompanyRelationshipStatus,
  CompanyVerificationStatus,
} from "@/features/auth/types";

export type { CompanyRelationshipStatus, CompanyVerificationStatus };

/** Khớp QueryCrmCompaniesDto (backend) */
export type CrmCompanySortField = "createdAt" | "updatedAt" | "name";
export type CrmSortOrder = "asc" | "desc";

export interface QueryCrmCompaniesParams {
  page?: number;
  limit?: number;
  search?: string;
  verificationStatus?: CompanyVerificationStatus;
  relationshipStatus?: CompanyRelationshipStatus;
  industry?: string;
  sortBy?: CrmCompanySortField;
  sortOrder?: CrmSortOrder;
}

export interface CrmPrimaryContact {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  position: string | null;
  isPrimary: boolean;
  hasAccount: boolean;
}

/** Một dòng trong GET /career-center/companies */
export interface CrmCompanyListItem {
  id: string;
  name: string;
  taxCode: string | null;
  email: string;
  phone: string | null;
  website: string | null;
  address: string | null;
  industry: string | null;
  companySize: string | null;
  verificationStatus: CompanyVerificationStatus;
  relationshipStatus: CompanyRelationshipStatus;
  logoUrl: string | null;
  primaryContact: CrmPrimaryContact | null;
  activeContactsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CrmCompaniesResponse {
  items: CrmCompanyListItem[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

/* ── Hiển thị trạng thái ─────────────────────────────────────────────────── */

type BadgeVariant = NonNullable<BadgeProps["variant"]>;

export const VERIFICATION_FILTER_OPTIONS: Array<{
  value: CompanyVerificationStatus;
  label: string;
  variant: BadgeVariant;
  dotClass: string;
}> = [
  {
    value: "PENDING",
    label: "Chờ thẩm định",
    variant: "warning",
    dotClass: "bg-warning-ink",
  },
  {
    value: "APPROVED",
    label: "Đã xác minh",
    variant: "success",
    dotClass: "bg-success-ink",
  },
  {
    value: "REJECTED",
    label: "Bị từ chối",
    variant: "danger",
    dotClass: "bg-danger-ink",
  },
  {
    value: "SUSPENDED",
    label: "Tạm ngưng",
    variant: "clay",
    dotClass: "bg-clay-600",
  },
];

export const VERIFICATION_STATUS_META = Object.fromEntries(
  VERIFICATION_FILTER_OPTIONS.map((o) => [o.value, o]),
) as Record<
  CompanyVerificationStatus,
  (typeof VERIFICATION_FILTER_OPTIONS)[number]
>;

export const RELATIONSHIP_FILTER_OPTIONS: Array<{
  value: CompanyRelationshipStatus;
  label: string;
  variant: BadgeVariant;
  dotClass: string;
}> = [
  { value: "NEW", label: "Mới", variant: "info", dotClass: "bg-info-ink" },
  {
    value: "POTENTIAL",
    label: "Tiềm năng",
    variant: "warning",
    dotClass: "bg-warning-ink",
  },
  {
    value: "ACTIVE",
    label: "Đang hợp tác",
    variant: "success",
    dotClass: "bg-success-ink",
  },
  {
    value: "PARTNER",
    label: "Đối tác chính thức",
    variant: "clay",
    dotClass: "bg-clay-600",
  },
  {
    value: "INACTIVE",
    label: "Tạm ngừng",
    variant: "neutral",
    dotClass: "bg-neutral-ink",
  },
];

export const RELATIONSHIP_STATUS_META_MAP = Object.fromEntries(
  RELATIONSHIP_FILTER_OPTIONS.map((o) => [o.value, o]),
) as Record<
  CompanyRelationshipStatus,
  (typeof RELATIONSHIP_FILTER_OPTIONS)[number]
>;

export const CRM_SORT_OPTIONS: Array<{
  value: CrmCompanySortField;
  label: string;
}> = [
  { value: "createdAt", label: "Ngày tạo" },
  { value: "updatedAt", label: "Cập nhật gần nhất" },
  { value: "name", label: "Tên doanh nghiệp" },
];
