import type {
  QueryBookmarksParams,
  QueryCareerCenterJobsParams,
  QueryEmployerJobsParams,
  QueryPublicCompaniesParams,
  QueryPublicJobsParams,
} from "../types";

export const EMPLOYER_JOB_QUERY_KEYS = {
  all: ["employer-jobs"] as const,
  lists: () => [...EMPLOYER_JOB_QUERY_KEYS.all, "list"] as const,
  list: (params: QueryEmployerJobsParams) =>
    [...EMPLOYER_JOB_QUERY_KEYS.lists(), params] as const,
  details: () => [...EMPLOYER_JOB_QUERY_KEYS.all, "detail"] as const,
  detail: (jobId: string) =>
    [...EMPLOYER_JOB_QUERY_KEYS.details(), jobId] as const,
};

export const CAREER_CENTER_JOB_QUERY_KEYS = {
  all: ["career-center-jobs"] as const,
  lists: () => [...CAREER_CENTER_JOB_QUERY_KEYS.all, "list"] as const,
  list: (params: QueryCareerCenterJobsParams) =>
    [...CAREER_CENTER_JOB_QUERY_KEYS.lists(), params] as const,
  details: () => [...CAREER_CENTER_JOB_QUERY_KEYS.all, "detail"] as const,
  detail: (jobId: string) =>
    [...CAREER_CENTER_JOB_QUERY_KEYS.details(), jobId] as const,
};

export const PUBLIC_JOB_QUERY_KEYS = {
  all: ["public-jobs"] as const,
  lists: () => [...PUBLIC_JOB_QUERY_KEYS.all, "list"] as const,
  list: (params: QueryPublicJobsParams) =>
    [...PUBLIC_JOB_QUERY_KEYS.lists(), params] as const,
  details: () => [...PUBLIC_JOB_QUERY_KEYS.all, "detail"] as const,
  detail: (jobId: string) =>
    [...PUBLIC_JOB_QUERY_KEYS.details(), jobId] as const,
  companies: () => [...PUBLIC_JOB_QUERY_KEYS.all, "companies"] as const,
  companyList: (params: QueryPublicCompaniesParams) =>
    [...PUBLIC_JOB_QUERY_KEYS.companies(), params] as const,
  bookmarks: () => [...PUBLIC_JOB_QUERY_KEYS.all, "bookmarks"] as const,
  bookmarkList: (params: QueryBookmarksParams) =>
    [...PUBLIC_JOB_QUERY_KEYS.bookmarks(), params] as const,
};
