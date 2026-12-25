import type { QueryEmployerJobsParams } from "../types";

export const EMPLOYER_JOB_QUERY_KEYS = {
  all: ["employer-jobs"] as const,
  lists: () => [...EMPLOYER_JOB_QUERY_KEYS.all, "list"] as const,
  list: (params: QueryEmployerJobsParams) =>
    [...EMPLOYER_JOB_QUERY_KEYS.lists(), params] as const,
  details: () => [...EMPLOYER_JOB_QUERY_KEYS.all, "detail"] as const,
  detail: (jobId: string) =>
    [...EMPLOYER_JOB_QUERY_KEYS.details(), jobId] as const,
};
