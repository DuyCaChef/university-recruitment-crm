import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { employerJobsApi } from "../api/jobsApi";
import { EMPLOYER_JOB_QUERY_KEYS } from "../api/queryKeys";
import type {
  CreateEmployerJobPayload,
  EmployerJobItem,
  EmployerJobListResponse,
  QueryEmployerJobsParams,
  UpdateEmployerJobPayload,
} from "../types";

export function useMyJobs(params: QueryEmployerJobsParams) {
  return useQuery<EmployerJobListResponse>({
    queryKey: EMPLOYER_JOB_QUERY_KEYS.list(params),
    queryFn: () => employerJobsApi.getMyJobs(params),
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
  });
}

export function useMyJobDetail(jobId: string | undefined) {
  return useQuery<EmployerJobItem>({
    queryKey: EMPLOYER_JOB_QUERY_KEYS.detail(jobId ?? ""),
    queryFn: () => employerJobsApi.getMyJobDetail(jobId as string),
    enabled: Boolean(jobId),
    staleTime: 30 * 1000,
  });
}

export function useCreateEmployerJob() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateEmployerJobPayload) =>
      employerJobsApi.createJob(payload),
    onSuccess: async (created) => {
      queryClient.setQueryData(
        EMPLOYER_JOB_QUERY_KEYS.detail(created.id),
        created,
      );
      await queryClient.invalidateQueries({
        queryKey: EMPLOYER_JOB_QUERY_KEYS.lists(),
      });
    },
  });
}

export function useUpdateEmployerJob() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      jobId,
      payload,
    }: {
      jobId: string;
      payload: UpdateEmployerJobPayload;
    }) => employerJobsApi.updateJob(jobId, payload),
    onSuccess: async (updated) => {
      queryClient.setQueryData(
        EMPLOYER_JOB_QUERY_KEYS.detail(updated.id),
        updated,
      );
      await queryClient.invalidateQueries({
        queryKey: EMPLOYER_JOB_QUERY_KEYS.lists(),
      });
    },
  });
}

export function useSubmitEmployerJob() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (jobId: string) => employerJobsApi.submitJob(jobId),
    onSuccess: async (updated) => {
      queryClient.setQueryData(
        EMPLOYER_JOB_QUERY_KEYS.detail(updated.id),
        updated,
      );
      await queryClient.invalidateQueries({
        queryKey: EMPLOYER_JOB_QUERY_KEYS.lists(),
      });
    },
  });
}

export function useCloseEmployerJob() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (jobId: string) => employerJobsApi.closeJob(jobId),
    onSuccess: async (updated) => {
      queryClient.setQueryData(
        EMPLOYER_JOB_QUERY_KEYS.detail(updated.id),
        updated,
      );
      await queryClient.invalidateQueries({
        queryKey: EMPLOYER_JOB_QUERY_KEYS.lists(),
      });
    },
  });
}
