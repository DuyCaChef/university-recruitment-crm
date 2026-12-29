import { useEffect, useRef, useState, type RefObject } from "react";
import { matchPath } from "react-router-dom";
import type { NavItem } from "@/shared/constants/navigation";
import type { UserRole } from "@/shared/types/common.types";

export interface HeaderBreadcrumb {
  label: string;
  to?: string;
}

export interface HeaderPageMeta {
  title: string;
  breadcrumbs: HeaderBreadcrumb[];
  backTo?: string;
}

export interface HeaderAccountLink {
  label: string;
  to: string;
}

/**
 * Xác định tiêu đề, breadcrumb và đường dẫn quay lại (cho mobile) dựa trên route hiện tại.
 */
export function resolveHeaderPageMeta(
  pathname: string,
  navItems: NavItem[],
): HeaderPageMeta {
  if (matchPath("/student/jobs/:jobId", pathname)) {
    return {
      title: "Chi tiết việc làm",
      breadcrumbs: [
        { label: "Việc làm", to: "/student/jobs" },
        { label: "Chi tiết tin" },
      ],
      backTo: "/student/jobs",
    };
  }

  if (matchPath("/career-center/crm/companies/:companyId", pathname)) {
    return {
      title: "Hồ sơ doanh nghiệp 360°",
      breadcrumbs: [
        { label: "Quan hệ đối tác (CRM)", to: "/career-center/crm/companies" },
        { label: "Hồ sơ 360°" },
      ],
      backTo: "/career-center/crm/companies",
    };
  }

  if (matchPath("/career-center/students/:studentId", pathname)) {
    return {
      title: "Chi tiết hồ sơ sinh viên",
      breadcrumbs: [
        { label: "Hồ sơ sinh viên", to: "/career-center/students" },
        { label: "Chi tiết hồ sơ" },
      ],
      backTo: "/career-center/students",
    };
  }

  if (matchPath("/employer/candidates/:studentId", pathname)) {
    return {
      title: "Chi tiết hồ sơ ứng viên",
      breadcrumbs: [
        { label: "Tìm kiếm ứng viên", to: "/employer/candidates" },
        { label: "Chi tiết ứng viên" },
      ],
      backTo: "/employer/candidates",
    };
  }

  if (pathname === "/employer/jobs/new") {
    return {
      title: "Tạo tin tuyển dụng mới",
      breadcrumbs: [
        { label: "Tin tuyển dụng", to: "/employer/jobs" },
        { label: "Tạo tin mới" },
      ],
      backTo: "/employer/jobs",
    };
  }

  if (matchPath("/employer/jobs/:jobId/edit", pathname)) {
    return {
      title: "Chỉnh sửa tin tuyển dụng",
      breadcrumbs: [
        { label: "Tin tuyển dụng", to: "/employer/jobs" },
        { label: "Chỉnh sửa tin" },
      ],
      backTo: "/employer/jobs",
    };
  }

  if (matchPath("/employer/jobs/:jobId", pathname)) {
    return {
      title: "Chi tiết tin tuyển dụng",
      breadcrumbs: [
        { label: "Tin tuyển dụng", to: "/employer/jobs" },
        { label: "Chi tiết tin" },
      ],
      backTo: "/employer/jobs",
    };
  }

  if (pathname === "/employer/jobs") {
    return {
      title: "Tin tuyển dụng",
      breadcrumbs: [
        { label: "Tuyển dụng" },
        { label: "Danh sách tin" },
      ],
    };
  }

  if (pathname.startsWith("/career-center/approvals/companies")) {
    return {
      title: "Thẩm định Doanh nghiệp",
      breadcrumbs: [
        { label: "Thẩm định" },
        { label: "Doanh nghiệp" },
      ],
    };
  }

  if (matchPath("/career-center/approvals/jobs/:jobId", pathname)) {
    return {
      title: "Chi tiết & xét duyệt tin tuyển dụng",
      breadcrumbs: [
        { label: "Duyệt tin", to: "/career-center/approvals/jobs" },
        { label: "Thẩm định tin" },
      ],
      backTo: "/career-center/approvals/jobs",
    };
  }

  if (pathname.startsWith("/career-center/approvals/jobs")) {
    return {
      title: "Duyệt tin tuyển dụng",
      breadcrumbs: [
        { label: "Duyệt tin" },
        { label: "Tin tuyển dụng" },
      ],
    };
  }

  if (
    pathname === "/pending-approval" ||
    pathname === "/employer/verification-status"
  ) {
    return {
      title: "Trạng thái xác thực doanh nghiệp",
      breadcrumbs: [
        { label: "Tài khoản doanh nghiệp" },
        { label: "Xác thực pháp nhân" },
      ],
    };
  }

  const matchedNavItem = navItems.find((item) =>
    pathname.startsWith(item.to),
  );

  return {
    title: matchedNavItem?.label ?? "Trang chủ",
    breadcrumbs: [],
  };
}

/**
 * Danh sách lối tắt điều hướng trong User Account Menu theo từng vai trò.
 */
export function getHeaderAccountLinks(role: UserRole): HeaderAccountLink[] {
  switch (role) {
    case "STUDENT":
      return [
        { label: "Hồ sơ của tôi", to: "/student/profile" },
        { label: "Việc làm đã lưu", to: "/student/saved-jobs" },
      ];
    case "EMPLOYER":
      return [
        { label: "Hồ sơ công ty", to: "/employer/profile" },
        { label: "Trạng thái xác thực", to: "/employer/verification-status" },
      ];
    case "CAREER_CENTER":
      return [
        { label: "Thẩm định doanh nghiệp", to: "/career-center/approvals/companies" },
        { label: "Hồ sơ sinh viên", to: "/career-center/students" },
      ];
    case "SYSTEM_ADMIN":
      return [
        { label: "Quản lý người dùng", to: "/admin/users" },
        { label: "Nhật ký kiểm toán", to: "/admin/audit" },
      ];
  }
}

/**
 * Hook quản lý đóng/mở Popover trên Header (click bên ngoài & phím Escape).
 */
export function useHeaderPopover(): {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  toggle: () => void;
  close: () => void;
  containerRef: RefObject<HTMLDivElement | null>;
} {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleMouseDown = (event: MouseEvent): void => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return {
    isOpen,
    setIsOpen,
    toggle: () => setIsOpen((prev) => !prev),
    close: () => setIsOpen(false),
    containerRef,
  };
}
