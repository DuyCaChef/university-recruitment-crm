export interface PublicSkill {
  skillName: string;
  proficiency: string | null;
}

export interface PublicExperience {
  companyName: string;
  position: string;
  startDate: string;
  endDate: string | null;
  description: string | null;
}

export interface PublicProject {
  name: string;
  description: string | null;
  role: string | null;
  technologies: string | null;
  projectUrl: string | null;
  startDate: string | null;
  endDate: string | null;
}

export interface PublicCareerProfile {
  studentId: string;
  fullName: string;
  avatarUrl: string | null;
  major: string;
  faculty: string | null;
  academicYear: number | null;
  bio: string | null;
  skills: PublicSkill[];
  experiences: PublicExperience[];
  projects: PublicProject[];
}

export interface PublicCareerProfileListItem extends PublicCareerProfile {
  updatedAt: string;
}

export interface CareerProfileFilterValidationError {
  field: "skills" | "academicYear";
  message: string;
}

export interface CareerProfileSearchParams {
  page?: number;
  limit?: number;
  keyword?: string;
  major?: string;
  faculty?: string;
  academicYear?: number;
  skills?: string[];
  skill?: string;
  hasExperience?: boolean;
  experienceKeyword?: string;
  hasProject?: boolean;
  projectKeyword?: string;
  sortBy?: "updatedAt" | "fullName" | "academicYear";
  sortOrder?: "asc" | "desc";
}

export interface CareerProfileSearchMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CareerProfileFilterDraft {
  keyword: string;
  major: string;
  faculty: string;
  academicYear: string;
  skills: string;
  hasExperience: "any" | "true" | "false";
  experienceKeyword: string;
  hasProject: "any" | "true" | "false";
  projectKeyword: string;
  sortBy: NonNullable<CareerProfileSearchParams["sortBy"]>;
  sortOrder: NonNullable<CareerProfileSearchParams["sortOrder"]>;
  limit: number;
}

export type CareerProfileFilterKey =
  | "keyword"
  | "major"
  | "faculty"
  | "academicYear"
  | "skills"
  | "hasExperience"
  | "experienceKeyword"
  | "hasProject"
  | "projectKeyword";

export interface CareerProfileActiveFilter {
  key: CareerProfileFilterKey;
  label: string;
}

export interface CareerProfileListResponse {
  total: number;
  items: PublicCareerProfileListItem[];
  meta: CareerProfileSearchMeta;
}
