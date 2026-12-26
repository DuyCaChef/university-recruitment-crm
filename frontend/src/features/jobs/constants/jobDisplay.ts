import type { BadgeProps } from "@/components/ui/Badge";
import type { DerivedVerificationDisplayState } from "@/features/companies/types";
import { formatCurrency } from "@/shared/lib/formatCurrency";
import type {
  CareerCenterJobSortBy,
  CareerCenterJobStatusFilter,
  EmployerJobItem,
  EmployerJobSortBy,
  EmploymentType,
  JobStatus,
  WorkMode,
} from "../types";

export interface JobStatusMeta {
  label: string;
  variant: NonNullable<BadgeProps["variant"]>;
  dotClass: string;
  textClass: string;
}

/**
 * Chuẩn hóa nhãn và màu trạng thái tin tuyển dụng theo DESIGN_SYSTEM.md Mục 3.7 & 6.3
 */
export const JOB_STATUS_META: Record<JobStatus, JobStatusMeta> = {
  DRAFT: {
    label: "Bản nháp",
    variant: "neutral",
    dotClass: "bg-neutral-ink",
    textClass: "text-neutral-ink",
  },
  PENDING_APPROVAL: {
    label: "Chờ duyệt",
    variant: "warning",
    dotClass: "bg-warning-ink",
    textClass: "text-warning-ink",
  },
  PUBLISHED: {
    label: "Đang tuyển",
    variant: "success",
    dotClass: "bg-success-ink",
    textClass: "text-success-ink",
  },
  REJECTED: {
    label: "Bị từ chối",
    variant: "danger",
    dotClass: "bg-danger-ink",
    textClass: "text-danger-ink",
  },
  CLOSED: {
    label: "Đã đóng",
    variant: "neutral",
    dotClass: "bg-neutral-ink",
    textClass: "text-neutral-ink",
  },
};

export const JOB_STATUS_FILTER_OPTIONS: Array<{
  value: JobStatus;
  label: string;
  dotClass: string;
}> = [
  {
    value: "PUBLISHED",
    label: "Đang tuyển",
    dotClass: "bg-success-ink",
  },
  {
    value: "PENDING_APPROVAL",
    label: "Chờ duyệt",
    dotClass: "bg-warning-ink",
  },
  {
    value: "DRAFT",
    label: "Bản nháp",
    dotClass: "bg-neutral-ink",
  },
  {
    value: "REJECTED",
    label: "Bị từ chối",
    dotClass: "bg-danger-ink",
  },
  {
    value: "CLOSED",
    label: "Đã đóng",
    dotClass: "bg-neutral-ink",
  },
];

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  FULL_TIME: "Toàn thời gian",
  PART_TIME: "Bán thời gian",
  INTERNSHIP: "Thực tập",
  CONTRACT: "Hợp đồng",
};

export const EMPLOYMENT_TYPE_OPTIONS: Array<{
  value: EmploymentType;
  label: string;
}> = [
  { value: "FULL_TIME", label: "Toàn thời gian" },
  { value: "PART_TIME", label: "Bán thời gian" },
  { value: "INTERNSHIP", label: "Thực tập" },
  { value: "CONTRACT", label: "Hợp đồng" },
];

export const WORK_MODE_LABELS: Record<WorkMode, string> = {
  ONSITE: "Tại văn phòng",
  HYBRID: "Linh hoạt (Hybrid)",
  REMOTE: "Từ xa (Remote)",
};

export const WORK_MODE_OPTIONS: Array<{
  value: WorkMode;
  label: string;
}> = [
  { value: "ONSITE", label: "Tại văn phòng" },
  { value: "HYBRID", label: "Linh hoạt (Hybrid)" },
  { value: "REMOTE", label: "Từ xa (Remote)" },
];

export const EMPLOYER_JOB_SORT_OPTIONS: Array<{
  value: EmployerJobSortBy;
  label: string;
}> = [
  { value: "createdAt", label: "Ngày tạo" },
  { value: "updatedAt", label: "Cập nhật gần nhất" },
  { value: "deadline", label: "Hạn nộp hồ sơ" },
  { value: "title", label: "Tiêu đề tin" },
];

export const EMPLOYER_JOB_PAGE_SIZES = [10, 20, 50] as const;

export const CAREER_CENTER_STATUS_TABS: Array<{
  value: CareerCenterJobStatusFilter;
  label: string;
  dotClass?: string;
}> = [
  {
    value: "PENDING_APPROVAL",
    label: "Chờ duyệt",
    dotClass: "bg-warning-ink",
  },
  {
    value: "PUBLISHED",
    label: "Đang tuyển",
    dotClass: "bg-success-ink",
  },
  {
    value: "REJECTED",
    label: "Bị từ chối",
    dotClass: "bg-danger-ink",
  },
  {
    value: "DRAFT",
    label: "Bản nháp",
    dotClass: "bg-neutral-ink",
  },
  {
    value: "CLOSED",
    label: "Đã đóng",
    dotClass: "bg-neutral-ink",
  },
  {
    value: "ALL",
    label: "Tất cả",
  },
];

export const CAREER_CENTER_SORT_OPTIONS: Array<{
  value: CareerCenterJobSortBy;
  label: string;
}> = [
  { value: "updatedAt", label: "Cập nhật gần nhất" },
  { value: "createdAt", label: "Ngày tạo" },
  { value: "deadline", label: "Hạn nộp hồ sơ" },
  { value: "reviewedAt", label: "Thời điểm duyệt" },
  { value: "title", label: "Tiêu đề tin" },
];

export function getSkillLevelBadgeClass(level: string | null): string {
  if (!level) {
    return "border-line bg-surface text-ink-2";
  }
  const normalized = level.toLowerCase();
  if (normalized.includes("chuyên sâu")) {
    return "border-clay-600/30 bg-clay-100 text-clay-ink";
  }
  if (normalized.includes("thành thạo")) {
    return "border-success-border bg-success-bg text-success-ink";
  }
  if (normalized.includes("khá")) {
    return "border-brand-200 bg-brand-50 text-brand-700";
  }
  return "border-line bg-surface text-ink-2";
}

/**
 * Định dạng khoảng lương theo chuẩn DESIGN_SYSTEM.md Mục 12 (VNĐ).
 */
export function formatJobSalaryRange(
  salaryMin: number | null,
  salaryMax: number | null,
): string {
  if (salaryMin === null && salaryMax === null) {
    return "Thỏa thuận";
  }
  if (salaryMin !== null && salaryMax !== null) {
    if (salaryMin === salaryMax) {
      return formatCurrency(salaryMin);
    }
    return `${formatCurrency(salaryMin)} – ${formatCurrency(salaryMax)}`;
  }
  if (salaryMin !== null) {
    return `Từ ${formatCurrency(salaryMin)}`;
  }
  return `Tối đa ${formatCurrency(salaryMax as number)}`;
}

/**
 * Định dạng chuỗi ngày YYYY-MM-DD sang dd/MM/yyyy không bị lệch múi giờ.
 */
export function formatDateOnlyVi(dateOnly: string | null | undefined): string {
  if (!dateOnly) return "Không giới hạn";
  const clean = dateOnly.includes("T") ? dateOnly.split("T")[0] : dateOnly;
  const parts = clean.split("-");
  if (parts.length !== 3) return clean;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

/**
 * Lấy ngày hiện tại theo múi giờ Việt Nam (Asia/Ho_Chi_Minh) dạng YYYY-MM-DD
 * để cảnh báo các bản nháp / tin bị từ chối có hạn nộp đã qua trước khi gửi duyệt.
 */
export function getTodayVnDateString(): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  } catch {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
}

export function isDeadlinePastInVn(
  deadline: string | null,
  todayVn: string = getTodayVnDateString(),
): boolean {
  if (!deadline) return false;
  const clean = deadline.includes("T") ? deadline.split("T")[0] : deadline;
  return clean < todayVn;
}

export interface JobEditAccess {
  canEdit: boolean;
  mode: "full" | "description_only" | "locked";
  actionLabel: string;
  lockReason: string | null;
}

/**
 * Ánh xạ chính xác quy tắc chỉnh sửa từ Backend JobService.updateJob + Onboarding Gate:
 * - Doanh nghiệp chưa APPROVED hoặc thiếu quyền JOB_UPDATE -> khóa chỉnh sửa.
 * - DRAFT / REJECTED -> chỉnh sửa đầy đủ.
 * - PUBLISHED (chưa quá hạn isExpired) -> chỉ sửa mô tả (description).
 * - PUBLISHED quá hạn / PENDING_APPROVAL / CLOSED -> khóa chỉnh sửa.
 */
export function evaluateJobEditAccess(
  job: Pick<EmployerJobItem, "status" | "isExpired">,
  options: {
    isCompanyApproved: boolean;
    isCompanyLoading?: boolean;
    canUpdatePermission: boolean;
  },
): JobEditAccess {
  if (options.isCompanyLoading) {
    return {
      canEdit: false,
      mode: "locked",
      actionLabel: "Chỉnh sửa",
      lockReason: "Đang kiểm tra trạng thái xác thực doanh nghiệp...",
    };
  }

  if (!options.canUpdatePermission) {
    return {
      canEdit: false,
      mode: "locked",
      actionLabel: "Chỉnh sửa",
      lockReason: "Tài khoản không có quyền cập nhật tin tuyển dụng.",
    };
  }

  if (!options.isCompanyApproved) {
    return {
      canEdit: false,
      mode: "locked",
      actionLabel: "Chỉnh sửa",
      lockReason:
        "Chỉ doanh nghiệp đã được xác thực (APPROVED) mới có thể chỉnh sửa tin tuyển dụng.",
    };
  }

  if (job.status === "DRAFT" || job.status === "REJECTED") {
    return {
      canEdit: true,
      mode: "full",
      actionLabel: "Chỉnh sửa",
      lockReason: null,
    };
  }

  if (job.status === "PUBLISHED") {
    if (job.isExpired) {
      return {
        canEdit: false,
        mode: "locked",
        actionLabel: "Sửa mô tả",
        lockReason:
          "Tin tuyển dụng đã quá hạn nộp hồ sơ, không thể chỉnh sửa nội dung.",
      };
    }
    return {
      canEdit: true,
      mode: "description_only",
      actionLabel: "Sửa mô tả",
      lockReason: null,
    };
  }

  if (job.status === "PENDING_APPROVAL") {
    return {
      canEdit: false,
      mode: "locked",
      actionLabel: "Chỉnh sửa",
      lockReason:
        "Tin đang chờ Career Center xét duyệt, tạm khóa chỉnh sửa để bảo đảm tính toàn vẹn.",
    };
  }

  return {
    canEdit: false,
    mode: "locked",
    actionLabel: "Chỉnh sửa",
    lockReason: "Tin đã đóng, không hỗ trợ chỉnh sửa hoặc mở lại.",
  };
}

export interface JobActionState {
  visible: boolean;
  allowed: boolean;
  label: string;
  isResubmit?: boolean;
  reason: string | null;
}

export interface JobLifecycleActions {
  edit: JobEditAccess;
  submit: JobActionState;
  close: JobActionState;
  /** Cờ nhắc gia hạn/bỏ hạn nộp cho DRAFT hoặc REJECTED trước khi gửi duyệt */
  needsDeadlineRenewal: boolean;
}

/**
 * Đánh giá quyền thao tác vòng đời trên tin tuyển dụng (Module 06):
 * - Tạo/Sửa/Gửi duyệt (submit): bắt buộc doanh nghiệp APPROVED và có quyền JOB_UPDATE.
 * - Đóng tin thủ công (close): CHỈ cần quyền JOB_UPDATE và status === PUBLISHED;
 *   CỐ Ý KHÔNG khóa theo isCompanyApproved để doanh nghiệp SUSPENDED vẫn tự đóng tin được
 *   (đồng bộ với Backend JobService.closeJobByEmployer).
 * - Không bao giờ có hành động mở lại tin CLOSED trong P0 (BR-JOB-15).
 */
export function evaluateJobLifecycleActions(
  job: Pick<EmployerJobItem, "status" | "isExpired" | "deadline">,
  options: {
    isCompanyApproved: boolean;
    isCompanyLoading?: boolean;
    canUpdatePermission: boolean;
    todayVn?: string;
  },
): JobLifecycleActions {
  const todayVn = options.todayVn ?? getTodayVnDateString();
  const edit = evaluateJobEditAccess(job, {
    isCompanyApproved: options.isCompanyApproved,
    isCompanyLoading: options.isCompanyLoading,
    canUpdatePermission: options.canUpdatePermission,
  });

  const isSubmittableStatus =
    job.status === "DRAFT" || job.status === "REJECTED";
  const isResubmit = job.status === "REJECTED";
  const needsDeadlineRenewal =
    isSubmittableStatus && isDeadlinePastInVn(job.deadline, todayVn);

  let submit: JobActionState = {
    visible: isSubmittableStatus,
    allowed: false,
    label: isResubmit ? "Gửi duyệt lại" : "Gửi duyệt",
    isResubmit,
    reason: null,
  };

  if (isSubmittableStatus) {
    if (options.isCompanyLoading) {
      submit = {
        ...submit,
        reason: "Đang kiểm tra trạng thái xác thực doanh nghiệp...",
      };
    } else if (!options.canUpdatePermission) {
      submit = {
        ...submit,
        reason: "Tài khoản không có quyền gửi duyệt tin tuyển dụng (JOB_UPDATE).",
      };
    } else if (!options.isCompanyApproved) {
      submit = {
        ...submit,
        reason:
          "Chỉ doanh nghiệp đã được xác thực (APPROVED) mới có thể gửi duyệt tin tuyển dụng.",
      };
    } else if (needsDeadlineRenewal) {
      submit = {
        ...submit,
        reason:
          "Hạn nộp hồ sơ đã qua so với hôm nay (giờ Việt Nam UTC+7). Vui lòng chỉnh sửa để gia hạn hoặc chuyển sang Tuyển liên tục trước khi gửi duyệt.",
      };
    } else {
      submit = { ...submit, allowed: true, reason: null };
    }
  }

  const isClosableStatus = job.status === "PUBLISHED";
  let close: JobActionState = {
    visible: isClosableStatus,
    allowed: false,
    label: "Đóng tin tuyển dụng",
    reason: null,
  };

  if (isClosableStatus) {
    if (!options.canUpdatePermission) {
      close = {
        ...close,
        reason: "Tài khoản không có quyền đóng tin tuyển dụng (JOB_UPDATE).",
      };
    } else {
      // Cố ý cho phép đóng tin ngay cả khi công ty đang SUSPENDED hoặc tin vừa quá hạn chờ auto-close
      close = { ...close, allowed: true, reason: null };
    }
  }

  return { edit, submit, close, needsDeadlineRenewal };
}

export interface OnboardingGateCopy {
  tone: "warning" | "danger";
  badgeLabel: string;
  title: string;
  description: string;
  lockHint: string;
  primaryCtaLabel: string;
  primaryCtaTo: string;
  secondaryCtaLabel?: string;
  secondaryCtaTo?: string;
}

/**
 * Thông điệp Onboarding Gate theo trạng thái dẫn xuất của doanh nghiệp (Module 04 -> Module 06).
 */
export function getEmployerOnboardingGateCopy(
  displayState: DerivedVerificationDisplayState | undefined,
): OnboardingGateCopy {
  switch (displayState) {
    case "NOT_SUBMITTED":
      return {
        tone: "warning",
        badgeLabel: "Chưa gửi xét duyệt",
        title: "Cần hoàn thiện & gửi xét duyệt hồ sơ doanh nghiệp để đăng tin",
        description:
          "Chức năng tạo mới, chỉnh sửa và gửi duyệt tin tuyển dụng tạm khóa cho đến khi hồ sơ pháp nhân của doanh nghiệp được Trung tâm Hướng nghiệp AGU phê duyệt.",
        lockHint:
          "Doanh nghiệp chưa gửi yêu cầu xét duyệt. Vui lòng hoàn thiện hồ sơ và gửi xét duyệt trước khi tạo tin.",
        primaryCtaLabel: "Hoàn thiện & gửi xét duyệt",
        primaryCtaTo: "/employer/profile",
        secondaryCtaLabel: "Xem quy trình xác thực",
        secondaryCtaTo: "/employer/verification-status",
      };

    case "PENDING_REVIEW":
      return {
        tone: "warning",
        badgeLabel: "Đang chờ thẩm định",
        title: "Hồ sơ doanh nghiệp đang chờ Career Center AGU thẩm định",
        description:
          "Yêu cầu xác thực của bạn đã được tiếp nhận. Ngay sau khi cán bộ Career Center phê duyệt (APPROVED), nút tạo và gửi tin tuyển dụng sẽ tự động mở khóa.",
        lockHint:
          "Hồ sơ doanh nghiệp đang chờ Career Center thẩm định. Tạm khóa tạo tin tuyển dụng mới.",
        primaryCtaLabel: "Theo dõi trạng thái thẩm định",
        primaryCtaTo: "/employer/verification-status",
        secondaryCtaLabel: "Xem hồ sơ công ty",
        secondaryCtaTo: "/employer/profile",
      };

    case "REJECTED":
      return {
        tone: "danger",
        badgeLabel: "Cần chỉnh sửa hồ sơ",
        title: "Hồ sơ pháp nhân bị từ chối — tạm khóa tạo và chỉnh sửa tin",
        description:
          "Career Center AGU đã phản hồi yêu cầu bổ sung/điều chỉnh hồ sơ doanh nghiệp. Vui lòng cập nhật thông tin theo lý do bên dưới và nộp lại để mở khóa quyền tuyển dụng.",
        lockHint:
          "Hồ sơ doanh nghiệp chưa đạt yêu cầu xác thực (REJECTED). Vui lòng chỉnh sửa và nộp lại hồ sơ.",
        primaryCtaLabel: "Chỉnh sửa & nộp lại hồ sơ",
        primaryCtaTo: "/employer/profile",
        secondaryCtaLabel: "Xem lịch sử xét duyệt",
        secondaryCtaTo: "/employer/verification-status",
      };

    case "SUSPENDED":
      return {
        tone: "danger",
        badgeLabel: "Tạm ngưng tuyển dụng",
        title: "Tài khoản doanh nghiệp đang tạm ngưng hoạt động tuyển dụng",
        description:
          "Bạn vẫn có thể tra cứu lại các tin tuyển dụng cũ và chủ động đóng các tin đang tuyển (PUBLISHED), nhưng thao tác tạo mới, chỉnh sửa và gửi duyệt tin hiện bị khóa. Vui lòng liên hệ Career Center AGU để được hỗ trợ.",
        lockHint:
          "Tài khoản doanh nghiệp đang tạm ngưng (SUSPENDED). Không thể tạo, chỉnh sửa hoặc gửi duyệt tin tuyển dụng.",
        primaryCtaLabel: "Xem chi tiết trạng thái",
        primaryCtaTo: "/employer/verification-status",
        secondaryCtaLabel: "Xem hồ sơ công ty",
        secondaryCtaTo: "/employer/profile",
      };

    default:
      return {
        tone: "warning",
        badgeLabel: "Chưa mở khóa tuyển dụng",
        title: "Chức năng đăng tin tuyển dụng yêu cầu xác thực doanh nghiệp",
        description:
          "Chỉ doanh nghiệp đã đạt trạng thái Đã xác thực (APPROVED) mới được phép tạo và gửi duyệt tin tuyển dụng trên Cổng Việc làm AGU.",
        lockHint:
          "Chỉ doanh nghiệp đã được xác thực (APPROVED) mới có thể tạo tin tuyển dụng mới.",
        primaryCtaLabel: "Kiểm tra trạng thái xác thực",
        primaryCtaTo: "/employer/verification-status",
      };
  }
}
