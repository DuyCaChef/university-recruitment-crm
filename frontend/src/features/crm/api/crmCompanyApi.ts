import { axiosClient } from "@/shared/api/axiosClient";
import type {
  CompanyContact,
  CompanyContactsResponse,
  CrmCompaniesResponse,
  CrmCompany360Response,
  CrmCompanyDetailResponse,
  QueryCompanyContactsParams,
  QueryCrmCompaniesParams,
  UpdateCompanyRelationshipPayload,
  UpdateCompanyRelationshipResponse,
} from "../types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object";
}

/** Bóc AxiosResponse và envelope { statusCode, message, data } của backend */
function unwrapData<T>(raw: unknown): T {
  let current: unknown = raw;
  if (
    isRecord(current) &&
    "data" in current &&
    "headers" in current &&
    "config" in current
  ) {
    current = current.data;
  }
  if (
    isRecord(current) &&
    "statusCode" in current &&
    "message" in current &&
    "data" in current
  ) {
    current = current.data;
  }
  return current as T;
}

export const crmCompanyApi = {
  /** GET /career-center/companies */
  list: async (
    params: QueryCrmCompaniesParams,
  ): Promise<CrmCompaniesResponse> => {
    const clean: Record<string, string | number> = {};
    if (params.page) clean.page = params.page;
    if (params.limit) clean.limit = params.limit;
    if (params.verificationStatus)
      clean.verificationStatus = params.verificationStatus;
    if (params.relationshipStatus)
      clean.relationshipStatus = params.relationshipStatus;
    if (params.sortBy) clean.sortBy = params.sortBy;
    if (params.sortOrder) clean.sortOrder = params.sortOrder;
    const search = params.search?.trim();
    if (search) clean.search = search;
    const industry = params.industry?.trim();
    if (industry) clean.industry = industry;

    const raw: unknown = await axiosClient.get("/career-center/companies", {
      params: clean,
    });
    return unwrapData<CrmCompaniesResponse>(raw);
  },

  /** GET /career-center/companies/:id/360 */
  get360: async (companyId: string): Promise<CrmCompany360Response> => {
    const raw: unknown = await axiosClient.get(
      `/career-center/companies/${companyId}/360`,
    );
    return unwrapData<CrmCompany360Response>(raw);
  },

  /** GET /career-center/companies/:id */
  detail: async (companyId: string): Promise<CrmCompanyDetailResponse> => {
    const raw: unknown = await axiosClient.get(
      `/career-center/companies/${companyId}`,
    );
    return unwrapData<CrmCompanyDetailResponse>(raw);
  },

  /** GET /career-center/companies/:id/contacts */
  listContacts: async (
    companyId: string,
    params: QueryCompanyContactsParams,
  ): Promise<CompanyContactsResponse> => {
    const clean: Record<string, string | number> = {};
    if (params.page) clean.page = params.page;
    if (params.limit) clean.limit = params.limit;
    if (params.status) clean.status = params.status;
    const search = params.search?.trim();
    if (search) clean.search = search;

    const raw: unknown = await axiosClient.get(
      `/career-center/companies/${companyId}/contacts`,
      { params: clean },
    );
    return unwrapData<CompanyContactsResponse>(raw);
  },

  /** GET /career-center/companies/:id/contacts/:contactId */
  getContactDetail: async (
    companyId: string,
    contactId: string,
  ): Promise<CompanyContact> => {
    const raw: unknown = await axiosClient.get(
      `/career-center/companies/${companyId}/contacts/${contactId}`,
    );
    return unwrapData<CompanyContact>(raw);
  },

  /** PATCH /career-center/companies/:id/relationship */
  updateRelationship: async (
    companyId: string,
    payload: UpdateCompanyRelationshipPayload,
  ): Promise<UpdateCompanyRelationshipResponse> => {
    const raw: unknown = await axiosClient.patch(
      `/career-center/companies/${companyId}/relationship`,
      payload,
    );
    return unwrapData<UpdateCompanyRelationshipResponse>(raw);
  },
};
