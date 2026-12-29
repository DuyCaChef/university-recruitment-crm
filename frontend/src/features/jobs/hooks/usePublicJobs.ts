import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { jobDiscoveryApi } from "../api/jobsApi";
import { PUBLIC_JOB_QUERY_KEYS } from "../api/queryKeys";
import type {
  PublicCompanyListResponse,
  PublicJobDetail,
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

export function usePublicJobDetail(
  jobId: string | undefined,
  options?: { enabled?: boolean },
) {
  return useQuery<PublicJobDetail>({
    queryKey: [...PUBLIC_JOB_QUERY_KEYS.details(), jobId ?? ""],
    queryFn: () => {
      if (!jobId) {
        throw new Error("Không xác định được tin tuyển dụng cần xem.");
      }
      return jobDiscoveryApi.getPublicJobDetail(jobId);
    },
    staleTime: 60 * 1000,
    enabled: Boolean(jobId) && (options?.enabled ?? true),
  });
}

export function usePublicJobBookmark(jobId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (shouldBookmark: boolean) => {
      if (!jobId) {
        throw new Error("Không xác định được tin tuyển dụng cần lưu.");
      }
      return shouldBookmark
        ? jobDiscoveryApi.createPublicJobBookmark(jobId)
        : jobDiscoveryApi.removePublicJobBookmark(jobId);
    },
    onSuccess: (result) => {
      queryClient.setQueryData<PublicJobDetail>(
        PUBLIC_JOB_QUERY_KEYS.detail(result.jobId),
        (current) =>
          current
            ? { ...current, isBookmarked: result.isBookmarked }
            : current,
      );
    },
    onSettled: async () => {
      if (jobId) {
        await queryClient.invalidateQueries({
          queryKey: PUBLIC_JOB_QUERY_KEYS.detail(jobId),
        });
      }
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: PUBLIC_JOB_QUERY_KEYS.lists(),
        }),
        queryClient.invalidateQueries({
          queryKey: PUBLIC_JOB_QUERY_KEYS.bookmarks(),
        }),
      ]);
    },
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
