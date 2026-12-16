import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { crmCompanyApi } from "../api/crmCompanyApi";
import type {
  QueryCompanyContactsParams,
  QueryCrmCompaniesParams,
  UpdateCompanyRelationshipPayload,
} from "../types";

export const CRM_COMPANY_KEYS = {
  all: ["crm-companies"] as const,
  list: (params: QueryCrmCompaniesParams) =>
    [...CRM_COMPANY_KEYS.all, "list", params] as const,
  detail: (companyId: string) =>
    [...CRM_COMPANY_KEYS.all, "detail", companyId] as const,
  detail360: (companyId: string) =>
    [...CRM_COMPANY_KEYS.all, "360", companyId] as const,
  contactsRoot: (companyId: string) =>
    [...CRM_COMPANY_KEYS.all, "contacts", companyId] as const,
  contacts: (companyId: string, params: QueryCompanyContactsParams) =>
    [...CRM_COMPANY_KEYS.contactsRoot(companyId), params] as const,
  contactDetail: (companyId: string, contactId: string) =>
    [...CRM_COMPANY_KEYS.all, "contact-detail", companyId, contactId] as const,
};

export function useCrmCompanies(params: QueryCrmCompaniesParams) {
  return useQuery({
    queryKey: CRM_COMPANY_KEYS.list(params),
    queryFn: () => crmCompanyApi.list(params),
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
  });
}

export function useCrmCompany360(companyId: string | undefined) {
  return useQuery({
    queryKey: CRM_COMPANY_KEYS.detail360(companyId ?? ""),
    queryFn: () => crmCompanyApi.get360(companyId as string),
    enabled: Boolean(companyId),
    staleTime: 20 * 1000,
    retry: false,
  });
}

export function useCrmCompanyDetail(
  companyId: string | undefined,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: CRM_COMPANY_KEYS.detail(companyId ?? ""),
    queryFn: () => crmCompanyApi.detail(companyId as string),
    enabled: Boolean(companyId) && (options?.enabled ?? true),
    staleTime: 30 * 1000,
    retry: false,
  });
}

export function useCrmCompanyContacts(
  companyId: string | undefined,
  params: QueryCompanyContactsParams,
) {
  return useQuery({
    queryKey: CRM_COMPANY_KEYS.contacts(companyId ?? "", params),
    queryFn: () => crmCompanyApi.listContacts(companyId as string, params),
    enabled: Boolean(companyId),
    placeholderData: keepPreviousData,
    staleTime: 15 * 1000,
  });
}

export function useCrmCompanyContactDetail(
  companyId: string | undefined,
  contactId: string | null,
) {
  return useQuery({
    queryKey: CRM_COMPANY_KEYS.contactDetail(companyId ?? "", contactId ?? ""),
    queryFn: () =>
      crmCompanyApi.getContactDetail(companyId as string, contactId as string),
    enabled: Boolean(companyId && contactId),
    staleTime: 10 * 1000,
  });
}

export function useUpdateCompanyRelationship(companyId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateCompanyRelationshipPayload) =>
      crmCompanyApi.updateRelationship(companyId, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: CRM_COMPANY_KEYS.detail360(companyId),
        }),
        queryClient.invalidateQueries({
          queryKey: CRM_COMPANY_KEYS.detail(companyId),
        }),
        queryClient.invalidateQueries({
          queryKey: CRM_COMPANY_KEYS.all,
        }),
      ]);
    },
  });
}
