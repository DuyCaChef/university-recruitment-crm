import { z } from "zod";
import { VN_PHONE_REGEX } from "./companyProfile.schema";

/** Khớp CreateCompanyContactDto / UpdateCompanyContactDto ở backend */
export const companyContactSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Họ và tên phải có ít nhất 2 ký tự.")
    .max(150, "Họ và tên không được vượt quá 150 ký tự."),
  email: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập email người liên hệ.")
    .max(255, "Email không được vượt quá 255 ký tự.")
    .email("Email không đúng định dạng."),
  phone: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || VN_PHONE_REGEX.test(v.replace(/[\s.-]/g, "")),
      "Số điện thoại không hợp lệ (10 số di động hoặc 11 số cố định).",
    ),
  position: z
    .string()
    .trim()
    .max(100, "Chức vụ không được vượt quá 100 ký tự."),
  isPrimary: z.boolean(),
});

export type CompanyContactFormValues = z.infer<typeof companyContactSchema>;
