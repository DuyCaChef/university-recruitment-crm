import type { BadgeProps } from "@/components/ui/Badge";
import type {
  CompanyRelationshipStatus,
  DerivedVerificationDisplayState,
  VerificationRequestStatus,
} from "../types";

export interface DerivedStateUiConfig {
  badgeLabel: string;
  badgeVariant: NonNullable<BadgeProps["variant"]>;
  title: string;
  description: string;
  canRecruit: boolean;
}

export const DERIVED_VERIFICATION_UI: Record<
  DerivedVerificationDisplayState,
  DerivedStateUiConfig
> = {
  NOT_SUBMITTED: {
    badgeLabel: "Chưa gửi xét duyệt",
    badgeVariant: "warning",
    title: "Hồ sơ doanh nghiệp chưa gửi xét duyệt",
    description:
      "Bạn có thể cập nhật thông tin pháp nhân và tải lên logo doanh nghiệp. Khi thông tin đã đầy đủ, hãy bấm \"Gửi yêu cầu xét duyệt\" để Trung tâm Hướng nghiệp AGU thẩm định.",
    canRecruit: false,
  },
  PENDING_REVIEW: {
    badgeLabel: "Đang chờ duyệt",
    badgeVariant: "warning",
    title: "Hồ sơ doanh nghiệp đang chờ Career Center thẩm định",
    description:
      "Yêu cầu xét duyệt của doanh nghiệp đã được gửi tới Career Center AGU. Trong thời gian chờ kết quả, hồ sơ tạm khóa chỉnh sửa để bảo đảm tính nhất quán với nội dung đã nộp.",
    canRecruit: false,
  },
  REJECTED: {
    badgeLabel: "Bị từ chối — cần chỉnh sửa",
    badgeVariant: "danger",
    title: "Hồ sơ chưa đạt yêu cầu xác thực",
    description:
      "Career Center đã từ chối yêu cầu xét duyệt hiện tại. Vui lòng xem lý do từ chối bên dưới, cập nhật lại hồ sơ doanh nghiệp và bấm \"Nộp lại hồ sơ\" để được xét duyệt lại.",
    canRecruit: false,
  },
  APPROVED: {
    badgeLabel: "Đã xác minh",
    badgeVariant: "success",
    title: "Doanh nghiệp đã được xác thực",
    description:
      "Hồ sơ pháp nhân của doanh nghiệp đã được Career Center AGU phê duyệt chính thức. Toàn bộ tính năng tạo, gửi duyệt tin tuyển dụng và điều phối ứng viên đã được mở khóa.",
    canRecruit: true,
  },
  SUSPENDED: {
    badgeLabel: "Tạm ngưng",
    badgeVariant: "danger",
    title: "Tài khoản tuyển dụng đang tạm ngưng hoạt động",
    description:
      "Hoạt động tuyển dụng của doanh nghiệp hiện đang bị tạm ngưng theo quy định của Nhà trường. Dữ liệu tuyển dụng trước đây vẫn được bảo toàn; vui lòng liên hệ Career Center AGU để được hỗ trợ.",
    canRecruit: false,
  },
};

export const REQUEST_STATUS_META: Record<
  VerificationRequestStatus,
  { label: string; variant: NonNullable<BadgeProps["variant"]> }
> = {
  PENDING: { label: "Đang chờ duyệt", variant: "warning" },
  APPROVED: { label: "Đã phê duyệt", variant: "success" },
  REJECTED: { label: "Bị từ chối", variant: "danger" },
};

export const RELATIONSHIP_STATUS_LABELS: Record<
  CompanyRelationshipStatus,
  string
> = {
  NEW: "Đối tác mới",
  POTENTIAL: "Tiềm năng",
  ACTIVE_PARTNER: "Đang hợp tác",
  STRATEGIC: "Đối tác chiến lược",
  INACTIVE: "Tạm ngừng hợp tác",
};
