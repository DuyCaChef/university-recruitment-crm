import axios from "axios";
import { useEffect, type ReactElement } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { getCurrentUser } from "../api/authApi";
import { getDefaultRouteByRole } from "../utils/authSession";
import type { ApiErrorPayload, AuthUser, UserRole } from "../types";
import type { CurrentUser } from "@/shared/types/common.types";

const extractUserRoles = (
  user: CurrentUser | Partial<AuthUser>,
): UserRole[] | undefined => {
  if ("roles" in user && Array.isArray(user.roles) && user.roles.length > 0) {
    return user.roles;
  }
  if ("role" in user && user.role) {
    return [user.role];
  }
  return undefined;
};

/**
 * AuthCallbackPage — Hoàn tất Google SSO và nạp ngữ cảnh người dùng.
 *
 * Luồng: nhận token → lưu access_token → GET /auth/current-user → lưu user_info
 * → điều hướng theo vai trò người dùng.
 */
const getAuthErrorCode = (error: unknown): string => {
  if (axios.isAxiosError<ApiErrorPayload>(error)) {
    const responseData = error.response?.data;
    if (responseData?.errorCode) {
      return responseData.errorCode;
    }

    if (error.response?.status === 403) {
      return "FORBIDDEN";
    }
    if (error.response?.status === 401) {
      return "UNAUTHORIZED";
    }
  }

  return "NETWORK_ERROR";
};

const getErrorRedirect = (errorCode: string): string => {
  if (errorCode === "STUDENT_MASTER_NOT_FOUND") {
    return "/unauthorized";
  }

  if (errorCode === "STUDENT_SUSPENDED" || errorCode === "STUDENT_SUPPEND") {
    return "/forbidden";
  }

  return `/login?error=${encodeURIComponent(errorCode)}`;
};

export default function AuthCallbackPage(): ReactElement {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  useEffect(() => {
    // Cho phép xem trước giao diện loading khi mở /auth/callback?preview=1
    if (searchParams.get("preview") === "1") {
      return;
    }

    const token = searchParams.get("token");
    const callbackErrorCode = searchParams.get("error");
    let isActive = true;

    const completeAuthentication = async (): Promise<void> => {
      if (!token) {
        navigate(getErrorRedirect(callbackErrorCode ?? "UNAUTHORIZED"), {
          replace: true,
        });
        return;
      }

      localStorage.setItem("access_token", token);

      try {
        const currentUser = await getCurrentUser();
        if (!isActive) {
          return;
        }

        localStorage.setItem("user_info", JSON.stringify(currentUser));
        navigate(getDefaultRouteByRole(extractUserRoles(currentUser)), {
          replace: true,
        });
      } catch (error: unknown) {
        localStorage.removeItem("access_token");
        localStorage.removeItem("user_info");

        if (isActive) {
          navigate(getErrorRedirect(getAuthErrorCode(error)), {
            replace: true,
          });
        }
      }
    };

    void completeAuthentication();

    return () => {
      isActive = false;
    };
  }, [searchParams, navigate]);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-8">
      <main
        className="w-full max-w-md p-6 text-center md:p-8"
        aria-live="polite"
      >
        <BrandLogo variant="mark" size="xl" animated className="scale-150" />

        <h1 className="mt-4 text-h1 text-brand-text">
          Đang xác thực tài khoản <span className="text-sand-ink">AGU</span>
        </h1>
        <p className="mt-2 text-body text-ink-2">
          Đang nạp thông tin người dùng và chuẩn bị không gian làm việc của bạn.
        </p>
        <p className="mt-4 text-caption text-ink-3">
          Vui lòng không đóng cửa sổ này
        </p>
      </main>
    </div>
  );
}
