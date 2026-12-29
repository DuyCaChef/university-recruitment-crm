import { axiosClient } from "@/shared/api/axiosClient";
import type {
  CareerCenterJobItem,
  CareerCenterJobListResponse,
  CloseCareerCenterJobPayload,
  CreateEmployerJobPayload,
  EmployerJobItem,
  EmployerJobListResponse,
  PublicCompanyListResponse,
  PublicJobBookmarkResult,
  PublicJobDetail,
  PublicJobListResponse,
  QueryBookmarksParams,
  QueryCareerCenterJobsParams,
  QueryEmployerJobsParams,
  QueryPublicCompaniesParams,
  QueryPublicJobsParams,
  RejectCareerCenterJobPayload,
  SavedJobListResponse,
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

export const careerCenterJobsApi = {
  /**
   * GET /api/v1/career-center/jobs
   * Hàng đợi xét duyệt tin tuyển dụng cho Career Center.
   * Mặc định status = PENDING_APPROVAL, sortBy = updatedAt, sortOrder = desc.
   */
  getReviewQueue: async (
    params: QueryCareerCenterJobsParams,
  ): Promise<CareerCenterJobListResponse> => {
    const cleanParams: Record<string, string | number> = {
      page: params.page ?? 1,
      limit: params.limit ?? 10,
      status: params.status ?? "PENDING_APPROVAL",
      sortBy: params.sortBy ?? "updatedAt",
      sortOrder: params.sortOrder ?? "desc",
    };

    if (params.companyId) {
      cleanParams.companyId = params.companyId;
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

    const raw: unknown = await axiosClient.get("/career-center/jobs", {
      params: cleanParams,
    });
    return unwrapData<CareerCenterJobListResponse>(raw);
  },

  /**
   * GET /api/v1/career-center/jobs/:id
   * Xem chi tiết tin tuyển dụng phục vụ thẩm định (kèm thông tin công ty, người tạo, lý do cũ, cờ canApprove).
   */
  getJobDetail: async (jobId: string): Promise<CareerCenterJobItem> => {
    const raw: unknown = await axiosClient.get(`/career-center/jobs/${jobId}`);
    return unwrapData<CareerCenterJobItem>(raw);
  },

  /**
   * POST /api/v1/career-center/jobs/:id/approve
   * Phê duyệt tin tuyển dụng (PENDING_APPROVAL -> PUBLISHED).
   * BẮT BUỘC gửi empty body vì Backend áp dụng EmptyBodyPipe (gửi JSON bất kỳ sẽ trả 400).
   */
  approveJob: async (jobId: string): Promise<CareerCenterJobItem> => {
    const raw: unknown = await axiosClient.post(
      `/career-center/jobs/${jobId}/approve`,
    );
    return unwrapData<CareerCenterJobItem>(raw);
  },

  /**
   * POST /api/v1/career-center/jobs/:id/reject
   * Từ chối tin tuyển dụng kèm lý do bắt buộc (trim không rỗng, tối đa 2.000 ký tự).
   * Backend vẫn cho phép Reject tin quá hạn hoặc công ty SUSPENDED để tránh kẹt hàng đợi.
   */
  rejectJob: async (
    jobId: string,
    payload: RejectCareerCenterJobPayload,
  ): Promise<CareerCenterJobItem> => {
    const raw: unknown = await axiosClient.post(
      `/career-center/jobs/${jobId}/reject`,
      payload,
    );
    return unwrapData<CareerCenterJobItem>(raw);
  },

  /**
   * POST /api/v1/career-center/jobs/:id/close
   * Đóng tin tuyển dụng thủ công (PUBLISHED -> CLOSED) bởi Career Center.
   * Cho phép truyền reason tùy chọn (tối đa 500 ký tự) hoặc object rỗng {} khi không nhập lý do;
   * Backend vẫn cho đóng tin khi công ty SUSPENDED, tin quá hạn hoặc tài khoản HR bị khóa.
   */
  closeJob: async (
    jobId: string,
    payload?: CloseCareerCenterJobPayload,
  ): Promise<CareerCenterJobItem> => {
    const trimmedReason = payload?.reason?.trim();
    const body: CloseCareerCenterJobPayload = trimmedReason
      ? { reason: trimmedReason }
      : {};
    const raw: unknown = await axiosClient.post(
      `/career-center/jobs/${jobId}/close`,
      body,
    );
    return unwrapData<CareerCenterJobItem>(raw);
  },
};

export const jobDiscoveryApi = {
  /**
   * GET /api/v1/jobs/:id
   * Lấy chi tiết tin tuyển dụng đang được công khai.
   */
  getPublicJobDetail: async (jobId: string): Promise<PublicJobDetail> => {
    const raw: unknown = await axiosClient.get(
      `/jobs/${encodeURIComponent(jobId)}`,
    );
    return unwrapData<PublicJobDetail>(raw);
  },

  createPublicJobBookmark: async (
    jobId: string,
  ): Promise<PublicJobBookmarkResult> => {
    const raw: unknown = await axiosClient.post(
      `/jobs/${encodeURIComponent(jobId)}/bookmark`,
    );
    return unwrapData<PublicJobBookmarkResult>(raw);
  },

  removePublicJobBookmark: async (
    jobId: string,
  ): Promise<PublicJobBookmarkResult> => {
    const raw: unknown = await axiosClient.delete(
      `/jobs/${encodeURIComponent(jobId)}/bookmark`,
    );
    return unwrapData<PublicJobBookmarkResult>(raw);
  },

  /**
   * GET /api/v1/jobs
   * Tìm kiếm & lọc danh sách việc làm công khai (PUBLISHED, còn hạn UTC+7, công ty APPROVED).
   * Yêu cầu đăng nhập & quyền JOB_SEARCH (4 vai trò). Sắp xếp mặc định created_at DESC, id DESC.
   */
  searchPublicJobs: async (
    params: QueryPublicJobsParams,
  ): Promise<PublicJobListResponse> => {
    const cleanParams: Record<string, string | number> = {
      page: params.page ?? 1,
      limit: params.limit ?? 10,
    };

    const keyword = params.keyword?.trim();
    if (keyword) {
      cleanParams.keyword = keyword.slice(0, 200);
    }

    const industry = params.industry?.trim();
    if (industry) {
      cleanParams.industry = industry.slice(0, 100);
    }

    const location = params.location?.trim();
    if (location) {
      cleanParams.location = location.slice(0, 255);
    }

    if (params.employmentType) {
      cleanParams.employmentType = params.employmentType;
    }

    if (params.workMode) {
      cleanParams.workMode = params.workMode;
    }

    if (params.skills && params.skills.length > 0) {
      const normalizedSkills = Array.from(
        new Set(
          params.skills
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, 20),
        ),
      );
      if (normalizedSkills.length > 0) {
        cleanParams.skills = normalizedSkills.join(",");
      }
    }

    if (params.companyId) {
      cleanParams.companyId = params.companyId;
    }

    if (params.deadlineFrom) {
      cleanParams.deadlineFrom = params.deadlineFrom;
    }

    if (params.deadlineTo) {
      cleanParams.deadlineTo = params.deadlineTo;
    }

    if (
      params.salaryMin !== undefined &&
      Number.isFinite(params.salaryMin) &&
      params.salaryMin >= 0
    ) {
      cleanParams.salaryMin = params.salaryMin;
    }

    if (
      params.salaryMax !== undefined &&
      Number.isFinite(params.salaryMax) &&
      params.salaryMax >= 0
    ) {
      cleanParams.salaryMax = params.salaryMax;
    }

    const raw: unknown = await axiosClient.get("/jobs", {
      params: cleanParams,
    });
    return unwrapData<PublicJobListResponse>(raw);
  },

  /**
   * GET /api/v1/jobs/bookmarks
   * Lấy danh sách việc làm đã lưu của sinh viên hiện tại (chỉ STUDENT có JOB_BOOKMARK).
   * Thứ tự cố định từ Backend: created_at DESC, id DESC.
   */
  getMyBookmarks: async (
    params: QueryBookmarksParams = {},
  ): Promise<SavedJobListResponse> => {
    const cleanParams: Record<string, number> = {
      page: params.page ?? 1,
      limit: params.limit ?? 10,
    };

    const raw: unknown = await axiosClient.get("/jobs/bookmarks", {
      params: cleanParams,
    });
    return unwrapData<SavedJobListResponse>(raw);
  },

  /**
   * GET /api/v1/jobs/companies
   * Lấy danh sách doanh nghiệp đã APPROVED (dùng cho bộ lọc companyId & khám phá DN).
   */
  searchPublicCompanies: async (
    params: QueryPublicCompaniesParams,
  ): Promise<PublicCompanyListResponse> => {
    const cleanParams: Record<string, string | number | boolean> = {
      page: params.page ?? 1,
      limit: params.limit ?? 50,
    };

    const keyword = params.keyword?.trim();
    if (keyword) {
      cleanParams.keyword = keyword.slice(0, 200);
    }

    const industry = params.industry?.trim();
    if (industry) {
      cleanParams.industry = industry.slice(0, 100);
    }

    if (params.hasActiveJobs !== undefined) {
      cleanParams.hasActiveJobs = params.hasActiveJobs;
    }

    const raw: unknown = await axiosClient.get("/jobs/companies", {
      params: cleanParams,
    });
    return unwrapData<PublicCompanyListResponse>(raw);
  },
};
