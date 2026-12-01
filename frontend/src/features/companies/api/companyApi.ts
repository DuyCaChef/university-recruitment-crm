import { axiosClient } from "@/shared/api/axiosClient";
import type {
  CompanyVerificationDetailResponse,
  MyCompanyProfile,
  QueryCompanyVerificationsParams,
  SubmitCompanyVerificationResponse,
  UpdateMyCompanyPayload,
  UploadCompanyLogoResponse,
  VerificationQueueResponse,
  VerifyCompanyPayload,
  VerifyCompanyResponse,
} from "../types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object";
}

function unwrapData<T>(raw: unknown): T {
  let current: unknown = raw;

  // AxiosResponse -> response.data
  if (
    isRecord(current) &&
    "data" in current &&
    "headers" in current &&
    "config" in current
  ) {
    current = current.data;
  }

  // Backend envelope { statusCode, message, data } -> envelope.data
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

export const companyApi = {
  /* ── Employer Endpoints ───────────────────────────────────────────────── */

  getMyCompany: async (): Promise<MyCompanyProfile> => {
    const raw: unknown = await axiosClient.get("/companies/me");
    return unwrapData<MyCompanyProfile>(raw);
  },

  updateMyCompany: async (
    payload: UpdateMyCompanyPayload,
  ): Promise<MyCompanyProfile> => {
    const raw: unknown = await axiosClient.patch("/companies/me", payload);
    return unwrapData<MyCompanyProfile>(raw);
  },

  uploadCompanyLogo: async (file: File): Promise<UploadCompanyLogoResponse> => {
    const form = new FormData();
    form.append("file", file);
    const raw: unknown = await axiosClient.post("/companies/me/logo", form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return unwrapData<UploadCompanyLogoResponse>(raw);
  },

  submitCompanyVerification:
    async (): Promise<SubmitCompanyVerificationResponse> => {
      const raw: unknown = await axiosClient.post(
        "/companies/me/verification-requests",
      );
      return unwrapData<SubmitCompanyVerificationResponse>(raw);
    },

  /* ── Career Center Endpoints ──────────────────────────────────────────── */

  getVerificationQueue: async (
    params: QueryCompanyVerificationsParams,
  ): Promise<VerificationQueueResponse> => {
    const cleanParams: Record<string, string | number> = {
      page: params.page ?? 1,
      limit: params.limit ?? 10,
      status: params.status ?? "PENDING",
      sortBy: params.sortBy ?? "createdAt",
      sortOrder: params.sortOrder ?? "asc",
    };

    const trimmedSearch = params.search?.trim();
    if (trimmedSearch) {
      cleanParams.search = trimmedSearch;
    }

    const raw: unknown = await axiosClient.get(
      "/career-center/company-verifications",
      { params: cleanParams },
    );
    return unwrapData<VerificationQueueResponse>(raw);
  },

  getVerificationDetail: async (
    companyId: string,
  ): Promise<CompanyVerificationDetailResponse> => {
    const raw: unknown = await axiosClient.get(
      `/career-center/companies/${companyId}/verification-detail`,
    );
    return unwrapData<CompanyVerificationDetailResponse>(raw);
  },

  verifyCompany: async (
    companyId: string,
    payload: VerifyCompanyPayload,
  ): Promise<VerifyCompanyResponse> => {
    const raw: unknown = await axiosClient.patch(
      `/career-center/companies/${companyId}/verify`,
      payload,
    );
    return unwrapData<VerifyCompanyResponse>(raw);
  },
};
