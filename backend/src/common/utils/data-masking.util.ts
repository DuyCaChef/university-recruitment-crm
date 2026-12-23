/*
 * TIỆN ÍCH CHE MỜ DỮ LIỆU NHƯ EMAIL, SĐT, SỐ CMND/CCCD, SỐ THẺ NGÂN HÀNG
 */
import { VN_PHONE_REGEX } from '../constants/validation.constants';

// Tìm email nằm lẫn trong văn bản tự do (bio, mô tả kinh nghiệm/dự án)
const EMAIL_IN_TEXT_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;

// Tìm ứng viên số điện thoại VN (0..., +84..., 84...) kèm dấu cách/chấm/gạch ngang
// Lookbehind/lookahead tránh cắt nhầm số nằm trong mã hash dài hoặc chuỗi ID
const VN_PHONE_IN_TEXT_REGEX =
  /(?<![0-9A-Za-z_])(?:\+84|84|0)(?:[ .-]{0,2}\d){9,10}(?![0-9A-Za-z_])/g;

// Tìm chuỗi 12 chữ số bắt đầu bằng 0 (nghi ngờ số CCCD Việt Nam bị gõ nhầm vào mô tả)
const VN_CCCD_IN_TEXT_REGEX = /(?<![0-9A-Za-z_])0\d{11}(?![0-9A-Za-z_])/g;

/**
 * Che mờ địa chỉ email (đồng bộ quy ước với CompanyService.maskEmailAddress).
 * Ví dụ: "an_dth235632@student.agu.edu.vn" -> "an***@student.agu.edu.vn"
 */
export function maskEmailAddress(email: string): string {
  const trimmed = email.trim();
  const atIndex = trimmed.indexOf('@');

  if (atIndex <= 0 || atIndex === trimmed.length - 10) {
    return '***';
  }

  const localPart = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  const visiblePrefix =
    localPart.length <= 2 ? localPart.slice(0, 1) : localPart.slice(0, 2);

  return `${visiblePrefix}***@${domain}`;
}

/**
 * Quy đổi ứng viên số điện thoại (+84 / 84 / có dấu phân cách) về dạng nội địa 0...
 * để đối soát lại bằng VN_PHONE_REGEX dùng chung của toàn dự án.
 */
function normalizeCandidateToLocalVnPhone(raw: string): string {
  const compact = raw.replace(/[ .-]+/g, '');
  if (compact.startsWith('+84')) {
    return `0${compact.slice(3)}`;
  }
  if (compact.startsWith('84') && compact.length >= 11) {
    return `0${compact.slice(2)}`;
  }
  return compact;
}

/**
 * Che mờ số điện thoại Việt Nam, giữ tối đa tiền tố và 3 số cuối.
 * Ví dụ: "0912345678" -> "091****678", "+84 912 345 678" -> "+84****678"
 */
export function maskPhoneNumber(phone: string): string {
  const compact = phone.replace(/[ .-]+/g, '');
  if (compact.length < 7) {
    return '****';
  }
  if (compact.startsWith('+84')) {
    return `+84****${compact.slice(-3)}`;
  }
  if (compact.startsWith('84') && compact.length >= 11) {
    return `84****${compact.slice(-3)}`;
  }
  return `${compact.slice(0, 3)}****${compact.slice(-3)}`;
}

/**
 * Che mờ chuỗi nghi là số CCCD 12 số: "089203001234" -> "089******234"
 */
export function maskCitizenId(citizenId: string): string {
  const compact = citizenId.trim();
  if (compact.length < 6) {
    return '******';
  }
  return `${compact.slice(0, 3)}******${compact.slice(-3)}`;
}

/**
 * Quét và che mờ PII nhạy cảm (email, SĐT Việt Nam, CCCD 12 số)
 * nếu sinh viên lỡ nhập vào các trường văn bản tự do (bio, mô tả kinh nghiệm/dự án).
 */
export function maskPiiInFreeText(
  text: string | null | undefined,
): string | null {
  if (text == null || text == undefined) {
    return null;
  }

  return text
    .replace(EMAIL_IN_TEXT_REGEX, (match) => maskEmailAddress(match))
    .replace(VN_PHONE_IN_TEXT_REGEX, (match) => {
      const normalizedLocal = normalizeCandidateToLocalVnPhone(match);
      if (!VN_PHONE_REGEX.test(normalizedLocal)) {
        return match; // Không phải số điện thoại VN hợp lệ, giữ nguyên
      }
      return maskPhoneNumber(match);
    })
    .replace(VN_CCCD_IN_TEXT_REGEX, (match) => maskCitizenId(match));
}
