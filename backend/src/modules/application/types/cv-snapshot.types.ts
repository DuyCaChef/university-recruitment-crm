/**
 * Contract tối thiểu do Module 02 (StudentService.getOwnedCvForApplication)
 * trả về cho Module 08 — đảm bảo Module 08 không truy vấn trực tiếp bảng student_cvs.
 */
export interface OwnedCvForApplication {
  cvId: string;
  fileId: string;
  storageKey: string;
  originalName: string;
  mimeType: string;
  sizeBytes: bigint | number;
}

/** Input tạo bản CV Snapshot bất biến */
export interface CreateCvSnapshotInput {
  applicationId: string;
  sourceCv: OwnedCvForApplication;
}

/** Metadata snapshot đã được ghi + xác minh SHA-256 trên MinIO, sẵn sàng lưu DB */
export interface PreparedCvSnapshot {
  applicationId: string;
  fileId: string | null;
  fileName: string;
  fileSize: bigint;
  mimeType: string;
  storageKey: string;
  sha256Hash: string;
}

/**
 * DTO công khai trả về client (BR-APP-16):
 * - Tuyệt đối không lộ storageKey nội bộ hoặc fileId gốc.
 * - Ép kiểu sizeBytes từ BigInt sang number để JSON.stringify không lỗi.
 */
export interface CvSnapshotPublicDto {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  checksumSha256: string;
  snapshotAt: Date;
}

/** Kết quả dọn dẹp bù trừ (Saga cleanup) */
export interface SnapshotCleanupResult {
  cleaned: boolean;
  attempts: number;
  lastError?: string;
}

export type SnapshotIntegrityFailureReason =
  'OBJECT_MISSING' | 'SIZE_MISMATCH' | 'CHECKSUM_MISMATCH';

export interface SnapshotIntegrityResult {
  applicationId: string;
  snapshotId: string;
  valid: boolean;
  reason: SnapshotIntegrityFailureReason | null;
  expectedSha256: string;
  actualSha256: string | null;
  expectedSizeBytes: number;
  actualSizeBytes: number | null;
}

export interface SnapshotDownloadUrlResult {
  snapshotId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  checksumSha256: string;
  url: string;
  expiresInSeconds: number;
}
