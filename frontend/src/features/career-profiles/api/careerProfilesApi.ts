import { axiosClient } from "@/shared/api/axiosClient";
import type {
  CareerProfileListResponse,
  CareerProfileSearchParams,
  PublicCareerProfile,
  PublicCareerProfileListItem,
} from "../types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object";
}

function isPublicCareerProfileListItem(
  value: unknown,
): value is PublicCareerProfileListItem {
  return (
    isRecord(value) &&
    typeof value.updatedAt === "string" &&
    !Number.isNaN(Date.parse(value.updatedAt))
  );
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

  // Backend envelope -> envelope.data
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

export function normalizeCareerProfileSearchParams(
  params?: CareerProfileSearchParams,
): CareerProfileSearchParams {
  const normalizedSkills = Array.from(
    new Map(
      (params?.skills ?? [])
        .map((skill) => skill.trim())
        .filter((skill) => skill.length > 0)
        .map((skill) => [skill.toLowerCase(), skill]),
    ).values(),
  );

  return {
    page: params?.page ?? 1,
    limit: params?.limit ?? 10,
    keyword: params?.keyword?.trim() || undefined,
    major: params?.major?.trim() || undefined,
    faculty: params?.faculty?.trim() || undefined,
    academicYear: params?.academicYear,
    skills: normalizedSkills.length > 0 ? normalizedSkills : undefined,
    skill: params?.skill?.trim() || undefined,
    hasExperience: params?.hasExperience,
    experienceKeyword: params?.experienceKeyword?.trim() || undefined,
    hasProject: params?.hasProject,
    projectKeyword: params?.projectKeyword?.trim() || undefined,
    sortBy: params?.sortBy ?? "updatedAt",
    sortOrder: params?.sortOrder ?? "desc",
  };
}

export const careerProfilesApi = {
  searchPublicCareerProfiles: async (
    params: CareerProfileSearchParams,
    audience: "employer" | "career-center",
  ): Promise<CareerProfileListResponse> => {
    const normalized = normalizeCareerProfileSearchParams(params);
    const { skills, ...queryParams } = normalized;
    const raw: unknown = await axiosClient.get(
      audience === "employer"
        ? "/employer/student-profiles"
        : "/career-profiles",
      {
        params: {
          ...queryParams,
          skills: skills?.join(","),
        },
      },
    );
    const response = unwrapData<unknown>(raw);

    if (!isRecord(response) || !Array.isArray(response.items)) {
      throw new Error("Phản hồi danh sách hồ sơ ứng viên không hợp lệ.");
    }

    const items: PublicCareerProfileListItem[] = [];
    for (const item of response.items) {
      if (!isPublicCareerProfileListItem(item)) {
        throw new Error("Ngày cập nhật trong danh sách hồ sơ không hợp lệ.");
      }
      items.push(item);
    }

    const rawMeta = isRecord(response.meta) ? response.meta : null;
    const total =
      rawMeta && typeof rawMeta.total === "number"
        ? rawMeta.total
        : typeof response.total === "number"
          ? response.total
          : null;

    if (
      total === null ||
      !rawMeta ||
      typeof rawMeta.page !== "number" ||
      typeof rawMeta.limit !== "number" ||
      typeof rawMeta.totalPages !== "number"
    ) {
      throw new Error("Thông tin phân trang hồ sơ ứng viên không hợp lệ.");
    }

    return {
      total,
      items,
      meta: {
        total,
        page: rawMeta.page,
        limit: rawMeta.limit,
        totalPages: rawMeta.totalPages,
      },
    };
  },

  getPublicCareerProfile: async (
    studentId: string,
  ): Promise<PublicCareerProfile> => {
    const raw: unknown = await axiosClient.get(
      `/career-profiles/${encodeURIComponent(studentId)}`,
    );
    return unwrapData<PublicCareerProfile>(raw);
  },
};
