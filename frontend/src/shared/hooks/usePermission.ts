import type { UserRole } from "@/shared/types/common.types";
import { getStoredUser } from "@/features/auth/utils/authSession";

/**
 * Danh sách mã quyền hành động trong hệ thống AGU Recruitment CRM.
 * Đồng bộ với danh mục PERMISSIONS trong backend/prisma/seed.ts.
 */
export type PermissionCode =
  | "JOB_VIEW"
  | "JOB_SEARCH"
  | "JOB_BOOKMARK"
  | "JOB_CREATE"
  | "JOB_UPDATE"
  | "JOB_APPROVE"
  | "COMPANY_PROFILE_UPDATE"
  | "COMPANY_VERIFY_REQUEST"
  | "COMPANY_VERIFY_REVIEW"
  | "COMPANY_APPROVE"
  | "COMPANY_CRM_MANAGE"
  | "CRM_ACCESS"
  | "STUDENT_APPLY"
  | "APPLICATION_APPLY"
  | "APPLICATION_WITHDRAW"
  | "APPLICATION_REVIEW"
  | "PIPELINE_MANAGE"
  | "INTERVIEW_MANAGE"
  | "USER_MANAGE"
  | "AUDIT_VIEW"
  | "AUDIT_LOG_READ";

/**
 * Ma trận phân quyền mặc định theo vai trò (fallback khi phiên cũ chưa có mảng permissions):
 * Lưu ý: SYSTEM_ADMIN KHÔNG có quyền CRM_ACCESS (FR-CRM-05, DESIGN_SYSTEM.md 10.1)
 */
const ROLE_PERMISSIONS: Record<UserRole, PermissionCode[]> = {
  STUDENT: [
    "JOB_VIEW",
    "JOB_SEARCH",
    "JOB_BOOKMARK",
    "STUDENT_APPLY",
    "APPLICATION_APPLY",
    "APPLICATION_WITHDRAW",
  ],
  EMPLOYER: [
    "JOB_VIEW",
    "JOB_SEARCH",
    "JOB_CREATE",
    "JOB_UPDATE",
    "COMPANY_PROFILE_UPDATE",
    "COMPANY_VERIFY_REQUEST",
    "APPLICATION_REVIEW",
    "PIPELINE_MANAGE",
    "INTERVIEW_MANAGE",
  ],
  CAREER_CENTER: [
    "JOB_VIEW",
    "JOB_SEARCH",
    "JOB_APPROVE",
    "COMPANY_VERIFY_REVIEW",
    "COMPANY_APPROVE",
    "COMPANY_CRM_MANAGE",
    "CRM_ACCESS",
    "AUDIT_VIEW",
    "AUDIT_LOG_READ",
  ],
  SYSTEM_ADMIN: ["JOB_SEARCH", "USER_MANAGE", "AUDIT_VIEW", "AUDIT_LOG_READ"],
};

function normalizeRole(rawRole: string): UserRole | null {
  if (rawRole === "ADMIN" || rawRole === "SYSTEM_ADMIN") return "SYSTEM_ADMIN";
  if (
    rawRole === "STUDENT" ||
    rawRole === "EMPLOYER" ||
    rawRole === "CAREER_CENTER"
  ) {
    return rawRole;
  }
  return null;
}

/**
 * Hook kiểm tra quyền của người dùng hiện tại (DESIGN_SYSTEM.md Mục 10.2).
 * Ưu tiên kiểm tra danh sách permissions thực tế từ phiên đăng nhập (user_info),
 * sau đó fallback theo vai trò nếu phiên chưa đính kèm mảng permissions.
 * Frontend chỉ ẩn/hiện giao diện; backend chịu trách nhiệm kiểm tra thực tế.
 */
export function usePermission(
  permission: PermissionCode,
  currentRole?: UserRole,
): boolean {
  if (currentRole) {
    return (ROLE_PERMISSIONS[currentRole] ?? []).includes(permission);
  }

  const storedUser = getStoredUser();

  if (
    storedUser &&
    Array.isArray(storedUser.permissions) &&
    storedUser.permissions.length > 0
  ) {
    return storedUser.permissions.includes(permission);
  }

  if (storedUser && Array.isArray(storedUser.roles) && storedUser.roles.length > 0) {
    return storedUser.roles.some((rawRole) => {
      const normalized = normalizeRole(rawRole);
      return normalized
        ? (ROLE_PERMISSIONS[normalized] ?? []).includes(permission)
        : false;
    });
  }

  return false;
}
