import type { BadgeProps } from "@/components/ui/Badge";
import type {
  CompanyRelationshipStatus,
  CompanyVerificationStatus,
} from "@/features/auth/types";
import type {
  CompanyContact,
  CompanyContactsResponse,
  ContactStatusFilter,
  QueryCompanyContactsParams,
} from "@/features/companies/contactTypes";
import type {
  DerivedVerificationDisplayState,
  VerificationActorSummary,
  VerificationRequestStatus,
} from "@/features/companies/types";

export type {
  CompanyContact,
  CompanyContactsResponse,
  CompanyRelationshipStatus,
  CompanyVerificationStatus,
  ContactStatusFilter,
  DerivedVerificationDisplayState,
  QueryCompanyContactsParams,
  VerificationActorSummary,
  VerificationRequestStatus,
};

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

/* ── Company Detail & Company 360° Types ────────────────────────────────── */

export type Company360SectionStatus = "READY" | "NOT_IMPLEMENTED";

export interface CrmCompanyDetailResponse {
  id: string;
  name: string;
  taxCode: string | null;
  email: string;
  phone: string | null;
  website: string | null;
  address: string | null;
  industry: string | null;
  companySize: string | null;
  description: string | null;
  logoFileId: string | null;
  logoUrl: string | null;
  verificationStatus: CompanyVerificationStatus;
  displayVerificationState: DerivedVerificationDisplayState;
  displayVerificationLabel: string;
  relationshipStatus: CompanyRelationshipStatus;
  primaryContact: CrmPrimaryContact | null;
  activeContactsCount: number;
  latestVerificationRequest: {
    requestId: string;
    status: VerificationRequestStatus;
    reason: string | null;
    submittedAt: string;
    reviewedAt: string | null;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface CrmCompany360VerificationItem {
  requestId: string;
  status: VerificationRequestStatus;
  reason: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  submitter: VerificationActorSummary | null;
  reviewer: VerificationActorSummary | null;
}

export interface CrmCompany360FutureSection {
  status: "NOT_IMPLEMENTED";
  ownerModule: string;
  targetSprint: string;
  navigationLink: string;
  data: null;
}

/** Phản hồi GET /career-center/companies/:id/360 */
export interface CrmCompany360Response {
  companyId: string;
  generatedAt: string;
  sectionsStatus: Record<string, Company360SectionStatus>;
  companySummary: {
    status: "READY";
    ownerModule: string;
    navigationLink: string;
    data: {
      id: string;
      name: string;
      taxCode: string | null;
      email: string;
      phone: string | null;
      website: string | null;
      address: string | null;
      industry: string | null;
      companySize: string | null;
      description: string | null;
      logoFileId: string | null;
      logoUrl: string | null;
      createdAt: string;
      updatedAt: string;
    };
  };
  verification: {
    status: "READY";
    ownerModule: string;
    navigationLink: string;
    data: {
      verificationStatus: CompanyVerificationStatus;
      displayVerificationState: DerivedVerificationDisplayState;
      displayVerificationLabel: string;
      isEligibleToRecruit: boolean;
      latestRequest: CrmCompany360VerificationItem | null;
      submissionStats: {
        totalSubmissions: number;
        approvedCount: number;
        rejectedCount: number;
        pendingCount: number;
      };
      history: CrmCompany360VerificationItem[];
    };
  };
  contacts: {
    status: "READY";
    ownerModule: string;
    navigationLink: string;
    data: {
      primaryContact: CompanyContact | null;
      summary: {
        totalContacts: number;
        activeCount: number;
        inactiveCount: number;
        accountLinkedCount: number;
      };
      items: CompanyContact[];
    };
  };
  relationship: {
    status: "READY";
    ownerModule: string;
    navigationLink: string;
    data: {
      relationshipStatus: CompanyRelationshipStatus;
      relationshipLabel: string;
      availableStatuses: CompanyRelationshipStatus[];
      updatedAt: string;
    };
  };
  jobs: CrmCompany360FutureSection;
  recruitment: CrmCompany360FutureSection;
  crmEngagement: CrmCompany360FutureSection;
}

export interface UpdateCompanyRelationshipPayload {
  relationshipStatus: CompanyRelationshipStatus;
  reason?: string;
}

export interface UpdateCompanyRelationshipResponse {
  id: string;
  name: string;
  verificationStatus: CompanyVerificationStatus;
  previousRelationshipStatus: CompanyRelationshipStatus;
  relationshipStatus: CompanyRelationshipStatus;
  isChanged: boolean;
  updatedAt: string;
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
  description: string;
  variant: BadgeVariant;
  dotClass: string;
}> = [
  {
    value: "NEW",
    label: "Mới",
    description: "Doanh nghiệp mới đăng ký hoặc mới tiếp cận",
    variant: "info",
    dotClass: "bg-info-ink",
  },
  {
    value: "POTENTIAL",
    label: "Tiềm năng",
    description: "Đang trao đổi nhu cầu tuyển dụng / thực tập",
    variant: "warning",
    dotClass: "bg-warning-ink",
  },
  {
    value: "ACTIVE",
    label: "Đang hợp tác",
    description: "Đang triển khai hoạt động tuyển dụng sinh viên AGU",
    variant: "success",
    dotClass: "bg-success-ink",
  },
  {
    value: "PARTNER",
    label: "Đối tác chính thức",
    description: "Đối tác chiến lược hoặc đã ký kết MOU với nhà trường",
    variant: "clay",
    dotClass: "bg-clay-600",
  },
  {
    value: "INACTIVE",
    label: "Tạm ngừng",
    description: "Tạm ngưng tương tác hoặc chưa có nhu cầu hợp tác",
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
