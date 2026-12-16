import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { crmCompanyApi } from "../api/crmCompanyApi";
import type { QueryCrmCompaniesParams } from "../types";

export const CRM_COMPANY_KEYS = {
  all: ["crm-companies"] as const,
  list: (params: QueryCrmCompaniesParams) =>
    [...CRM_COMPANY_KEYS.all, "list", params] as const,
};

export function useCrmCompanies(params: QueryCrmCompaniesParams) {
  return useQuery({
    queryKey: CRM_COMPANY_KEYS.list(params),
    queryFn: () => crmCompanyApi.list(params),
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
  });
}
