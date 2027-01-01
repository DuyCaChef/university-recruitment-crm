import {
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
  NotFoundException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { createHash } from 'crypto';
import {
  StorageObjectTooLargeError,
  StorageService,
} from '../../../infrastructure/storage/storage.service';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { MAX_CV_FILE_SIZE_BYTES } from '../constants/cv-snapshot.constant';
import { ApplicationCvSnapshotService } from './application-cv-snapshot.service';
import {
  buildContentDispositionHeader,
  sanitizeSnapshotFilename,
} from '../utils/snapshot-filename.util';

const APP_ID = '11111111-1111-4111-8111-111111111111';
const FILE_ID = '22222222-2222-4222-8222-222222222222';
const CV_ID = '33333333-3333-4333-8333-333333333333';
const SNAPSHOT_ID = '44444444-4444-4444-8444-444444444444';

const VALID_PDF_BUFFER = Buffer.from('%PDF-1.7\nHello AGU CRM\n%%EOF');
const VALID_PDF_HASH = createHash('sha256')
  .update(VALID_PDF_BUFFER)
  .digest('hex');

const baseSourceCv = {
  cvId: CV_ID,
  fileId: FILE_ID,
  storageKey: 'resumes/student-1/original.pdf',
  originalName: 'CV_Nguyễn_Khánh_Duy_(2026)#1.pdf',
  mimeType: 'application/pdf',
  sizeBytes: BigInt(VALID_PDF_BUFFER.length),
};

describe('ApplicationCvSnapshotService (TASK-S4-02)', () => {
  let service: ApplicationCvSnapshotService;
  let storageMock: jest.Mocked<StorageService>;
  let prismaMock: {
    applicationCvSnapshot: {
      create: jest.Mock;
      findUnique: jest.Mock;
    };
  };

  beforeEach(() => {
    storageMock = {
      getDefaultBucket: jest.fn().mockReturnValue('agu-crm-storage'),
      isObjectNotFoundError: jest.fn().mockReturnValue(false),
      getFileStat: jest.fn(),
      getFileBuffer: jest.fn(),
      getFileSha256AndSize: jest.fn(),
      uploadFile: jest.fn(),
      getFileUrl: jest.fn(),
      deleteFile: jest.fn(),
    } as unknown as jest.Mocked<StorageService>;

    prismaMock = {
      applicationCvSnapshot: {
        create: jest.fn(),
        findUnique: jest.fn(),
      },
    };

    service = new ApplicationCvSnapshotService(
      prismaMock as unknown as PrismaService,
      storageMock,
    );
  });

  describe('sanitizeSnapshotFilename & Content-Disposition', () => {
    it('chặn Path Traversal nhưng vẫn giữ nguyên tên tiếng Việt Unicode', () => {
      expect(sanitizeSnapshotFilename('../../evil.pdf')).toBe('evil.pdf');
      expect(sanitizeSnapshotFilename('..\\..\\secret.pdf')).toBe('secret.pdf');
      expect(sanitizeSnapshotFilename('CV_Nguyễn_Khánh_Duy_(2026)#1.pdf')).toBe(
        'CV_Nguyễn_Khánh_Duy_(2026)#1.pdf',
      );
      expect(sanitizeSnapshotFilename('.pdf')).toBe('cv.pdf');
      expect(sanitizeSnapshotFilename('resume_no_ext')).toBe(
        'resume_no_ext.pdf',
      );
      expect(sanitizeSnapshotFilename(`${'a'.repeat(300)}.pdf`)).toHaveLength(
        255,
      );
    });

    it('sinh header Content-Disposition chuẩn RFC 5987', () => {
      const header = buildContentDispositionHeader(
        'CV_Nguyễn_Án.pdf',
        'attachment',
      );
      expect(header).toContain('attachment; filename="CV_Nguyen_An.pdf"');
      expect(header).toContain("filename*=UTF-8''");
    });
  });

  describe('prepareAndStoreSnapshot', () => {
    it('copy sang snapshots/{appId}.pdf, tính đúng SHA-256 và verify sau khi ghi', async () => {
      storageMock.getFileStat
        .mockResolvedValueOnce({
          size: VALID_PDF_BUFFER.length,
          etag: 'etag-src',
          contentType: 'application/pdf',
          lastModified: new Date(),
        })
        .mockResolvedValueOnce(null); // Key đích chưa tồn tại

      storageMock.getFileBuffer.mockResolvedValueOnce(VALID_PDF_BUFFER);
      storageMock.uploadFile.mockResolvedValueOnce(`snapshots/${APP_ID}.pdf`);
      storageMock.getFileSha256AndSize.mockResolvedValueOnce({
        sizeBytes: VALID_PDF_BUFFER.length,
        sha256Hash: VALID_PDF_HASH,
      });

      const prepared = await service.prepareAndStoreSnapshot({
        applicationId: APP_ID,
        sourceCv: baseSourceCv,
      });

      expect(storageMock.uploadFile).toHaveBeenCalledWith(
        'agu-crm-storage',
        `snapshots/${APP_ID}.pdf`,
        VALID_PDF_BUFFER,
        'application/pdf',
        expect.objectContaining({
          'X-Amz-Meta-Sha256': VALID_PDF_HASH,
          'X-Amz-Meta-Application-Id': APP_ID,
        }),
      );

      expect(prepared).toEqual({
        applicationId: APP_ID,
        fileId: FILE_ID,
        fileName: 'CV_Nguyễn_Khánh_Duy_(2026)#1.pdf',
        fileSize: BigInt(VALID_PDF_BUFFER.length),
        mimeType: 'application/pdf',
        storageKey: `snapshots/${APP_ID}.pdf`,
        sha256Hash: VALID_PDF_HASH,
      });
    });

    it('chặn applicationId không đúng UUID và source storageKey ngoài prefix resumes/', async () => {
      await expect(
        service.prepareAndStoreSnapshot({
          applicationId: 'not-a-uuid',
          sourceCv: baseSourceCv,
        }),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.prepareAndStoreSnapshot({
          applicationId: APP_ID,
          sourceCv: { ...baseSourceCv, storageKey: '../secret/file.pdf' },
        }),
      ).rejects.toThrow(BadRequestException);

      expect(storageMock.getFileStat).not.toHaveBeenCalled();
    });

    it('ném NotFoundException nếu CV nguồn không còn trên MinIO', async () => {
      storageMock.getFileStat.mockResolvedValueOnce(null);

      await expect(
        service.prepareAndStoreSnapshot({
          applicationId: APP_ID,
          sourceCv: baseSourceCv,
        }),
      ).rejects.toThrow(NotFoundException);

      expect(storageMock.uploadFile).not.toHaveBeenCalled();
    });

    it('chặn file rỗng và file vượt 5MB', async () => {
      storageMock.getFileStat.mockResolvedValueOnce({
        size: 0,
        etag: null,
        contentType: 'application/pdf',
        lastModified: new Date(),
      });
      await expect(
        service.prepareAndStoreSnapshot({
          applicationId: APP_ID,
          sourceCv: baseSourceCv,
        }),
      ).rejects.toThrow(BadRequestException);

      storageMock.getFileStat.mockResolvedValueOnce({
        size: MAX_CV_FILE_SIZE_BYTES + 1,
        etag: null,
        contentType: 'application/pdf',
        lastModified: new Date(),
      });
      await expect(
        service.prepareAndStoreSnapshot({
          applicationId: APP_ID,
          sourceCv: baseSourceCv,
        }),
      ).rejects.toThrow(PayloadTooLargeException);

      // Trường hợp stream thực tế vượt 5MB dù statObject báo nhỏ
      storageMock.getFileStat.mockResolvedValueOnce({
        size: 100,
        etag: null,
        contentType: 'application/pdf',
        lastModified: new Date(),
      });
      storageMock.getFileBuffer.mockRejectedValueOnce(
        new StorageObjectTooLargeError(
          'agu-crm-storage',
          baseSourceCv.storageKey,
          MAX_CV_FILE_SIZE_BYTES,
        ),
      );
      await expect(
        service.prepareAndStoreSnapshot({
          applicationId: APP_ID,
          sourceCv: baseSourceCv,
        }),
      ).rejects.toThrow(PayloadTooLargeException);
    });

    it('chặn file PDF giả mạo sai Magic Bytes (%PDF-)', async () => {
      const fakeBuffer = Buffer.from('MZ fake executable content');
      storageMock.getFileStat.mockResolvedValueOnce({
        size: fakeBuffer.length,
        etag: null,
        contentType: 'application/pdf',
        lastModified: new Date(),
      });
      storageMock.getFileBuffer.mockResolvedValueOnce(fakeBuffer);

      await expect(
        service.prepareAndStoreSnapshot({
          applicationId: APP_ID,
          sourceCv: { ...baseSourceCv, sizeBytes: BigInt(fakeBuffer.length) },
        }),
      ).rejects.toThrow(UnsupportedMediaTypeException);

      expect(storageMock.uploadFile).not.toHaveBeenCalled();
    });

    it('chặn ghi đè nếu snapshot key đã tồn tại trên MinIO', async () => {
      storageMock.getFileStat
        .mockResolvedValueOnce({
          size: VALID_PDF_BUFFER.length,
          etag: null,
          contentType: 'application/pdf',
          lastModified: new Date(),
        })
        .mockResolvedValueOnce({
          size: VALID_PDF_BUFFER.length,
          etag: 'existing-etag',
          contentType: 'application/pdf',
          lastModified: new Date(),
        });

      storageMock.getFileBuffer.mockResolvedValueOnce(VALID_PDF_BUFFER);

      await expect(
        service.prepareAndStoreSnapshot({
          applicationId: APP_ID,
          sourceCv: baseSourceCv,
        }),
      ).rejects.toThrow(ConflictException);

      expect(storageMock.uploadFile).not.toHaveBeenCalled();
    });

    it('TC-APP-041: checksum sau khi ghi không khớp -> cleanup object lỗi & throw 500', async () => {
      storageMock.getFileStat
        .mockResolvedValueOnce({
          size: VALID_PDF_BUFFER.length,
          etag: null,
          contentType: 'application/pdf',
          lastModified: new Date(),
        })
        .mockResolvedValueOnce(null);

      storageMock.getFileBuffer.mockResolvedValueOnce(VALID_PDF_BUFFER);
      storageMock.uploadFile.mockResolvedValueOnce(`snapshots/${APP_ID}.pdf`);
      storageMock.getFileSha256AndSize.mockResolvedValueOnce({
        sizeBytes: VALID_PDF_BUFFER.length,
        sha256Hash: '0'.repeat(64), // Giả lập lệch SHA-256
      });
      storageMock.deleteFile.mockResolvedValueOnce(true);

      await expect(
        service.prepareAndStoreSnapshot({
          applicationId: APP_ID,
          sourceCv: baseSourceCv,
        }),
      ).rejects.toThrow(InternalServerErrorException);

      expect(storageMock.deleteFile).toHaveBeenCalledWith(
        'agu-crm-storage',
        `snapshots/${APP_ID}.pdf`,
      );
    });
  });

  describe('cleanupOrphanSnapshot (TC-APP-011 & TC-APP-037)', () => {
    it('retry thành công ở lần thử thứ 2 khi lần đầu lỗi', async () => {
      storageMock.deleteFile
        .mockResolvedValueOnce(false)
        .mockResolvedValueOnce(true);

      const res = await service.cleanupOrphanSnapshot(
        { applicationId: APP_ID, storageKey: `snapshots/${APP_ID}.pdf` },
        'DB_TRANSACTION_FAILED',
      );

      expect(res).toEqual({ cleaned: true, attempts: 2 });
      expect(storageMock.deleteFile).toHaveBeenCalledTimes(2);
    });

    it('trả cleaned: false sau 3 lần thất bại thay vì nuốt lỗi', async () => {
      storageMock.deleteFile.mockResolvedValue(false);

      const res = await service.cleanupOrphanSnapshot(
        { applicationId: APP_ID, storageKey: `snapshots/${APP_ID}.pdf` },
        'DB_TRANSACTION_FAILED',
      );

      expect(res.cleaned).toBe(false);
      expect(res.attempts).toBe(3);
      expect(storageMock.deleteFile).toHaveBeenCalledTimes(3);
    });
  });

  describe('verifySnapshotIntegrity & getSnapshotDownloadUrl (TC-APP-028/030/032)', () => {
    const dbSnapshot = {
      id: SNAPSHOT_ID,
      applicationId: APP_ID,
      fileId: null, // Đã bị SET NULL sau khi sinh viên xóa CV gốc
      fileName: 'cv-goc.pdf',
      fileSize: BigInt(VALID_PDF_BUFFER.length),
      mimeType: 'application/pdf',
      storageKey: `snapshots/${APP_ID}.pdf`,
      sha256Hash: VALID_PDF_HASH,
      snapshotAt: new Date('2026-10-10T06:00:00.000Z'),
    };

    it('trả valid: true kể cả khi fileId đã về NULL do sinh viên xóa CV gốc', async () => {
      prismaMock.applicationCvSnapshot.findUnique.mockResolvedValueOnce(
        dbSnapshot,
      );
      storageMock.getFileStat.mockResolvedValueOnce({
        size: VALID_PDF_BUFFER.length,
        etag: 'etag',
        contentType: 'application/pdf',
        lastModified: new Date(),
      });
      storageMock.getFileSha256AndSize.mockResolvedValueOnce({
        sizeBytes: VALID_PDF_BUFFER.length,
        sha256Hash: VALID_PDF_HASH,
      });

      const result = await service.verifySnapshotIntegrity(APP_ID);
      expect(result.valid).toBe(true);
      expect(result.reason).toBeNull();
    });

    it('phát hiện tệp bị thay đổi (CHECKSUM_MISMATCH) hoặc mất tệp (OBJECT_MISSING)', async () => {
      prismaMock.applicationCvSnapshot.findUnique.mockResolvedValueOnce(
        dbSnapshot,
      );
      storageMock.getFileStat.mockResolvedValueOnce(null);
      const missingRes = await service.verifySnapshotIntegrity(APP_ID);
      expect(missingRes.valid).toBe(false);
      expect(missingRes.reason).toBe('OBJECT_MISSING');

      prismaMock.applicationCvSnapshot.findUnique.mockResolvedValueOnce(
        dbSnapshot,
      );
      storageMock.getFileStat.mockResolvedValueOnce({
        size: VALID_PDF_BUFFER.length,
        etag: 'etag',
        contentType: 'application/pdf',
        lastModified: new Date(),
      });
      storageMock.getFileSha256AndSize.mockResolvedValueOnce({
        sizeBytes: VALID_PDF_BUFFER.length,
        sha256Hash: 'f'.repeat(64),
      });
      const tamperRes = await service.verifySnapshotIntegrity(APP_ID);
      expect(tamperRes.valid).toBe(false);
      expect(tamperRes.reason).toBe('CHECKSUM_MISMATCH');
    });

    it('cấp Presigned URL mà không lộ storageKey hay fileId, sizeBytes là number', async () => {
      prismaMock.applicationCvSnapshot.findUnique.mockResolvedValueOnce(
        dbSnapshot,
      );
      storageMock.getFileStat.mockResolvedValueOnce({
        size: VALID_PDF_BUFFER.length,
        etag: 'etag',
        contentType: 'application/pdf',
        lastModified: new Date(),
      });
      storageMock.getFileUrl.mockResolvedValueOnce(
        'http://localhost:9000/agu-crm-storage/snapshots/signed?X-Amz-Signature=abc',
      );

      const res = await service.getSnapshotDownloadUrl(APP_ID);
      expect(res.sizeBytes).toBe(VALID_PDF_BUFFER.length);
      expect(typeof res.sizeBytes).toBe('number');
      expect(res).not.toHaveProperty('storageKey');
      expect(res).not.toHaveProperty('fileId');
      expect(res.expiresInSeconds).toBe(900);
    });
  });
});
