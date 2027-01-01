import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { ApplicationCvSnapshot, Prisma } from '@prisma/client';
import { createHash } from 'crypto';
import {
  StorageObjectTooLargeError,
  StorageService,
} from '../../../infrastructure/storage/storage.service';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import {
  CV_SNAPSHOT_KEY_PREFIX,
  DEFAULT_SNAPSHOT_URL_TTL_SECONDS,
  MAX_CV_FILE_SIZE_BYTES,
  MAX_SNAPSHOT_URL_TTL_SECONDS,
  MIN_SNAPSHOT_URL_TTL_SECONDS,
  PDF_MAGIC_BYTES,
  SNAPSHOT_CLEANUP_MAX_ATTEMPTS,
  SNAPSHOT_CLEANUP_RETRY_DELAYS_MS,
  SOURCE_RESUME_KEY_PREFIX,
  UUID_REGEX,
  VERIFIED_PDF_MIME_TYPE,
} from '../constants/cv-snapshot.constant';
import {
  CreateCvSnapshotInput,
  CvSnapshotPublicDto,
  PreparedCvSnapshot,
  SnapshotCleanupResult,
  SnapshotDownloadUrlResult,
  SnapshotIntegrityResult,
} from '../types/cv-snapshot.types';
import {
  buildContentDispositionHeader,
  sanitizeSnapshotFilename,
} from '../utils/snapshot-filename.util';

@Injectable()
export class ApplicationCvSnapshotService {
  private readonly logger = new Logger(ApplicationCvSnapshotService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService: StorageService,
  ) {}

  /**
   * Sinh object key độc lập cho CV snapshot bên trong bucket agu-crm-storage.
   * Khớp đặc tả TASK-S4-02: agu-crm-storage/snapshots/{appId}.pdf
   */
  buildSnapshotStorageKey(applicationId: string): string {
    this.assertValidUuid(applicationId, 'applicationId');
    return `${CV_SNAPSHOT_KEY_PREFIX}${applicationId}.pdf`;
  }

  /**
   * Tính mã băm SHA-256 dạng chuỗi 64 ký tự hex viết thường (khớp CHECK constraint DB).
   */
  computeSha256Hex(buffer: Buffer): string {
    return createHash('sha256').update(buffer).digest('hex');
  }

  /**
   * BƯỚC 1 TRONG LUỒNG APPLY (TASK-S4-03):
   * Đọc CV nguồn -> kiểm tra kích thước & Magic Bytes (%PDF-) -> tính SHA-256
   * -> chặn ghi đè key đích -> upload sang snapshots/{appId}.pdf
   * -> stream đọc lại để xác minh checksum trên MinIO.
   *
   * Nếu bước đọc lại xác minh thất bại, tự động chạy cleanup bù trừ và ném lỗi.
   */
  async prepareAndStoreSnapshot(
    input: CreateCvSnapshotInput,
  ): Promise<PreparedCvSnapshot> {
    const { applicationId, sourceCv } = input;
    const bucket = this.storageService.getDefaultBucket();

    const snapshotStorageKey = this.buildSnapshotStorageKey(applicationId);
    this.assertSafeSourceResumeKey(sourceCv.storageKey);

    // 1. Xác minh object CV nguồn tồn tại và kiểm tra dung lượng sơ bộ
    const sourceStat = await this.getStatOrThrowInfra(
      bucket,
      sourceCv.storageKey,
      'Không thể kiểm tra tệp CV nguồn trên kho lưu trữ.',
    );

    if (!sourceStat) {
      throw new NotFoundException(
        'Tệp CV nguồn không còn tồn tại trên kho lưu trữ.',
      );
    }

    this.assertValidCvSize(sourceStat.size);

    // 2. Tải nội dung CV nguồn với giới hạn cứng 5MB chống tràn RAM
    const sourceBuffer = await this.readSourceBuffer(
      bucket,
      sourceCv.storageKey,
    );

    this.assertValidCvSize(sourceBuffer.length);

    // Đối chiếu nhẹ với metadata DB (nếu lệch thì ghi cảnh báo, ưu tiên byte thực tế)
    if (
      sourceCv.sizeBytes !== undefined &&
      BigInt(sourceBuffer.length) !== BigInt(sourceCv.sizeBytes)
    ) {
      this.logger.warn(
        `Phát hiện lệch dung lượng metadata CV nguồn (applicationId=${applicationId}, dbBytes=${sourceCv.sizeBytes.toString()}, actualBytes=${sourceBuffer.length}).`,
      );
    }

    // 3. Xác minh nội dung thực tế là PDF bằng Magic Bytes (%PDF-)
    if (!this.hasPdfMagicBytes(sourceBuffer)) {
      throw new UnsupportedMediaTypeException(
        'Nội dung tệp CV nguồn không phải định dạng PDF hợp lệ.',
      );
    }

    // 4. Tính hash SHA-256 trên byte nguồn và làm sạch tên file gốc
    const sha256Hash = this.computeSha256Hex(sourceBuffer);
    const safeFileName = sanitizeSnapshotFilename(sourceCv.originalName);

    // 5. Bảo vệ tính bất biến: cấm ghi đè nếu object snapshot đã tồn tại
    const existingSnapshotObj = await this.getStatOrThrowInfra(
      bucket,
      snapshotStorageKey,
      'Không thể kiểm tra trạng thái CV snapshot đích.',
    );

    if (existingSnapshotObj) {
      throw new ConflictException(
        'CV Snapshot cho đơn ứng tuyển này đã tồn tại và không thể ghi đè.',
      );
    }

    // 6. Ghi bản sao độc lập sang agu-crm-storage/snapshots/{appId}.pdf
    try {
      await this.storageService.uploadFile(
        bucket,
        snapshotStorageKey,
        sourceBuffer,
        VERIFIED_PDF_MIME_TYPE,
        {
          'Cache-Control': 'private, no-store',
          'X-Amz-Meta-Sha256': sha256Hash,
          'X-Amz-Meta-Application-Id': applicationId,
        },
      );
    } catch (error) {
      this.logger.error(
        `Lỗi ghi CV snapshot lên MinIO (applicationId=${applicationId}): ${this.formatError(error)}`,
      );
      // Cleanup an toàn phòng trường hợp request timeout nhưng MinIO đã ghi xong
      await this.cleanupOrphanSnapshot(
        { applicationId, storageKey: snapshotStorageKey },
        'UPLOAD_ERROR',
      );
      throw new InternalServerErrorException(
        'Không thể tạo bản sao lưu CV tại thời điểm này. Vui lòng thử lại.',
      );
    }

    // 7. Đọc lại từ MinIO bằng stream hash để xác minh tính toàn vẹn sau khi ghi (TC-APP-041)
    let verification: { sizeBytes: number; sha256Hash: string };
    try {
      verification = await this.storageService.getFileSha256AndSize(
        bucket,
        snapshotStorageKey,
        MAX_CV_FILE_SIZE_BYTES,
      );
    } catch (error) {
      this.logger.error(
        `[SNAPSHOT_VERIFY_READ_FAILED] applicationId=${applicationId}: ${this.formatError(error)}`,
      );
      await this.cleanupOrphanSnapshot(
        { applicationId, storageKey: snapshotStorageKey },
        'VERIFY_READ_FAILED',
      );
      throw new InternalServerErrorException(
        'Không thể xác minh tính toàn vẹn của CV snapshot vừa tạo.',
      );
    }

    if (
      verification.sizeBytes !== sourceBuffer.length ||
      verification.sha256Hash !== sha256Hash
    ) {
      this.logger.error(
        `[SNAPSHOT_CHECKSUM_MISMATCH] applicationId=${applicationId}, expectedSize=${sourceBuffer.length}, actualSize=${verification.sizeBytes}, expectedHash=${sha256Hash}, actualHash=${verification.sha256Hash}`,
      );
      await this.cleanupOrphanSnapshot(
        { applicationId, storageKey: snapshotStorageKey },
        'CHECKSUM_MISMATCH',
      );
      throw new InternalServerErrorException(
        'Xác minh tính toàn vẹn CV snapshot thất bại. Vui lòng nộp đơn lại.',
      );
    }

    return {
      applicationId,
      fileId: sourceCv.fileId ?? null,
      fileName: safeFileName,
      fileSize: BigInt(sourceBuffer.length),
      mimeType: VERIFIED_PDF_MIME_TYPE,
      storageKey: snapshotStorageKey,
      sha256Hash,
    };
  }

  /**
   * BƯỚC 2 TRONG PRISMA $TRANSACTION (TASK-S4-03):
   * Lưu metadata bất biến vào bảng application_cv_snapshots sau khi
   * tx.application.create({ id: applicationId, ... }) đã chạy trong cùng transaction.
   * Không truyền snapshotAt để PostgreSQL tự đóng dấu giờ chuẩn DB.
   */
  async persistSnapshotMetadata(
    tx: Prisma.TransactionClient,
    prepared: PreparedCvSnapshot,
  ): Promise<ApplicationCvSnapshot> {
    return await tx.applicationCvSnapshot.create({
      data: {
        applicationId: prepared.applicationId,
        fileId: prepared.fileId,
        fileName: prepared.fileName,
        fileSize: prepared.fileSize,
        mimeType: prepared.mimeType,
        storageKey: prepared.storageKey,
        sha256Hash: prepared.sha256Hash,
      },
    });
  }

  /**
   * BƯỚC BÙ TRỪ (SAGA CLEANUP — TC-APP-011 & TC-APP-037):
   * Xóa object snapshot mồ côi trên MinIO nếu DB transaction rollback hoặc verify lỗi.
   * Thử lại tối đa 3 lần với backoff ngắn; nếu vẫn thất bại sẽ ghi log ERROR
   * cấu trúc rõ ràng và trả cleaned: false (không bao giờ nuốt lỗi).
   */
  async cleanupOrphanSnapshot(
    target: Pick<PreparedCvSnapshot, 'applicationId' | 'storageKey'>,
    reason: string,
  ): Promise<SnapshotCleanupResult> {
    const bucket = this.storageService.getDefaultBucket();
    let lastError: string | undefined;

    for (let attempt = 1; attempt <= SNAPSHOT_CLEANUP_MAX_ATTEMPTS; attempt++) {
      try {
        const removed = await this.storageService.deleteFile(
          bucket,
          target.storageKey,
        );
        if (removed) {
          this.logger.warn(
            `Đã cleanup CV snapshot mồ côi (applicationId=${target.applicationId}, reason=${reason}, attempt=${attempt}).`,
          );
          return { cleaned: true, attempts: attempt };
        }
        lastError = 'deleteFile returned false';
      } catch (error) {
        lastError = this.formatError(error);
      }

      if (attempt < SNAPSHOT_CLEANUP_MAX_ATTEMPTS) {
        const delayMs = SNAPSHOT_CLEANUP_RETRY_DELAYS_MS[attempt - 1];
        await this.sleep(delayMs);
      }
    }

    this.logger.error(
      `[SNAPSHOT_CLEANUP_FAILED] Cần dọn thủ công/job đối soát: bucket=${bucket}, storageKey=${target.storageKey}, applicationId=${target.applicationId}, reason=${reason}, attempts=${SNAPSHOT_CLEANUP_MAX_ATTEMPTS}, lastError=${lastError}`,
    );

    return {
      cleaned: false,
      attempts: SNAPSHOT_CLEANUP_MAX_ATTEMPTS,
      lastError,
    };
  }

  /**
   * Kiểm chứng tính toàn vẹn của CV snapshot đã lưu (dùng cho audit,
   * đối soát định kỳ hoặc Integration Test chứng minh bất biến).
   */
  async verifySnapshotIntegrity(
    applicationId: string,
  ): Promise<SnapshotIntegrityResult> {
    this.assertValidUuid(applicationId, 'applicationId');

    const snapshot = await this.prisma.applicationCvSnapshot.findUnique({
      where: { applicationId },
    });

    if (!snapshot) {
      throw new NotFoundException(
        'Không tìm thấy bản CV snapshot cho đơn ứng tuyển này.',
      );
    }

    const bucket = this.storageService.getDefaultBucket();
    const expectedSizeBytes = Number(snapshot.fileSize);
    const stat = await this.getStatOrThrowInfra(
      bucket,
      snapshot.storageKey,
      'Không thể kiểm tra tệp CV snapshot trên kho lưu trữ.',
    );

    if (!stat) {
      return {
        applicationId,
        snapshotId: snapshot.id,
        valid: false,
        reason: 'OBJECT_MISSING',
        expectedSha256: snapshot.sha256Hash,
        actualSha256: null,
        expectedSizeBytes,
        actualSizeBytes: null,
      };
    }

    if (BigInt(stat.size) !== snapshot.fileSize) {
      return {
        applicationId,
        snapshotId: snapshot.id,
        valid: false,
        reason: 'SIZE_MISMATCH',
        expectedSha256: snapshot.sha256Hash,
        actualSha256: null,
        expectedSizeBytes,
        actualSizeBytes: stat.size,
      };
    }

    try {
      const actual = await this.storageService.getFileSha256AndSize(
        bucket,
        snapshot.storageKey,
        MAX_CV_FILE_SIZE_BYTES,
      );

      if (actual.sizeBytes !== expectedSizeBytes) {
        return {
          applicationId,
          snapshotId: snapshot.id,
          valid: false,
          reason: 'SIZE_MISMATCH',
          expectedSha256: snapshot.sha256Hash,
          actualSha256: actual.sha256Hash,
          expectedSizeBytes,
          actualSizeBytes: actual.sizeBytes,
        };
      }

      const isHashValid =
        actual.sha256Hash.toLowerCase() === snapshot.sha256Hash.toLowerCase();

      return {
        applicationId,
        snapshotId: snapshot.id,
        valid: isHashValid,
        reason: isHashValid ? null : 'CHECKSUM_MISMATCH',
        expectedSha256: snapshot.sha256Hash,
        actualSha256: actual.sha256Hash,
        expectedSizeBytes,
        actualSizeBytes: actual.sizeBytes,
      };
    } catch (error) {
      if (error instanceof StorageObjectTooLargeError) {
        return {
          applicationId,
          snapshotId: snapshot.id,
          valid: false,
          reason: 'SIZE_MISMATCH',
          expectedSha256: snapshot.sha256Hash,
          actualSha256: null,
          expectedSizeBytes,
          actualSizeBytes: null,
        };
      }
      throw new InternalServerErrorException(
        'Không thể đối chiếu mã băm CV snapshot.',
      );
    }
  }

  /**
   * Cấp Presigned URL tạm thời để xem/tải CV snapshot.
   * LƯU Ý BẢO MẬT (SEC-APP-02..06): Caller BẮT BUỘC đã xác minh RBAC & Ownership
   * trước khi gọi hàm này. Không ghi presigned URL vào log (SEC-APP-09).
   */
  async getSnapshotDownloadUrl(
    applicationId: string,
    mode: 'attachment' | 'inline' = 'attachment',
  ): Promise<SnapshotDownloadUrlResult> {
    this.assertValidUuid(applicationId, 'applicationId');

    const snapshot = await this.prisma.applicationCvSnapshot.findUnique({
      where: { applicationId },
    });

    if (!snapshot) {
      throw new NotFoundException(
        'Không tìm thấy bản CV snapshot cho đơn ứng tuyển này.',
      );
    }

    const bucket = this.storageService.getDefaultBucket();
    const stat = await this.getStatOrThrowInfra(
      bucket,
      snapshot.storageKey,
      'Không thể truy xuất tệp CV snapshot từ kho lưu trữ.',
    );

    if (!stat) {
      // Tuyệt đối không fallback sang file CV gốc (BR-APP-14)
      this.logger.error(
        `[SNAPSHOT_OBJECT_MISSING] applicationId=${applicationId}, snapshotId=${snapshot.id}`,
      );
      throw new InternalServerErrorException(
        'Không tìm thấy tệp CV snapshot đã lưu trữ. Vui lòng liên hệ quản trị viên.',
      );
    }

    const expiresInSeconds = this.resolvePresignedUrlTtlSeconds();
    const contentDisposition = buildContentDispositionHeader(
      snapshot.fileName,
      mode,
    );

    const url = await this.storageService.getFileUrl(
      bucket,
      snapshot.storageKey,
      expiresInSeconds,
      {
        'response-content-disposition': contentDisposition,
        'response-content-type': snapshot.mimeType,
      },
    );

    return {
      snapshotId: snapshot.id,
      fileName: snapshot.fileName,
      mimeType: snapshot.mimeType,
      sizeBytes: Number(snapshot.fileSize),
      checksumSha256: snapshot.sha256Hash,
      url,
      expiresInSeconds,
    };
  }

  /**
   * Chuyển entity DB sang DTO an toàn cho API response (không lộ storageKey/fileId,
   * chuyển đổi BigInt sang number).
   */
  toPublicDto(snapshot: ApplicationCvSnapshot): CvSnapshotPublicDto {
    return {
      id: snapshot.id,
      fileName: snapshot.fileName,
      mimeType: snapshot.mimeType,
      sizeBytes: Number(snapshot.fileSize),
      checksumSha256: snapshot.sha256Hash,
      snapshotAt: snapshot.snapshotAt,
    };
  }

  // =========================================================================
  // PRIVATE HELPERS
  // =========================================================================

  private assertValidUuid(value: string, fieldName: string): void {
    if (!UUID_REGEX.test(value)) {
      throw new BadRequestException(`${fieldName} không đúng định dạng UUID.`);
    }
  }

  private assertSafeSourceResumeKey(storageKey: string): void {
    const isInvalid =
      !storageKey ||
      storageKey.startsWith('/') ||
      storageKey.includes('..') ||
      storageKey.includes('\\') ||
      storageKey.includes('\0') ||
      !storageKey.startsWith(SOURCE_RESUME_KEY_PREFIX);

    if (isInvalid) {
      throw new BadRequestException('Đường dẫn tệp CV nguồn không hợp lệ.');
    }
  }

  private assertValidCvSize(sizeBytes: number): void {
    if (sizeBytes <= 0) {
      throw new BadRequestException('Tệp CV nguồn rỗng hoặc không hợp lệ.');
    }
    if (sizeBytes > MAX_CV_FILE_SIZE_BYTES) {
      throw new PayloadTooLargeException(
        'Tệp CV nguồn vượt quá giới hạn dung lượng 5MB.',
      );
    }
  }

  private hasPdfMagicBytes(buffer: Buffer): boolean {
    if (buffer.length < PDF_MAGIC_BYTES.length) {
      return false;
    }
    return buffer.subarray(0, PDF_MAGIC_BYTES.length).equals(PDF_MAGIC_BYTES);
  }

  private async getStatOrThrowInfra(
    bucket: string,
    key: string,
    errorMessage: string,
  ) {
    try {
      return await this.storageService.getFileStat(bucket, key);
    } catch (error) {
      this.logger.error(
        `Lỗi statObject MinIO (bucket=${bucket}): ${this.formatError(error)}`,
      );
      throw new InternalServerErrorException(errorMessage);
    }
  }

  private async readSourceBuffer(
    bucket: string,
    sourceKey: string,
  ): Promise<Buffer> {
    try {
      return await this.storageService.getFileBuffer(
        bucket,
        sourceKey,
        MAX_CV_FILE_SIZE_BYTES,
      );
    } catch (error) {
      if (error instanceof StorageObjectTooLargeError) {
        throw new PayloadTooLargeException(
          'Tệp CV nguồn vượt quá giới hạn dung lượng 5MB.',
        );
      }
      if (this.storageService.isObjectNotFoundError(error)) {
        throw new NotFoundException(
          'Tệp CV nguồn không còn tồn tại trên kho lưu trữ.',
        );
      }
      this.logger.error(
        `Lỗi đọc tệp CV nguồn từ MinIO: ${this.formatError(error)}`,
      );
      throw new InternalServerErrorException(
        'Không thể đọc tệp CV nguồn từ kho lưu trữ.',
      );
    }
  }

  private resolvePresignedUrlTtlSeconds(): number {
    const raw = process.env.MINIO_SNAPSHOT_URL_TTL_SECONDS;
    if (!raw) {
      return DEFAULT_SNAPSHOT_URL_TTL_SECONDS;
    }
    const parsed = Number.parseInt(raw, 10);
    if (Number.isNaN(parsed)) {
      return DEFAULT_SNAPSHOT_URL_TTL_SECONDS;
    }
    return Math.min(
      Math.max(parsed, MIN_SNAPSHOT_URL_TTL_SECONDS),
      MAX_SNAPSHOT_URL_TTL_SECONDS,
    );
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private formatError(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
