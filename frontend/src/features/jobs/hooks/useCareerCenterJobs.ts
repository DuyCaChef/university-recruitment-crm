import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { careerCenterJobsApi } from "../api/jobsApi";
import { CAREER_CENTER_JOB_QUERY_KEYS } from "../api/queryKeys";
import type {
  CareerCenterJobItem,
  CareerCenterJobListResponse,
  CloseCareerCenterJobPayload,
  QueryCareerCenterJobsParams,
  RejectCareerCenterJobPayload,
} from "../types";

export function useCareerCenterReviewQueue(params: QueryCareerCenterJobsParams) {
  return useQuery<CareerCenterJobListResponse>({
    queryKey: CAREER_CENTER_JOB_QUERY_KEYS.list(params),
    queryFn: () => careerCenterJobsApi.getReviewQueue(params),
    placeholderData: keepPreviousData,
    staleTime: 15 * 1000,
  });
}

export function useCareerCenterJobDetail(jobId: string | undefined) {
  return useQuery<CareerCenterJobItem>({
    queryKey: CAREER_CENTER_JOB_QUERY_KEYS.detail(jobId ?? ""),
    queryFn: () => careerCenterJobsApi.getJobDetail(jobId as string),
    enabled: Boolean(jobId),
    staleTime: 15 * 1000,
  });
}

export function useApproveCareerCenterJob() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (jobId: string) => careerCenterJobsApi.approveJob(jobId),
    onSuccess: async (updated) => {
      queryClient.setQueryData(
        CAREER_CENTER_JOB_QUERY_KEYS.detail(updated.id),
        (prev: CareerCenterJobItem | undefined) =>
          prev
            ? {
                ...updated,
                closureInfo: prev.closureInfo,
                activityHistory: prev.activityHistory,
              }
            : undefined,
      );
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: CAREER_CENTER_JOB_QUERY_KEYS.detail(updated.id),
        }),
        queryClient.invalidateQueries({
          queryKey: CAREER_CENTER_JOB_QUERY_KEYS.lists(),
        }),
      ]);
    },
  });
}

export function useRejectCareerCenterJob() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      jobId,
      payload,
    }: {
      jobId: string;
      payload: RejectCareerCenterJobPayload;
    }) => careerCenterJobsApi.rejectJob(jobId, payload),
    onSuccess: async (updated) => {
      queryClient.setQueryData(
        CAREER_CENTER_JOB_QUERY_KEYS.detail(updated.id),
        (prev: CareerCenterJobItem | undefined) =>
          prev
            ? {
                ...updated,
                closureInfo: prev.closureInfo,
                activityHistory: prev.activityHistory,
              }
            : undefined,
      );
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: CAREER_CENTER_JOB_QUERY_KEYS.detail(updated.id),
        }),
        queryClient.invalidateQueries({
          queryKey: CAREER_CENTER_JOB_QUERY_KEYS.lists(),
        }),
      ]);
    },
  });
}

export function useCloseCareerCenterJob() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      jobId,
      payload,
    }: {
      jobId: string;
      payload?: CloseCareerCenterJobPayload;
    }) => careerCenterJobsApi.closeJob(jobId, payload),
    onSuccess: async (updated) => {
      queryClient.setQueryData(
        CAREER_CENTER_JOB_QUERY_KEYS.detail(updated.id),
        (prev: CareerCenterJobItem | undefined) =>
          prev
            ? {
                ...updated,
                closureInfo: prev.closureInfo,
                activityHistory: prev.activityHistory,
              }
            : undefined,
      );
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: CAREER_CENTER_JOB_QUERY_KEYS.detail(updated.id),
        }),
        queryClient.invalidateQueries({
          queryKey: CAREER_CENTER_JOB_QUERY_KEYS.lists(),
        }),
      ]);
    },
  });
}
