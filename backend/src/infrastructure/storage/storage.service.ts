import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { createHash } from 'crypto';
import * as Minio from 'minio';

// Định nghĩa kiểu dữ liệu trả về khi lấy thông tin object storage
export interface StorageObjectStat {
  size: number;
  etag: string | null;
  contentType: string | null;
  lastModified: Date;
}

// Lỗi khi tải lên object storage vượt quá giới hạn kích thước cho phép
export class StorageObjectTooLargeError extends Error {
  constructor(
    public readonly bucket: string,
    public readonly key: string,
    public readonly maxBytes: number,
  ) {
    super(`Object vượt quá giới hạn dung lượng cho phép (${maxBytes} bytes).`);
    this.name = 'StorageObjectTooLargeError';
  }
}

@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private minioClient: Minio.Client;
  private readonly defaultBucket =
    process.env.MINIO_DEFAULT_BUCKET || 'agu-crm-storage';

  constructor() {
    this.minioClient = new Minio.Client({
      endPoint: process.env.MINIO_ENDPOINT || 'localhost',
      port: parseInt(process.env.MINIO_PORT || '9000', 10),
      useSSL: process.env.MINIO_USE_SSL === 'true',
      accessKey: process.env.MINIO_ACCESS_KEY || 'minioadmin',
      secretKey: process.env.MINIO_SECRET_KEY || 'minioadmin',
    });
  }

  // Lấy tên bucket mặc định từ cấu hình hệ thống
  getDefaultBucket(): string {
    return this.defaultBucket;
  }

  // Tự động kiểm tra và khởi tạo bucket mặc định khi NestJS boot
  async onModuleInit(): Promise<void> {
    try {
      const exists = await this.minioClient.bucketExists(this.defaultBucket);
      if (!exists) {
        await this.minioClient.makeBucket(this.defaultBucket, 'us-east-1');
        this.logger.log(
          `Bucket '${this.defaultBucket}' chưa có, đã tự động khởi tạo thành công!`,
        );
      }
      await this.enforcePrivatePolicy(this.defaultBucket);
      this.logger.log(
        `MinIO Client đã kết nối. Bucket '${this.defaultBucket}' sẵn sàng và ở chế độ private.`,
      );
    } catch (error) {
      this.logger.error(
        `Lỗi khi khởi tạo bucket MinIO '${this.defaultBucket}':`,
        error,
      );
      throw error;
    }
  }

  /**
   * Kiểm tra helper nhận diện lỗi "object không tồn tại" từ MinIO SDK.
   * Phân biệt rõ 404 (NotFound/NoSuchKey) với lỗi mạng/quyền truy cập.
   */
  isObjectNotFoundError(error: unknown): boolean {
    if (!error || typeof error !== 'object') {
      return false;
    }
    const code = (error as { code?: unknown }).code;
    return code === 'NotFound' || code === 'NoSuchKey';
  }

  // Đặt bucket ở chế độ private (không public), để chỉ có thể truy cập thông qua Presigned URL
  private async enforcePrivatePolicy(bucket: string): Promise<void> {
    await this.minioClient.setBucketPolicy(
      bucket,
      JSON.stringify({
        Version: '2012-10-17',
        Statement: [],
      }),
    );
  }

  /**
   * Tải tệp tin lên MinIO bucket
   * @param bucket Tên bucket (mặc định lấy từ cấu hình hệ thống)
   * @param key Đường dẫn object storage (storage_key)
   * @param buffer Nội dung nhị phân của tệp
   * @param mimeType Định dạng MIME đã validate
   */
  async uploadFile(
    bucket: string = this.defaultBucket,
    key: string,
    buffer: Buffer,
    mimeType: string,
    extraMetaData?: Record<string, string>,
  ): Promise<string> {
    const metaData: Record<string, string> = {
      ...(extraMetaData ?? {}),
      'Content-Type': mimeType,
    };

    await this.minioClient.putObject(
      bucket,
      key,
      buffer,
      buffer.length,
      metaData,
    );
    this.logger.log(`Upload file thành công: [${bucket}] ${key}`);
    return key;
  }

  /**
   * Lấy metadata của object trên MinIO. Trả về null nếu object không tồn tại;
   * các lỗi hạ tầng khác (mất kết nối, AccessDenied...) sẽ được ném lại.
   */
  async getFileStat(
    bucket: string = this.defaultBucket,
    key: string,
  ): Promise<StorageObjectStat | null> {
    try {
      const stat = await this.minioClient.statObject(bucket, key);
      const rawContentType =
        stat.metaData?.['content-type'] ?? stat.metaData?.['Content-Type'];

      return {
        size: stat.size,
        etag: stat.etag ?? null,
        contentType: typeof rawContentType === 'string' ? rawContentType : null,
        lastModified: stat.lastModified,
      };
    } catch (error) {
      if (this.isObjectNotFoundError(error)) {
        return null;
      }
      throw error;
    }
  }

  /**
   * Đọc object thành Buffer với giới hạn cứng maxBytes để tránh OOM
   * nếu dung lượng thực tế lớn hơn metadata khai báo.
   */
  async getFileBuffer(
    bucket: string = this.defaultBucket,
    key: string,
    maxBytes: number,
  ): Promise<Buffer> {
    const stream = await this.minioClient.getObject(bucket, key);

    return await new Promise<Buffer>((resolve, reject) => {
      const chunks: Buffer[] = [];
      let totalBytes = 0;
      let settled = false;

      const fail = (err: unknown) => {
        if (settled) return;
        settled = true;
        stream.destroy();
        reject(err);
      };

      stream.on('data', (chunk: Buffer | Uint8Array) => {
        if (settled) return;
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        totalBytes += buf.length;
        if (totalBytes > maxBytes) {
          fail(new StorageObjectTooLargeError(bucket, key, maxBytes));
          return;
        }
        chunks.push(buf);
      });

      stream.on('end', () => {
        if (settled) return;
        settled = true;
        resolve(Buffer.concat(chunks, totalBytes));
      });

      stream.on('error', fail);
    });
  }

  /**
   * Đọc stream trực tiếp vào bộ băm SHA-256 mà không cấp phát thêm Buffer 5MB
   * trong bộ nhớ Node.js — tối ưu cho bước đọc lại đối chiếu checksum và audit.
   */
  async getFileSha256AndSize(
    bucket: string = this.defaultBucket,
    key: string,
    maxBytes: number,
  ): Promise<{ sizeBytes: number; sha256Hash: string }> {
    const stream = await this.minioClient.getObject(bucket, key);
    const hash = createHash('sha256');

    return await new Promise<{ sizeBytes: number; sha256Hash: string }>(
      (resolve, reject) => {
        let totalBytes = 0;
        let settled = false;

        const fail = (err: unknown) => {
          if (settled) return;
          settled = true;
          stream.destroy();
          reject(err);
        };

        stream.on('data', (chunk: Buffer | Uint8Array) => {
          if (settled) return;
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          totalBytes += buf.length;
          if (totalBytes > maxBytes) {
            fail(new StorageObjectTooLargeError(bucket, key, maxBytes));
            return;
          }
          hash.update(buf);
        });

        stream.on('end', () => {
          if (settled) return;
          settled = true;
          resolve({
            sizeBytes: totalBytes,
            sha256Hash: hash.digest('hex'),
          });
        });

        stream.on('error', fail);
      },
    );
  }

  /**
   * Sinh Presigned URL an toàn để truy cập / tải file (Thời hạn mặc định: 15 phút)
   * @param bucket Tên bucket
   * @param key Khóa object storage
   * @param expirySeconds Thời hạn URL (giây), mặc định 900 giây (15 phút)
   * @param responseHeaders Header phản hồi tùy chọn (vd: Content-Disposition, Content-Type)
   */
  async getFileUrl(
    bucket: string = this.defaultBucket,
    key: string,
    expirySeconds = 900,
    responseHeaders?: Record<string, string>,
  ): Promise<string> {
    if (responseHeaders && Object.keys(responseHeaders).length > 0) {
      return await this.minioClient.presignedGetObject(
        bucket,
        key,
        expirySeconds,
        responseHeaders,
      );
    }
    return await this.minioClient.presignedGetObject(
      bucket,
      key,
      expirySeconds,
    );
  }

  /**
   * Xóa tệp tin trên MinIO (dùng khi cleanup snapshot lỗi hoặc xóa CV)
   * @param bucket Tên bucket
   * @param key Khóa object storage
   */
  async deleteFile(
    bucket: string = this.defaultBucket,
    key: string,
  ): Promise<boolean> {
    try {
      await this.minioClient.removeObject(bucket, key);
      this.logger.log(`Đã xóa object storage: [${bucket}] ${key}`);
      return true;
    } catch (error) {
      this.logger.error(`Lỗi xóa object [${bucket}] ${key}:`, error);
      return false;
    }
  }
}
