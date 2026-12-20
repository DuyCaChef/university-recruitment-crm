const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const VIETNAM_TIMEZONE = 'Asia/Ho_Chi_Minh';

/**
 * Lấy ngày hiện tại theo múi giờ Asia/Ho_Chi_Minh (UTC+7) dưới dạng "YYYY-MM-DD".
 * Không phụ thuộc múi giờ mặc định UTC của server hoặc PostgreSQL container.
 */
export function getTodayInVietnam(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: VIETNAM_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/**
 * Kiểm tra chuỗi ngày có đúng định dạng "YYYY-MM-DD" và tồn tại thật trên lịch (chặn 2026-02-30).
 */
export function isValidDateOnlyString(value: string): boolean {
  if (!DATE_ONLY_REGEX.test(value)) return false;

  const [year, month, day] = value.split('-').map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day));

  return (
    utcDate.getUTCFullYear() === year &&
    utcDate.getUTCMonth() === month - 1 &&
    utcDate.getUTCDate() === day
  );
}

/**
 * Chuyển chuỗi "YYYY-MM-DD" thành đối tượng Date tại mốc 00:00:00.000Z cho cột @db.Date.
 */
export function parseDateOnlyToUtc(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

/**
 * Chuẩn hóa giá trị Date từ cột @db.Date về chuỗi "YYYY-MM-DD" (hoặc null).
 */
export function formatDateOnly(date: Date | null): string | null {
  if (!date) return null;
  return date.toISOString().slice(0, 10); // YYYY-MM-DD
}

/**
 * Kiểm tra tin tuyển dụng đã quá hạn nộp hồ sơ hay chưa theo múi giờ Asia/Ho_Chi_Minh (UTC+7).
 * Quy ước: deadline IS NULL -> không bao giờ hết hạn; deadline < today_vn -> đã hết hạn
 * (tin có deadline === today_vn vẫn còn hiệu lực đến hết 23:59:59 giờ Việt Nam).
 */
export function isJobDeadlineExpired(
  deadline: Date | null,
  todayVn: string = getTodayInVietnam(),
): boolean {
  const deadlineStr = formatDateOnly(deadline);
  if (deadlineStr === null) return false; // không bao giờ hết hạn
  return deadlineStr < todayVn;
}
