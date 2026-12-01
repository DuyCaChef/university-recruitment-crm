import type {
  CompanyRelationshipStatus,
  CompanyVerificationStatus,
} from "@/features/auth/types";

export type { CompanyRelationshipStatus, CompanyVerificationStatus };

export type VerificationRequestStatus = "PENDING" | "APPROVED" | "REJECTED";

export type DerivedVerificationDisplayState =
  | "NOT_SUBMITTED"
  | "PENDING_REVIEW"
  | "REJECTED"
  | "APPROVED"
  | "SUSPENDED";

export interface CompanyVerificationRequestItem {
  id: string;
  status: VerificationRequestStatus;
  reason: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface MyCompanyProfile {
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
  relationshipStatus: CompanyRelationshipStatus;
  createdAt: string;
  updatedAt: string;
  displayVerificationState: DerivedVerificationDisplayState;
  displayVerificationLabel: string;
  latestRejectionReason: string | null;
  canSubmit: boolean;
  canEditProfile: boolean;
  verificationRequests: CompanyVerificationRequestItem[];
}

export interface UpdateMyCompanyPayload {
  name?: string;
  taxCode?: string | null;
  email?: string;
  phone?: string | null;
  website?: string | null;
  address?: string | null;
  industry?: string | null;
  companySize?: string | null;
  description?: string | null;
  logoFileId?: string | null;
}

export interface UploadCompanyLogoResponse {
  logoFileId: string;
  logoUrl: string | null;
  file: {
    id: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
    createdAt: string;
  };
}

export interface SubmitCompanyVerificationResponse {
  isResubmit: boolean;
  company: MyCompanyProfile;
  verificationRequest: {
    id: string;
    companyId: string;
    status: VerificationRequestStatus;
    reason: string | null;
    reviewedBy: string | null;
    reviewedAt: string | null;
    createdAt: string;
  };
}

/* ── Career Center Review Queue & Detail Types ────────────────────────────── */

export type VerificationQueueStatusFilter =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "ALL";

export type VerificationQueueSortField = "createdAt" | "reviewedAt";
export type SortDirection = "asc" | "desc";

export interface QueryCompanyVerificationsParams {
  page?: number;
  limit?: number;
  status?: VerificationQueueStatusFilter;
  search?: string;
  sortBy?: VerificationQueueSortField;
  sortOrder?: SortDirection;
}

export interface VerificationActorSummary {
  id: string;
  email: string;
}

export interface CompanyContactSummary {
  id: string;
  userId?: string | null;
  fullName: string;
  email: string;
  phone: string | null;
  position: string | null;
  isPrimary?: boolean;
}

export interface VerificationQueueItem {
  requestId: string;
  status: VerificationRequestStatus;
  reason: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  submitter: VerificationActorSummary | null;
  reviewer: VerificationActorSummary | null;
  submissionCount: number;
  company: {
    id: string;
    name: string;
    taxCode: string | null;
    email: string;
    phone: string | null;
    industry: string | null;
    companySize: string | null;
    verificationStatus: CompanyVerificationStatus;
    relationshipStatus: CompanyRelationshipStatus;
    logoUrl: string | null;
    primaryContact: CompanyContactSummary | null;
  };
}

export interface VerificationQueueMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface VerificationQueueResponse {
  items: VerificationQueueItem[];
  meta: VerificationQueueMeta;
}

export interface VerificationHistoryDetailItem {
  requestId: string;
  status: VerificationRequestStatus;
  reason: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  submitter: VerificationActorSummary | null;
  reviewer: VerificationActorSummary | null;
}

export interface CompanyVerificationDetailResponse {
  request: VerificationHistoryDetailItem | null;
  company: {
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
    verificationStatus: CompanyVerificationStatus;
    relationshipStatus: CompanyRelationshipStatus;
    createdAt: string;
    updatedAt: string;
    logoUrl: string | null;
    displayVerificationState: DerivedVerificationDisplayState;
    displayVerificationLabel: string;
  };
  primaryContact: CompanyContactSummary | null;
  contacts: CompanyContactSummary[];
  submissionStats: {
    totalSubmissions: number;
    rejectedCount: number;
  };
  verificationHistory: VerificationHistoryDetailItem[];
}

export type VerifyCompanyDecision = "APPROVED" | "REJECTED";

export interface VerifyCompanyPayload {
  status: VerifyCompanyDecision;
  rejection_reason?: string;
}

export interface VerifyCompanyResponse {
  id: string;
  name: string;
  taxCode: string | null;
  email: string;
  verificationStatus: CompanyVerificationStatus;
  relationshipStatus: CompanyRelationshipStatus;
  updatedAt: string;
  rejection_reason: string | null;
  verificationRequest: {
    id: string;
    status: VerificationRequestStatus;
    reason: string | null;
    reviewedBy: string | null;
    reviewedAt: string | null;
    createdAt: string;
  };
}
