import { useEffect, useMemo, useState, type ReactElement } from "react";
import { isAxiosError } from "axios";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import {
  GraduationCap,
  Handshake,
  RefreshCw,
  SearchX,
  Users,
  UsersRound,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Alert, Button, buttonVariants } from "@/components/ui";
import { cn } from "@/shared/lib/cn";
import { extractApiErrorMessage } from "@/shared/lib/apiError";
import {
  getEmployerVerificationInfo,
  getStoredUser,
} from "@/features/auth/utils/authSession";
import { normalizeCareerProfileSearchParams } from "../api/careerProfilesApi";
import {
  CareerProfileCard,
  CareerProfileCardSkeleton,
} from "../components/CareerProfileCard";
import {
  CareerProfileFilterBar,
  type CareerProfileFilterBarProps,
} from "../components/CareerProfileFilterBar";
import { useCareerProfilesQuery } from "../hooks/useCareerProfilesQuery";
import type {
  CareerProfileActiveFilter,
  CareerProfileFilterValidationError,
  CareerProfileFilterKey,
  CareerProfileFilterDraft,
  CareerProfileSearchParams,
} from "../types";

const DEFAULT_LIMIT = 10;
const PROFILE_SKELETON_KEYS = [
  "first",
  "second",
  "third",
  "fourth",
  "fifth",
  "sixth",
] as const;
const SORT_FIELDS = ["updatedAt", "fullName", "academicYear"] as const;

function parsePositiveInteger(
  value: string | null,
  fallback: number,
  maximum: number,
): number {
  if (!value || !/^\d+$/.test(value)) return fallback;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 1 && parsed <= maximum
    ? parsed
    : fallback;
}

function parseCareerProfileParams(
  searchParams: URLSearchParams,
): CareerProfileSearchParams {
  const skillValues = searchParams
    .getAll("skills")
    .flatMap((value) => value.split(","))
    .map((value) => value.trim())
    .filter(Boolean);
  const skills =
    skillValues.length > 0
      ? skillValues
      : (searchParams.get("skill")?.trim() || undefined);
  const academicYearRaw = searchParams.get("academicYear");
  const academicYear =
    academicYearRaw && /^\d+$/.test(academicYearRaw)
      ? Number(academicYearRaw)
      : undefined;
  const rawSortBy = searchParams.get("sortBy");
  const rawSortOrder = searchParams.get("sortOrder");
  const rawHasExperience = searchParams.get("hasExperience");
  const rawHasProject = searchParams.get("hasProject");

  return normalizeCareerProfileSearchParams({
    page: parsePositiveInteger(searchParams.get("page"), 1, 100000),
    limit: parsePositiveInteger(searchParams.get("limit"), DEFAULT_LIMIT, 100),
    keyword: searchParams.get("keyword") ?? undefined,
    major: searchParams.get("major") ?? undefined,
    faculty: searchParams.get("faculty") ?? undefined,
    academicYear:
      academicYear && academicYear <= 9999 ? academicYear : undefined,
    skills: Array.isArray(skills) ? skills : skills ? [skills] : undefined,
    hasExperience:
      rawHasExperience === "true"
        ? true
        : rawHasExperience === "false"
          ? false
          : undefined,
    experienceKeyword: searchParams.get("experienceKeyword") ?? undefined,
    hasProject:
      rawHasProject === "true"
        ? true
        : rawHasProject === "false"
          ? false
          : undefined,
    projectKeyword: searchParams.get("projectKeyword") ?? undefined,
    sortBy: SORT_FIELDS.includes(
      rawSortBy as NonNullable<CareerProfileSearchParams["sortBy"]>,
    )
      ? (rawSortBy as NonNullable<CareerProfileSearchParams["sortBy"]>)
      : "updatedAt",
    sortOrder: rawSortOrder === "asc" ? "asc" : "desc",
  });
}

function createFilterDraft(
  params: CareerProfileSearchParams,
): CareerProfileFilterDraft {
  const booleanFilterToDraft = (
    value: boolean | undefined,
  ): CareerProfileFilterDraft["hasExperience"] =>
    value === undefined ? "any" : value ? "true" : "false";

  return {
    keyword: params.keyword ?? "",
    major: params.major ?? "",
    faculty: params.faculty ?? "",
    academicYear:
      params.academicYear === undefined ? "" : String(params.academicYear),
    skills: params.skills?.join(", ") ?? "",
    hasExperience: booleanFilterToDraft(params.hasExperience),
    experienceKeyword: params.experienceKeyword ?? "",
    hasProject: booleanFilterToDraft(params.hasProject),
    projectKeyword: params.projectKeyword ?? "",
    sortBy: params.sortBy ?? "updatedAt",
    sortOrder: params.sortOrder ?? "desc",
    limit: params.limit ?? DEFAULT_LIMIT,
  };
}

function parseSkillDraft(value: string): string[] {
  const seen = new Set<string>();
  return value
    .split(",")
    .map((skill) => skill.trim())
    .filter((skill) => {
      const normalized = skill.toLowerCase();
      if (!skill || seen.has(normalized)) return false;
      seen.add(normalized);
      return true;
    });
}

function serializeCareerProfileParams(
  params: CareerProfileSearchParams,
): URLSearchParams {
  const normalized = normalizeCareerProfileSearchParams(params);
  const next = new URLSearchParams();
  next.set("page", String(normalized.page));
  next.set("limit", String(normalized.limit));

  const textFilters = [
    ["keyword", normalized.keyword],
    ["major", normalized.major],
    ["faculty", normalized.faculty],
    ["experienceKeyword", normalized.experienceKeyword],
    ["projectKeyword", normalized.projectKeyword],
  ] as const;
  for (const [key, value] of textFilters) {
    if (value) next.set(key, value);
  }

  if (normalized.academicYear !== undefined) {
    next.set("academicYear", String(normalized.academicYear));
  }
  normalized.skills?.forEach((skill) => next.append("skills", skill));
  if (normalized.hasExperience !== undefined) {
    next.set("hasExperience", String(normalized.hasExperience));
  }
  if (normalized.hasProject !== undefined) {
    next.set("hasProject", String(normalized.hasProject));
  }
  next.set("sortBy", normalized.sortBy ?? "updatedAt");
  next.set("sortOrder", normalized.sortOrder ?? "desc");

  return next;
}

function getVisiblePages(page: number, totalPages: number): number[] {
  const start = Math.max(1, Math.min(page - 2, totalPages - 4));
  const end = Math.min(totalPages, start + 4);
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

function getActiveFilters(
  params: CareerProfileSearchParams,
): CareerProfileActiveFilter[] {
  const filters: CareerProfileActiveFilter[] = [];

  if (params.keyword) filters.push({ key: "keyword", label: `Từ khóa: ${params.keyword}` });
  if (params.major) filters.push({ key: "major", label: `Ngành: ${params.major}` });
  if (params.faculty) filters.push({ key: "faculty", label: `Khoa: ${params.faculty}` });
  if (params.academicYear) {
    filters.push({
      key: "academicYear",
      label: `Khóa tuyển sinh: ${params.academicYear}`,
    });
  }
  if (params.skills?.length) {
    filters.push({
      key: "skills",
      label: `Kỹ năng: ${params.skills.join(", ")}`,
    });
  }
  if (params.hasExperience !== undefined) {
    filters.push({
      key: "hasExperience",
      label: params.hasExperience ? "Có kinh nghiệm" : "Chưa có kinh nghiệm",
    });
  }
  if (params.experienceKeyword) {
    filters.push({
      key: "experienceKeyword",
      label: `Kinh nghiệm: ${params.experienceKeyword}`,
    });
  }
  if (params.hasProject !== undefined) {
    filters.push({
      key: "hasProject",
      label: params.hasProject ? "Có dự án" : "Chưa có dự án",
    });
  }
  if (params.projectKeyword) {
    filters.push({
      key: "projectKeyword",
      label: `Dự án: ${params.projectKeyword}`,
    });
  }

  return filters;
}

function removeCareerProfileFilter(
  params: CareerProfileSearchParams,
  key: CareerProfileFilterKey,
): CareerProfileSearchParams {
  const next = { ...params, page: 1 };
  switch (key) {
    case "keyword":
      next.keyword = undefined;
      break;
    case "major":
      next.major = undefined;
      break;
    case "faculty":
      next.faculty = undefined;
      break;
    case "academicYear":
      next.academicYear = undefined;
      break;
    case "skills":
      next.skills = undefined;
      break;
    case "hasExperience":
      next.hasExperience = undefined;
      break;
    case "experienceKeyword":
      next.experienceKeyword = undefined;
      break;
    case "hasProject":
      next.hasProject = undefined;
      break;
    case "projectKeyword":
      next.projectKeyword = undefined;
      break;
  }
  return next;
}

function isApprovalRequiredError(error: unknown): boolean {
  if (!isAxiosError<{ message?: string | string[] }>(error)) return false;
  const message = error.response?.data?.message;
  const messageText = Array.isArray(message) ? message.join(" ") : message;
  return (
    error.response?.status === 403 &&
    typeof messageText === "string" &&
    /chưa được phê duyệt|chưa được duyệt|APPROVED|tạm ngưng/i.test(messageText)
  );
}

export function CareerProfilesPage(): ReactElement {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const searchParamsKey = searchParams.toString();
  const urlParams = useMemo(
    () => parseCareerProfileParams(new URLSearchParams(searchParamsKey)),
    [searchParamsKey],
  );
  const [draftState, setDraftState] = useState<{
    searchKey: string;
    value: CareerProfileFilterDraft;
    validationError?: CareerProfileFilterValidationError;
  }>(() => ({
    searchKey: searchParamsKey,
    value: createFilterDraft(urlParams),
  }));
  const currentDraftState =
    draftState.searchKey === searchParamsKey
      ? draftState
      : {
          searchKey: searchParamsKey,
          value: createFilterDraft(urlParams),
          validationError: undefined,
        };
  if (draftState.searchKey !== searchParamsKey) {
    setDraftState(currentDraftState);
  }
  const draft = currentDraftState.value;
  const filterValidationError = currentDraftState.validationError;

  const isEmployer = location.pathname.startsWith("/employer");
  const audience = isEmployer ? "employer" : "career-center";
  const normalizedQueryParams = useMemo(
    () => normalizeCareerProfileSearchParams(urlParams),
    [urlParams],
  );
  const query = useCareerProfilesQuery(normalizedQueryParams, audience);
  const { data, error, isPending, isFetching, isError, refetch } = query;

  const items = data?.items ?? [];
  const total = data?.meta.total ?? 0;
  const totalPages = data?.meta.totalPages ?? 0;
  const page = normalizedQueryParams.page ?? 1;
  const limit = normalizedQueryParams.limit ?? DEFAULT_LIMIT;
  const activeFilters = useMemo(
    () => getActiveFilters(normalizedQueryParams),
    [normalizedQueryParams],
  );
  const advancedFilterKeys: CareerProfileFilterKey[] = [
    "faculty",
    "academicYear",
    "hasExperience",
    "experienceKeyword",
    "hasProject",
    "projectKeyword",
  ];
  const advancedFilterCount = activeFilters.filter((filter) =>
    advancedFilterKeys.includes(filter.key),
  ).length;
  const hasActiveFilters = activeFilters.length > 0;

  const employerVerification = getEmployerVerificationInfo(getStoredUser());
  const isApprovalGate =
    isEmployer &&
    isError &&
    isAxiosError(error) &&
    error.response?.status === 403 &&
    (Boolean(
      employerVerification.verificationStatus &&
        employerVerification.verificationStatus !== "APPROVED",
    ) ||
      isApprovalRequiredError(error));

  useEffect(() => {
    if (!data || isFetching || page <= Math.max(data.meta.totalPages, 1)) return;
    const nextParams = serializeCareerProfileParams({
      ...normalizedQueryParams,
      page: Math.max(data.meta.totalPages, 1),
    });
    setSearchParams(nextParams, { replace: true });
  }, [data, isFetching, normalizedQueryParams, page, setSearchParams]);

  const updateDraft: CareerProfileFilterBarProps["onDraftChange"] = (
    key,
    value,
  ) => {
    setDraftState((current) => {
      const currentState =
        current.searchKey === searchParamsKey
          ? current
          : {
              searchKey: searchParamsKey,
              value: createFilterDraft(urlParams),
            };
      return {
        ...currentState,
        value: { ...currentState.value, [key]: value },
        validationError: undefined,
      };
    });
  };

  const setFilterValidationError = (
    validationError?: CareerProfileFilterValidationError,
  ): void => {
    setDraftState((current) => ({
      ...(current.searchKey === searchParamsKey
        ? current
        : {
            searchKey: searchParamsKey,
            value: createFilterDraft(urlParams),
          }),
      validationError,
    }));
  };

  const updateUrl = (params: CareerProfileSearchParams): void => {
    setSearchParams(serializeCareerProfileParams(params), { replace: true });
  };

  const handleRemoveActiveFilter = (key: CareerProfileFilterKey): void => {
    updateUrl(removeCareerProfileFilter(normalizedQueryParams, key));
  };

  const handleSearch = (): void => {
    const skills = parseSkillDraft(draft.skills);
    if (skills.length > 20) {
      setFilterValidationError({
        field: "skills",
        message: "Bạn chỉ có thể lọc tối đa 20 kỹ năng.",
      });
      return;
    }
    if (skills.some((skill) => skill.length > 100)) {
      setFilterValidationError({
        field: "skills",
        message: "Mỗi kỹ năng không được dài quá 100 ký tự.",
      });
      return;
    }
    const academicYear = draft.academicYear.trim()
      ? Number(draft.academicYear)
      : undefined;
    if (
      academicYear !== undefined &&
      (!Number.isInteger(academicYear) || academicYear < 1 || academicYear > 9999)
    ) {
      setFilterValidationError({
        field: "academicYear",
        message: "Khóa tuyển sinh phải là số nguyên từ 1 đến 9999.",
      });
      return;
    }

    setFilterValidationError(undefined);
    updateUrl({
      ...normalizedQueryParams,
      page: 1,
      limit: draft.limit,
      keyword: draft.keyword,
      major: draft.major,
      faculty: draft.faculty,
      academicYear,
      skills,
      hasExperience:
        draft.hasExperience === "any"
          ? undefined
          : draft.hasExperience === "true",
      experienceKeyword: draft.experienceKeyword,
      hasProject:
        draft.hasProject === "any" ? undefined : draft.hasProject === "true",
      projectKeyword: draft.projectKeyword,
      sortBy: draft.sortBy,
      sortOrder: draft.sortOrder,
    });
  };

  const handleReset = (): void => {
    setDraftState({
      searchKey: searchParamsKey,
      value: createFilterDraft({ page: 1, limit: DEFAULT_LIMIT }),
      validationError: undefined,
    });
    updateUrl({ page: 1, limit: DEFAULT_LIMIT });
  };

  const handlePageChange = (nextPage: number): void => {
    if (nextPage < 1 || nextPage > totalPages) return;
    updateUrl({ ...normalizedQueryParams, page: nextPage });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const startIndex = total === 0 ? 0 : (page - 1) * limit + 1;
  const endIndex = Math.min(page * limit, total);

  const isCareerCenter = !isEmployer;
  const pageHeading = isCareerCenter
    ? "Hồ sơ nghề nghiệp sinh viên"
    : "Tìm kiếm hồ sơ ứng viên";
  const pageSubtitle = isCareerCenter
    ? "Tra cứu hồ sơ năng lực công khai của sinh viên toàn trường phục vụ tư vấn và kết nối việc làm."
    : "Khám phá hồ sơ nghề nghiệp công khai của sinh viên AGU theo ngành đào tạo, kỹ năng và kinh nghiệm.";

  return (
    <div className="space-y-6">
      <section className="agu-signature-hero relative isolate overflow-hidden rounded-panel px-5 py-6 shadow-lg md:px-8 md:py-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-28 h-72 w-72 rounded-full border-[36px] border-white/[0.06]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 right-40 h-56 w-56 rounded-full bg-sand/15 blur-3xl"
        />
        <div className="relative z-10 flex flex-col gap-6 desktop:flex-row desktop:items-center desktop:justify-between">
          <div className="max-w-2xl">
            <p className="mb-3 inline-flex items-center gap-2 rounded-pill border border-white/20 bg-white/10 px-3 py-1 text-caption font-semibold tracking-wide text-white">
              <Handshake className="h-3.5 w-3.5" aria-hidden="true" />
              KẾT NỐI NHÂN TÀI AGU
            </p>
            <h1 className="text-h1 text-white">{pageHeading}</h1>
            <p className="mt-2 max-w-xl text-small text-white/85">
              {pageSubtitle}
            </p>
          </div>

          <div className="flex w-fit min-w-48 items-center gap-3 rounded-panel border border-white/20 bg-white/10 px-4 py-3.5 shadow-sm backdrop-blur-sm">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-input bg-sand-100 text-sand-ink">
              <UsersRound className="h-5 w-5" aria-hidden="true" />
            </div>
            <div aria-live="polite">
              <p className="text-caption font-medium text-white/75">
                Hồ sơ công khai
              </p>
              <p className="mt-0.5 text-h3 text-white">
                {isPending
                  ? "Đang tải..."
                  : isError
                    ? "Chưa thể tải"
                    : `${total} ứng viên`}
              </p>
              {isFetching && !isPending && (
                <p className="mt-0.5 text-caption text-white">
                  Đang cập nhật...
                </p>
              )}
            </div>
          </div>
        </div>
        <div
          aria-hidden="true"
          className="absolute bottom-5 right-5 hidden text-white/10 md:block"
        >
          <GraduationCap className="h-24 w-24" strokeWidth={1.2} />
        </div>
      </section>

      <CareerProfileFilterBar
        draft={draft}
        isFetching={isFetching}
        activeFilters={activeFilters}
        advancedFilterCount={advancedFilterCount}
        validationError={filterValidationError}
        onDraftChange={updateDraft}
        onSubmit={handleSearch}
        onReset={handleReset}
        onRemoveActiveFilter={handleRemoveActiveFilter}
      />

      {isPending && (
        <div
          aria-busy="true"
          aria-label="Đang tải danh sách hồ sơ ứng viên"
          className="grid gap-4 md:grid-cols-2 desktop:grid-cols-3"
        >
          {PROFILE_SKELETON_KEYS.map((key) => (
            <CareerProfileCardSkeleton key={key} />
          ))}
        </div>
      )}

      {!isPending && isError && isApprovalGate && (
        <Alert
          variant={
            employerVerification.verificationStatus === "REJECTED"
              ? "danger"
              : "warning"
          }
          title="Doanh nghiệp cần được xác minh để tra cứu hồ sơ ứng viên"
        >
          <div className="space-y-3">
            <p>
              {employerVerification.verificationStatus === "PENDING"
                ? "Hồ sơ doanh nghiệp đang chờ Career Center thẩm định. Bạn có thể sử dụng tính năng tìm ứng viên sau khi hồ sơ được phê duyệt."
                : employerVerification.verificationStatus === "REJECTED"
                  ? employerVerification.rejectionReason
                    ? `Hồ sơ doanh nghiệp bị từ chối: ${employerVerification.rejectionReason}`
                    : "Hồ sơ doanh nghiệp chưa được phê duyệt. Vui lòng kiểm tra trạng thái và cập nhật hồ sơ."
                  : employerVerification.verificationStatus === "SUSPENDED"
                    ? "Doanh nghiệp đang tạm ngưng quyền tra cứu hồ sơ. Vui lòng liên hệ Career Center để được hỗ trợ."
                    : extractApiErrorMessage(error)}
            </p>
            <Link
              to="/employer/verification-status"
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "bg-surface",
              )}
            >
              Xem trạng thái xác minh
            </Link>
          </div>
        </Alert>
      )}

      {!isPending && isError && !isApprovalGate && (
        <Alert variant="danger" title="Không thể tải danh sách hồ sơ ứng viên">
          <div className="space-y-3">
            <p>
              {extractApiErrorMessage(
                error,
                "Đã xảy ra lỗi khi tìm kiếm hồ sơ nghề nghiệp công khai.",
              )}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void refetch()}
              className="bg-surface"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Thử lại</span>
            </Button>
          </div>
        </Alert>
      )}

      {!isPending && !isError && items.length === 0 && (
        <div className="rounded-card border border-line bg-surface p-8 text-center shadow-sm md:p-12">
          <div className="mx-auto flex max-w-md flex-col items-center gap-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-pill bg-brand-50 text-brand-600">
              {hasActiveFilters ? (
                <SearchX className="h-7 w-7" aria-hidden="true" />
              ) : (
                <Users className="h-7 w-7" aria-hidden="true" />
              )}
            </div>
            <h2 className="text-h3 text-ink">
              {hasActiveFilters
                ? "Không tìm thấy ứng viên phù hợp"
                : "Chưa có hồ sơ công khai nào"}
            </h2>
            <p className="text-small text-ink-2">
              {hasActiveFilters
                ? "Không có hồ sơ công khai nào khớp với tiêu chí bạn chọn. Hãy thử điều chỉnh bộ lọc."
                : "Hiện tại chưa có sinh viên nào bật chế độ công khai hồ sơ nghề nghiệp trên hệ thống."}
            </p>
            {hasActiveFilters && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleReset}
                className="mt-2"
              >
                Xóa bộ lọc
              </Button>
            )}
          </div>
        </div>
      )}

      {!isPending && !isError && items.length > 0 && (
        <section aria-label="Danh sách hồ sơ ứng viên">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-h3 font-bold text-ink">Hồ sơ ứng viên</h2>
              <p className="mt-0.5 text-small text-ink-2">
                Hiển thị {startIndex}–{endIndex} trong tổng số {total} hồ sơ
              </p>
            </div>
            {isFetching && (
              <span className="text-caption text-ink-2" role="status">
                Đang cập nhật kết quả...
              </span>
            )}
          </div>
          <div
            className={cn(
              "grid gap-4 transition-opacity duration-150 md:grid-cols-2 desktop:grid-cols-3",
              isFetching && "opacity-75",
            )}
          >
            {items.map((profile) => (
              <CareerProfileCard key={profile.studentId} profile={profile} />
            ))}
          </div>

          {totalPages > 1 && (
            <nav
              aria-label="Phân trang danh sách ứng viên"
              className="mt-5 flex flex-col items-center justify-between gap-3 rounded-card border border-line bg-surface px-4 py-3 shadow-sm md:flex-row"
            >
              <p className="text-caption tabular-nums text-ink-2">
                Hiển thị{" "}
                <span className="font-semibold text-ink">
                  {startIndex}–{endIndex}
                </span>{" "}
                trên tổng số{" "}
                <span className="font-semibold text-ink">{total}</span> hồ sơ
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1 || isFetching}
                  onClick={() => handlePageChange(page - 1)}
                  aria-label="Trang trước"
                  className="inline-flex h-10 items-center gap-1 rounded-input border border-line-strong bg-surface px-2.5 text-caption font-semibold text-ink transition-colors hover:border-brand-400 hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden md:inline">Trước</span>
                </button>
                {getVisiblePages(page, totalPages).map((pageNumber) => {
                  const active = pageNumber === page;
                  return (
                    <button
                      key={pageNumber}
                      type="button"
                      aria-current={active ? "page" : undefined}
                      aria-label={`Trang ${pageNumber}`}
                      onClick={() => handlePageChange(pageNumber)}
                      disabled={isFetching}
                      className={cn(
                        "inline-flex h-10 min-w-10 items-center justify-center rounded-input border px-2.5 text-caption font-semibold tabular-nums transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                        active
                          ? "border-brand-600 bg-brand-600 text-white"
                          : "border-line-strong bg-surface text-ink hover:border-brand-400 hover:bg-brand-50",
                      )}
                    >
                      {pageNumber}
                    </button>
                  );
                })}
                <button
                  type="button"
                  disabled={page >= totalPages || isFetching}
                  onClick={() => handlePageChange(page + 1)}
                  aria-label="Trang tiếp theo"
                  className="inline-flex h-10 items-center gap-1 rounded-input border border-line-strong bg-surface px-2.5 text-caption font-semibold text-ink transition-colors hover:border-brand-400 hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <span className="hidden md:inline">Sau</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </nav>
          )}
        </section>
      )}
    </div>
  );
}

export default CareerProfilesPage;
