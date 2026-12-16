import { axiosClient } from "@/shared/api/axiosClient";
import type {
  CompanyContact,
  CompanyContactsResponse,
  CreateCompanyContactPayload,
  QueryCompanyContactsParams,
  UpdateCompanyContactPayload,
} from "../contactTypes";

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

const BASE = "/companies/me/contacts";

export const companyContactApi = {
  list: async (
    params: QueryCompanyContactsParams,
  ): Promise<CompanyContactsResponse> => {
    const cleanParams: Record<string, string | number> = {};
    if (params.page) cleanParams.page = params.page;
    if (params.limit) cleanParams.limit = params.limit;
    if (params.status) cleanParams.status = params.status;
    const search = params.search?.trim();
    if (search) cleanParams.search = search;
    const raw: unknown = await axiosClient.get(BASE, { params: cleanParams });
    return unwrapData<CompanyContactsResponse>(raw);
  },

  detail: async (contactId: string): Promise<CompanyContact> => {
    const raw: unknown = await axiosClient.get(`${BASE}/${contactId}`);
    return unwrapData<CompanyContact>(raw);
  },

  create: async (
    payload: CreateCompanyContactPayload,
  ): Promise<CompanyContact> => {
    const raw: unknown = await axiosClient.post(BASE, payload);
    return unwrapData<CompanyContact>(raw);
  },

  update: async (
    contactId: string,
    payload: UpdateCompanyContactPayload,
  ): Promise<CompanyContact> => {
    const raw: unknown = await axiosClient.patch(
      `${BASE}/${contactId}`,
      payload,
    );
    return unwrapData<CompanyContact>(raw);
  },

  setPrimary: async (contactId: string): Promise<CompanyContact> => {
    const raw: unknown = await axiosClient.patch(
      `${BASE}/${contactId}/set-primary`,
    );
    return unwrapData<CompanyContact>(raw);
  },

  deactivate: async (contactId: string): Promise<CompanyContact> => {
    const raw: unknown = await axiosClient.delete(`${BASE}/${contactId}`);
    return unwrapData<CompanyContact>(raw);
  },
};
