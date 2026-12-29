/**
 * Kiểu dữ liệu quản lý tin tuyển dụng của Doanh nghiệp (Module 06 — Job Management).
 * Đồng bộ 100% với EmployerJobController, QueryEmployerJobsDto và JobService.mapJobResponse.
 */

export type JobStatus =
  | "DRAFT"
  | "PENDING_APPROVAL"
  | "PUBLISHED"
  | "REJECTED"
  | "CLOSED";

export type EmploymentType =
  | "FULL_TIME"
  | "PART_TIME"
  | "INTERNSHIP"
  | "CONTRACT";

export type WorkMode = "ONSITE" | "REMOTE" | "HYBRID";

export type EmployerJobSortBy =
  | "createdAt"
  | "updatedAt"
  | "deadline"
  | "title";

export type SortOrder = "asc" | "desc";

export interface JobSkillItem {
  id: string;
  skillName: string;
  requiredLevel: string | null;
}

export interface JobSkillPayloadItem {
  skillName: string;
  requiredLevel?: string | null;
}

export interface EmployerJobItem {
  id: string;
  companyId: string;
  createdBy: string;
  title: string;
  description: string;
  location: string | null;
  employmentType: EmploymentType;
  workMode: WorkMode | null;
  salaryMin: number | null;
  salaryMax: number | null;
  /** Chuỗi ngày định dạng YYYY-MM-DD (múi giờ Việt Nam UTC+7) hoặc null */
  deadline: string | null;
  status: JobStatus;
  /** Cờ dẫn xuất động từ Backend: chỉ true khi status === "PUBLISHED" && deadline < todayVn */
  isExpired: boolean;
  rejectionReason: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  skills: JobSkillItem[];
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface EmployerJobListResponse {
  items: EmployerJobItem[];
  meta: PaginationMeta;
}

export interface QueryEmployerJobsParams {
  page?: number;
  limit?: number;
  status?: JobStatus;
  employmentType?: EmploymentType;
  workMode?: WorkMode;
  search?: string;
  sortBy?: EmployerJobSortBy;
  sortOrder?: SortOrder;
}

export interface CreateEmployerJobPayload {
  title: string;
  description: string;
  location?: string | null;
  employmentType: EmploymentType;
  workMode?: WorkMode | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  deadline?: string | null;
  skills?: JobSkillPayloadItem[];
}

export interface UpdateEmployerJobPayload {
  title?: string;
  description?: string;
  location?: string | null;
  employmentType?: EmploymentType;
  workMode?: WorkMode | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  deadline?: string | null;
  skills?: JobSkillPayloadItem[];
}

/* ── Career Center — Job Review (Module 06) ──────────────────── */

export type ApproveBlockReason =
  | "COMPANY_NOT_ELIGIBLE"
  | "DEADLINE_EXPIRED"
  | "INVALID_CONTENT";

export type CompanyVerificationStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "SUSPENDED";

export type CompanyRelationshipStatus =
  | "NEW"
  | "POTENTIAL"
  | "ACTIVE"
  | "PARTNER"
  | "INACTIVE";

export interface JobClosureInfo {
  action: string;
  closeMode: string | null;
  closedByRole: string | null;
  closedByEmail: string | null;
  closedAt: string;
  reason: string | null;
  wasDeadlineExpired: boolean | null;
}

export interface JobActivityHistoryItem {
  id: string;
  action: string;
  actorEmail: string | null;
  createdAt: string;
  oldStatus: string | null;
  newStatus: string | null;
  reason: string | null;
  closeMode: string | null;
  closedByRole: string | null;
  wasDeadlineExpired: boolean | null;
}

export interface CareerCenterJobCompany {
  id: string;
  name: string;
  taxCode: string | null;
  email: string | null;
  verificationStatus: CompanyVerificationStatus;
  relationshipStatus: CompanyRelationshipStatus | null;
}

export interface CareerCenterJobUser {
  id: string;
  email: string;
}

export interface CareerCenterJobItem {
  id: string;
  companyId: string;
  createdBy: string;
  title: string;
  description: string;
  location: string | null;
  employmentType: EmploymentType;
  workMode: WorkMode | null;
  salaryMin: number | null;
  salaryMax: number | null;
  deadline: string | null;
  status: JobStatus;
  isExpired: boolean;
  rejectionReason: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  skills: JobSkillItem[];
  company: CareerCenterJobCompany;
  creator: CareerCenterJobUser | null;
  reviewer: CareerCenterJobUser | null;
  canApprove: boolean;
  approveBlockReasons: ApproveBlockReason[];
  closureInfo?: JobClosureInfo | null;
  activityHistory?: JobActivityHistoryItem[];
}

export type CareerCenterJobStatusFilter = JobStatus | "ALL";

export type CareerCenterJobSortBy =
  | "updatedAt"
  | "createdAt"
  | "deadline"
  | "reviewedAt"
  | "title";

export interface QueryCareerCenterJobsParams {
  page?: number;
  limit?: number;
  status?: CareerCenterJobStatusFilter;
  companyId?: string;
  employmentType?: EmploymentType;
  workMode?: WorkMode;
  search?: string;
  sortBy?: CareerCenterJobSortBy;
  sortOrder?: SortOrder;
}

export interface CareerCenterJobListResponse {
  items: CareerCenterJobItem[];
  meta: PaginationMeta;
}

export interface RejectCareerCenterJobPayload {
  rejectionReason: string;
}

export interface CloseCareerCenterJobPayload {
  reason?: string | null;
}

/* ── Public Job Discovery (Module 07) ───────────────────────── */

export interface PublicJobCompany {
  id: string;
  name: string;
  industry: string | null;
  companySize: string | null;
  website: string | null;
  address: string | null;
  logoUrl: string | null;
}

export interface PublicJobListItem {
  id: string;
  title: string;
  location: string | null;
  employmentType: EmploymentType;
  workMode: WorkMode | null;
  salaryMin: number | null;
  salaryMax: number | null;
  deadline: string | null;
  createdAt: string;
  updatedAt: string;
  skills: JobSkillItem[];
  company: PublicJobCompany;
  isBookmarked: boolean;
}

export interface PublicJobDetail extends Omit<PublicJobListItem, "company"> {
  description: string;
  company: PublicJobCompany & {
    description: string | null;
  };
}

export interface PublicJobBookmarkResult {
  jobId: string;
  isBookmarked: boolean;
}

export interface PublicJobListResponse {
  items: PublicJobListItem[];
  meta: PaginationMeta;
}

export interface QueryPublicJobsParams {
  page?: number;
  limit?: number;
  keyword?: string;
  industry?: string;
  location?: string;
  employmentType?: EmploymentType;
  workMode?: WorkMode;
  skills?: string[];
  companyId?: string;
  deadlineFrom?: string;
  deadlineTo?: string;
  salaryMin?: number;
  salaryMax?: number;
}

export interface PublicCompanyItem extends PublicJobCompany {
  activeJobCount: number;
}

export interface PublicCompanyListResponse {
  items: PublicCompanyItem[];
  meta: PaginationMeta;
}

export interface QueryPublicCompaniesParams {
  page?: number;
  limit?: number;
  keyword?: string;
  industry?: string;
  hasActiveJobs?: boolean;
}

/* ── Saved Jobs / Bookmarks (Module 07 — P1) ────────────────── */

export type JobAvailabilityStatus =
  | "AVAILABLE"
  | "CLOSED"
  | "EXPIRED"
  | "UNAVAILABLE";

export interface SavedJobItem {
  id: string;
  jobId: string;
  /** ISO UTC timestamp */
  savedAt: string;
  isAvailable: boolean;
  availabilityStatus: JobAvailabilityStatus;
  job: {
    id: string;
    title: string;
    location: string | null;
    employmentType: EmploymentType;
    workMode: WorkMode | null;
    salaryMin: number | null;
    salaryMax: number | null;
    /** Chuỗi ngày YYYY-MM-DD hoặc null */
    deadline: string | null;
    createdAt: string;
    updatedAt: string;
    isBookmarked: boolean;
    skills: JobSkillItem[];
    company: PublicJobCompany;
  };
}

export interface SavedJobListResponse {
  items: SavedJobItem[];
  meta: PaginationMeta;
}

export interface QueryBookmarksParams {
  page?: number;
  limit?: number;
}
