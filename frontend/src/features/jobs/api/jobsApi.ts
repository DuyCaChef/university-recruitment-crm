import { axiosClient } from "@/shared/api/axiosClient";
import type {
  CreateEmployerJobPayload,
  EmployerJobItem,
  EmployerJobListResponse,
  QueryEmployerJobsParams,
  UpdateEmployerJobPayload,
} from "../types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object";
}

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

export const employerJobsApi = {
  /**
   * GET /api/v1/employer/jobs
   * Danh sách tin tuyển dụng thuộc doanh nghiệp hiện tại (phân trang, lọc, tìm kiếm, sắp xếp).
   */
  getMyJobs: async (
    params: QueryEmployerJobsParams,
  ): Promise<EmployerJobListResponse> => {
    const cleanParams: Record<string, string | number> = {
      page: params.page ?? 1,
      limit: params.limit ?? 10,
      sortBy: params.sortBy ?? "createdAt",
      sortOrder: params.sortOrder ?? "desc",
    };

    if (params.status) {
      cleanParams.status = params.status;
    }
    if (params.employmentType) {
      cleanParams.employmentType = params.employmentType;
    }
    if (params.workMode) {
      cleanParams.workMode = params.workMode;
    }

    const trimmedSearch = params.search?.trim();
    if (trimmedSearch) {
      cleanParams.search = trimmedSearch.slice(0, 100);
    }

    const raw: unknown = await axiosClient.get("/employer/jobs", {
      params: cleanParams,
    });
    return unwrapData<EmployerJobListResponse>(raw);
  },

  /**
   * GET /api/v1/employer/jobs/:id
   * Xem chi tiết tin tuyển dụng thuộc doanh nghiệp hiện tại.
   */
  getMyJobDetail: async (jobId: string): Promise<EmployerJobItem> => {
    const raw: unknown = await axiosClient.get(`/employer/jobs/${jobId}`);
    return unwrapData<EmployerJobItem>(raw);
  },

  /**
   * POST /api/v1/employer/jobs
   * Tạo mới tin tuyển dụng nháp (DRAFT). Yêu cầu doanh nghiệp đã APPROVED.
   */
  createJob: async (
    payload: CreateEmployerJobPayload,
  ): Promise<EmployerJobItem> => {
    const raw: unknown = await axiosClient.post("/employer/jobs", payload);
    return unwrapData<EmployerJobItem>(raw);
  },

  /**
   * PATCH /api/v1/employer/jobs/:id
   * Cập nhật tin tuyển dụng theo ma trận trạng thái vòng đời.
   */
  updateJob: async (
    jobId: string,
    payload: UpdateEmployerJobPayload,
  ): Promise<EmployerJobItem> => {
    const raw: unknown = await axiosClient.patch(
      `/employer/jobs/${jobId}`,
      payload,
    );
    return unwrapData<EmployerJobItem>(raw);
  },

  /**
   * POST /api/v1/employer/jobs/:id/submit
   * Gửi duyệt hoặc gửi duyệt lại tin tuyển dụng (EmptyBodyPipe — không gửi kèm body).
   */
  submitJob: async (jobId: string): Promise<EmployerJobItem> => {
    const raw: unknown = await axiosClient.post(
      `/employer/jobs/${jobId}/submit`,
    );
    return unwrapData<EmployerJobItem>(raw);
  },

  /**
   * POST /api/v1/employer/jobs/:id/close
   * Chủ động đóng tin tuyển dụng đang PUBLISHED -> CLOSED (EmptyBodyPipe — không gửi kèm body).
   */
  closeJob: async (jobId: string): Promise<EmployerJobItem> => {
    const raw: unknown = await axiosClient.post(
      `/employer/jobs/${jobId}/close`,
    );
    return unwrapData<EmployerJobItem>(raw);
  },
};
