import { z } from "zod";

/** Khớp VN_PHONE_REGEX ở Backend (backend/src/common/constants/validation.constants.ts) */
export const VN_PHONE_REGEX = /^(?:(?:03|05|07|08|09)\d{8}|02\d{9})$/;

/** Mã số thuế doanh nghiệp Việt Nam: 10 số hoặc 10 số + "-xxx" hoặc 13 số */
export const VN_TAX_CODE_REGEX = /^(?:\d{10}(?:-\d{3})?|\d{13})$/;

export const ALLOWED_COMPANY_LOGO_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export const MAX_COMPANY_LOGO_BYTES = 5 * 1024 * 1024; // 5MB

export const COMPANY_SIZE_OPTIONS = [
  "1-10 nhân viên",
  "11-50 nhân viên",
  "51-200 nhân viên",
  "201-500 nhân viên",
  "Trên 500 nhân viên",
] as const;

export const companyProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Tên doanh nghiệp phải có ít nhất 2 ký tự.")
    .max(200, "Tên doanh nghiệp không được vượt quá 200 ký tự."),
  email: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập email liên hệ chính thức của doanh nghiệp.")
    .max(255, "Email doanh nghiệp không được vượt quá 255 ký tự.")
    .email("Email doanh nghiệp không đúng định dạng."),
  taxCode: z
    .string()
    .trim()
    .max(50, "Mã số thuế không được vượt quá 50 ký tự.")
    .refine(
      (val) => val === "" || VN_TAX_CODE_REGEX.test(val.replace(/\s+/g, "")),
      "Mã số thuế không hợp lệ (gồm 10 hoặc 13 chữ số, VD: 1600123456).",
    ),
  phone: z
    .string()
    .trim()
    .max(30, "Số điện thoại không được vượt quá 30 ký tự.")
    .refine(
      (val) => val === "" || VN_PHONE_REGEX.test(val.replace(/[\s.-]/g, "")),
      "Số điện thoại không hợp lệ (10 số di động đầu 03/05/07/08/09 hoặc 11 số cố định đầu 02).",
    ),
  website: z
    .string()
    .trim()
    .max(500, "Website không được vượt quá 500 ký tự.")
    .refine((val) => {
      if (val === "") return true;
      try {
        const normalized = /^https?:\/\//i.test(val) ? val : `https://${val}`;
        const parsed = new URL(normalized);
        return (
          (parsed.protocol === "http:" || parsed.protocol === "https:") &&
          parsed.hostname.includes(".")
        );
      } catch {
        return false;
      }
    }, "Website không hợp lệ (VD: https://doanhnghiep.vn)."),
  address: z
    .string()
    .trim()
    .max(500, "Địa chỉ không được vượt quá 500 ký tự."),
  industry: z
    .string()
    .trim()
    .max(100, "Lĩnh vực hoạt động không được vượt quá 100 ký tự."),
  companySize: z
    .string()
    .trim()
    .max(50, "Quy mô nhân sự không được vượt quá 50 ký tự."),
  description: z
    .string()
    .trim()
    .max(1000, "Mô tả doanh nghiệp không được vượt quá 1000 ký tự."),
});

export type CompanyProfileFormValues = z.infer<typeof companyProfileSchema>;

export const rejectCompanySchema = z.object({
  rejectionReason: z
    .string()
    .trim()
    .min(1, "Bắt buộc nhập lý do từ chối hồ sơ doanh nghiệp.")
    .max(2000, "Lý do từ chối không được vượt quá 2000 ký tự."),
});

export type RejectCompanyFormValues = z.infer<typeof rejectCompanySchema>;
