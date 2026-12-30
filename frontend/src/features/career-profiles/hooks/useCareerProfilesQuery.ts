import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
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
    retry: (failureCount, error) => {
      const status = isAxiosError(error) ? error.response?.status : undefined;
      if (status && status >= 400 && status < 500) {
        return false;
      }
      return failureCount < 2;
    },
  });
}
