import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  careerProfilesApi,
  normalizeCareerProfileSearchParams,
} from "../api/careerProfilesApi";
import type { CareerProfileSearchParams } from "../types";

// hook lấy danh sách hồ sơ nghề nghiệp của sinh viên dựa trên các tham số tìm kiếm
export function useCareerProfilesQuery(
  params: CareerProfileSearchParams,
  audience: "employer" | "career-center",
) {
  const normalizedParams = normalizeCareerProfileSearchParams(params);

  return useQuery({
    queryKey: ["career-profiles", audience, normalizedParams] as const,
    queryFn: () =>
      careerProfilesApi.searchPublicCareerProfiles(normalizedParams, audience),
    placeholderData: keepPreviousData,
  });
}
