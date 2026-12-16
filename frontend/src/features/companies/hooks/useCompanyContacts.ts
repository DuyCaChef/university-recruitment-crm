import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { companyContactApi } from "../api/companyContactApi";
import type {
  CreateCompanyContactPayload,
  QueryCompanyContactsParams,
  UpdateCompanyContactPayload,
} from "../contactTypes";
import { COMPANY_QUERY_KEYS } from "./useCompanyQueries";

export const COMPANY_CONTACT_KEYS = {
  root: () => [...COMPANY_QUERY_KEYS.all, "contacts"] as const,
  list: (params: QueryCompanyContactsParams) =>
    [...COMPANY_CONTACT_KEYS.root(), "list", params] as const,
  detail: (contactId: string) =>
    [...COMPANY_CONTACT_KEYS.root(), "detail", contactId] as const,
};

export function useCompanyContacts(params: QueryCompanyContactsParams) {
  return useQuery({
    queryKey: COMPANY_CONTACT_KEYS.list(params),
    queryFn: () => companyContactApi.list(params),
    placeholderData: keepPreviousData,
    staleTime: 15 * 1000,
  });
}

export function useCompanyContactDetail(contactId: string | null) {
  return useQuery({
    queryKey: COMPANY_CONTACT_KEYS.detail(contactId ?? ""),
    queryFn: () => companyContactApi.detail(contactId as string),
    enabled: Boolean(contactId),
    staleTime: 0,
  });
}

/** Làm mới danh sách, chi tiết và hồ sơ doanh nghiệp sau mọi thao tác ghi */
function useInvalidateContacts() {
  const queryClient = useQueryClient();
  return async (): Promise<void> => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: COMPANY_CONTACT_KEYS.root() }),
      queryClient.invalidateQueries({ queryKey: COMPANY_QUERY_KEYS.me() }),
    ]);
  };
}

export function useCreateCompanyContact() {
  const invalidate = useInvalidateContacts();
  return useMutation({
    mutationFn: (payload: CreateCompanyContactPayload) =>
      companyContactApi.create(payload),
    onSuccess: invalidate,
  });
}

export function useUpdateCompanyContact() {
  const invalidate = useInvalidateContacts();
  return useMutation({
    mutationFn: ({
      contactId,
      payload,
    }: {
      contactId: string;
      payload: UpdateCompanyContactPayload;
    }) => companyContactApi.update(contactId, payload),
    onSuccess: invalidate,
  });
}

export function useSetPrimaryCompanyContact() {
  const invalidate = useInvalidateContacts();
  return useMutation({
    mutationFn: (contactId: string) => companyContactApi.setPrimary(contactId),
    onSuccess: invalidate,
  });
}

export function useDeactivateCompanyContact() {
  const invalidate = useInvalidateContacts();
  return useMutation({
    mutationFn: (contactId: string) => companyContactApi.deactivate(contactId),
    onSuccess: invalidate,
  });
}
