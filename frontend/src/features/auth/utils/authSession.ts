// src/features/auth/utils/authSession.ts
// Xử lý thông tin người dùng được lưu trữ trong phiên làm việc
import type {
  AuthUser,
  CompanyVerificationStatus,
  UserRole,
} from "../types";

const VALID_VERIFICATION_STATUSES: readonly CompanyVerificationStatus[] = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "SUSPENDED",
];

function isVerificationStatus(
  value: unknown,
): value is CompanyVerificationStatus {
  return (
    typeof value === "string" &&
    VALID_VERIFICATION_STATUSES.includes(value as CompanyVerificationStatus)
  );
}

function normalizeAdminRole(role: UserRole): UserRole {
  return role === "ADMIN" ? "SYSTEM_ADMIN" : role;
}

export interface EmployerVerificationInfo {
  verificationStatus: CompanyVerificationStatus | null;
  rejectionReason: string | null;
  companyName: string | null;
  taxCode: string | null;
}

/**
 * Trích xuất an toàn thông tin người dùng được lưu trữ trong phiên làm việc
 */
export function getStoredUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem("user_info");
    if (!raw) return null;
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

/**
 * Trích xuất an toàn trạng thái xác thực doanh nghiệp và lý do từ chối (nếu có) từ session.
 * Fallback an toàn về null nếu object user_info cũ chưa có trường company.
 */
export function getEmployerVerificationInfo(
  user: AuthUser | null,
): EmployerVerificationInfo {
  if (!user) {
    return {
      verificationStatus: null,
      rejectionReason: null,
      companyName: null,
      taxCode: null,
    };
  }

  const rawStatus =
    user.company?.verificationStatus ??
    user.company?.verification_status ??
    user.verificationStatus ??
    user.verification_status;

  const rawReason =
    user.company?.rejectionReason ??
    user.company?.rejection_reason ??
    user.rejectionReason ??
    user.rejection_reason;

  const trimmedReason =
    typeof rawReason === "string" && rawReason.trim().length > 0
      ? rawReason.trim()
      : null;

  return {
    verificationStatus: isVerificationStatus(rawStatus) ? rawStatus : null,
    rejectionReason: trimmedReason,
    companyName:
      typeof user.company?.name === "string" && user.company.name.trim().length > 0
        ? user.company.name.trim()
        : null,
    taxCode:
      typeof user.company?.taxCode === "string" &&
      user.company.taxCode.trim().length > 0
        ? user.company.taxCode.trim()
        : null,
  };
}

/**
 * Kiểm tra người dùng có sở hữu ít nhất một vai trò trong danh sách allowedRoles hay không.
 * Hỗ trợ tương đương giữa ADMIN (backend RoleCode) và SYSTEM_ADMIN (frontend UserRole).
 */
export function hasAllowedRole(
  userRoles: readonly UserRole[] | undefined,
  allowedRoles: readonly UserRole[],
): boolean {
  if (!userRoles || userRoles.length === 0) return false;
  const normalizedAllowed = new Set(allowedRoles.map(normalizeAdminRole));
  return userRoles.some((role) =>
    normalizedAllowed.has(normalizeAdminRole(role)),
  );
}

/**
 * Xác định route mặc định của từng Role theo DESIGN_SYSTEM.md 10.1
 */
export const getDefaultRouteByRole = (
  roles?: readonly UserRole[],
): string => {
  if (!roles || roles.length === 0) return "/student/jobs";
  if (roles.includes("CAREER_CENTER")) return "/career-center/dashboard";
  if (roles.includes("EMPLOYER")) return "/employer/jobs";
  if (roles.includes("SYSTEM_ADMIN") || roles.includes("ADMIN")) {
    return "/admin/users";
  }
  return "/student/jobs";
};
