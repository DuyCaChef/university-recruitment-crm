import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { companyApi } from "../api/companyApi";
import type {
  MyCompanyProfile,
  QueryCompanyVerificationsParams,
  UpdateMyCompanyPayload,
  VerifyCompanyPayload,
} from "../types";

export const COMPANY_QUERY_KEYS = {
  all: ["companies"] as const,
  me: () => [...COMPANY_QUERY_KEYS.all, "me"] as const,
  verificationQueue: (params: QueryCompanyVerificationsParams) =>
    [...COMPANY_QUERY_KEYS.all, "verification-queue", params] as const,
  verificationQueueRoot: () =>
    [...COMPANY_QUERY_KEYS.all, "verification-queue"] as const,
  verificationDetail: (companyId: string) =>
    [...COMPANY_QUERY_KEYS.all, "verification-detail", companyId] as const,
};

export interface UseMyCompanyOptions {
  enabled?: boolean;
}

export function useMyCompany(options?: UseMyCompanyOptions) {
  return useQuery<MyCompanyProfile>({
    queryKey: COMPANY_QUERY_KEYS.me(),
    queryFn: companyApi.getMyCompany,
    enabled: options?.enabled ?? true,
    staleTime: 60 * 1000,
    retry: false,
  });
}

export function useUpdateMyCompany() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateMyCompanyPayload) =>
      companyApi.updateMyCompany(payload),
    onSuccess: (updatedCompany) => {
      queryClient.setQueryData(COMPANY_QUERY_KEYS.me(), updatedCompany);
    },
  });
}

export function useUploadCompanyLogo() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (file: File) => companyApi.uploadCompanyLogo(file),
    onSuccess: async (result) => {
      queryClient.setQueryData<MyCompanyProfile | undefined>(
        COMPANY_QUERY_KEYS.me(),
        (prev) =>
          prev
            ? {
                ...prev,
                logoFileId: result.logoFileId,
                logoUrl: result.logoUrl,
              }
            : prev,
      );
      await queryClient.invalidateQueries({
        queryKey: COMPANY_QUERY_KEYS.me(),
      });
    },
  });
}

export function useSubmitCompanyVerification() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => companyApi.submitCompanyVerification(),
    onSuccess: async (result) => {
      queryClient.setQueryData(COMPANY_QUERY_KEYS.me(), result.company);
      await queryClient.invalidateQueries({
        queryKey: COMPANY_QUERY_KEYS.me(),
      });
    },
  });
}

/* ── Career Center Hooks ──────────────────────────────────────────────────── */

export function useCompanyVerificationQueue(
  params: QueryCompanyVerificationsParams,
) {
  return useQuery({
    queryKey: COMPANY_QUERY_KEYS.verificationQueue(params),
    queryFn: () => companyApi.getVerificationQueue(params),
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
  });
}

export function useCompanyVerificationDetail(companyId: string | null) {
  return useQuery({
    queryKey: COMPANY_QUERY_KEYS.verificationDetail(companyId ?? ""),
    queryFn: () => companyApi.getVerificationDetail(companyId as string),
    enabled: Boolean(companyId),
    staleTime: 15 * 1000,
  });
}

export function useVerifyCompany() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      companyId,
      payload,
    }: {
      companyId: string;
      payload: VerifyCompanyPayload;
    }) => companyApi.verifyCompany(companyId, payload),
    onSuccess: async (_data, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: COMPANY_QUERY_KEYS.verificationQueueRoot(),
        }),
        queryClient.invalidateQueries({
          queryKey: COMPANY_QUERY_KEYS.verificationDetail(variables.companyId),
        }),
      ]);
    },
  });
}
