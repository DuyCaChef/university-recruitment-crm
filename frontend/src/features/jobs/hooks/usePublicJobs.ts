import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { jobDiscoveryApi } from "../api/jobsApi";
import { PUBLIC_JOB_QUERY_KEYS } from "../api/queryKeys";
import type {
  PublicCompanyListResponse,
  PublicJobListResponse,
  QueryPublicCompaniesParams,
  QueryPublicJobsParams,
} from "../types";

export function usePublicJobs(params: QueryPublicJobsParams) {
  return useQuery<PublicJobListResponse>({
    queryKey: PUBLIC_JOB_QUERY_KEYS.list(params),
    queryFn: () => jobDiscoveryApi.searchPublicJobs(params),
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
  });
}

export function usePublicCompanies(
  params: QueryPublicCompaniesParams,
  options?: { enabled?: boolean },
) {
  return useQuery<PublicCompanyListResponse>({
    queryKey: PUBLIC_JOB_QUERY_KEYS.companyList(params),
    queryFn: () => jobDiscoveryApi.searchPublicCompanies(params),
    placeholderData: keepPreviousData,
    staleTime: 60 * 1000,
    enabled: options?.enabled ?? true,
  });
}
