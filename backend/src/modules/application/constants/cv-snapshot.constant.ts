/** Giới hạn dung lượng tệp CV chuẩn toàn hệ thống (5 MB = 5,242,880 bytes) */
export const MAX_CV_FILE_SIZE_BYTES = 5 * 1024 * 1024;

/** MIME type PDF chuẩn được xác minh từ nội dung thực tế */
export const VERIFIED_PDF_MIME_TYPE = 'application/pdf';

/** Chữ ký nhị phân (Magic Bytes) bắt buộc ở 5 byte đầu của file PDF: "%PDF-" */
export const PDF_MAGIC_BYTES = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d]);

/** Tiền tố lưu trữ CV nguồn của Module 02 (chỉ cho phép đọc từ vùng này) */
export const SOURCE_RESUME_KEY_PREFIX = 'resumes/';

/** Tiền tố lưu trữ CV snapshot độc lập của Module 08 (TASK-S4-02) */
export const CV_SNAPSHOT_KEY_PREFIX = 'snapshots/';

/** Giới hạn độ dài cột file_name VARCHAR(255) */
export const MAX_SNAPSHOT_FILENAME_LENGTH = 255;

export const DEFAULT_SNAPSHOT_FILENAME = 'cv.pdf';

/** Thời hạn mặc định cho Presigned URL tải CV snapshot (15 phút = 900 giây) */
export const DEFAULT_SNAPSHOT_URL_TTL_SECONDS = 900;
export const MIN_SNAPSHOT_URL_TTL_SECONDS = 60;
export const MAX_SNAPSHOT_URL_TTL_SECONDS = 3600;

/** Số lần thử lại và độ trễ backoff khi cleanup object mồ côi */
export const SNAPSHOT_CLEANUP_RETRY_DELAYS_MS = [100, 300] as const;
export const SNAPSHOT_CLEANUP_MAX_ATTEMPTS =
  SNAPSHOT_CLEANUP_RETRY_DELAYS_MS.length + 1;

/** Regex UUID chuẩn (chấp nhận cả UUID v4 thật lẫn UUID fixture trong test) */
export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
