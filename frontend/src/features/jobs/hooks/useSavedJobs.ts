import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { jobDiscoveryApi } from "../api/jobsApi";
import { PUBLIC_JOB_QUERY_KEYS } from "../api/queryKeys";
import type { QueryBookmarksParams, SavedJobListResponse } from "../types";

export function useSavedJobs(
  params: QueryBookmarksParams,
  options?: { enabled?: boolean },
) {
  return useQuery<SavedJobListResponse>({
    queryKey: PUBLIC_JOB_QUERY_KEYS.bookmarkList(params),
    queryFn: () => jobDiscoveryApi.getMyBookmarks(params),
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
    retry: (failureCount, error) => {
      const status =
        typeof error === "object" &&
        error !== null &&
        "response" in error &&
        typeof (error as { response?: { status?: number } }).response?.status ===
          "number"
          ? (error as { response: { status: number } }).response.status
          : undefined;
      if (status && status >= 400 && status < 500) {
        return false;
      }
      return failureCount < 2;
    },
    enabled: options?.enabled ?? true,
  });
}
