import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  Type,
  ValidationPipe,
} from '@nestjs/common';
import {
  CompanyVerificationStatus,
  EmploymentType,
  JobStatus,
  Prisma,
  WorkMode,
} from '@prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { CompanyService } from '../../company/services/company.service';
import { QueryBookmarksDto } from '../dto/query-bookmarks.dto';
import { QueryPublicCompaniesDto } from '../dto/query-public-companies.dto';
import { QueryPublicJobsDto } from '../dto/query-public-jobs.dto';
import { JobDiscoveryService } from './job-discovery.service';

// 2026-12-20T17:30:00Z = 2026-12-21 00:30:00 Asia/Ho_Chi_Minh (UTC+7)
const FIXED_NOW = new Date('2026-12-20T17:30:00.000Z');
const TODAY_VN = '2026-12-21';

// Cấu hình khớp ValidationPipe toàn cục (tương tự job.service.spec.ts)
const queryValidationPipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  transformOptions: {
    enableImplicitConversion: true,
  },
});

async function validateQueryDto<T extends object>(
  dtoClass: Type<T>,
  payload: Record<string, unknown>,
): Promise<T> {
  return queryValidationPipe.transform(payload, {
    type: 'query',
    metatype: dtoClass,
  }) as Promise<T>;
}

interface SqlLike {
  readonly strings: readonly string[];
  readonly values: readonly unknown[];
}

// Type guard theo cấu trúc để không phụ thuộc Prisma.Sql lúc runtime
function isSqlLike(val: unknown): val is SqlLike {
  if (typeof val !== 'object' || val === null) {
    return false;
  }
  const candidate = val as { strings?: unknown; values?: unknown };
  return (
    Array.isArray(candidate.strings) &&
    candidate.strings.every((item) => typeof item === 'string') &&
    Array.isArray(candidate.values)
  );
}

// Helper làm phẳng Prisma.Sql / Prisma.join để kiểm tra SQL thật mà không cần DB
function formatSqlValue(val: unknown): string {
  if (isSqlLike(val)) {
    return flattenSqlObject(val);
  }
  if (
    typeof val === 'string' ||
    typeof val === 'number' ||
    typeof val === 'boolean' ||
    val === null
  ) {
    return String(val);
  }
  return '';
}

function flattenSqlObject(sqlObj: SqlLike): string {
  return sqlObj.strings
    .map((part, idx) => part + formatSqlValue(sqlObj.values[idx]))
    .join('');
}

function flattenTaggedRawCall(call: unknown[]): string {
  const [strings, ...values] = call as [TemplateStringsArray, ...unknown[]];
  return strings
    .map((part, idx) => part + formatSqlValue(values[idx]))
    .join('');
}

function dateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function buildPublicJobRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: 'job-1',
    title: 'Backend Developer',
    location: 'Hà Nội',
    employmentType: EmploymentType.FULL_TIME,
    workMode: WorkMode.REMOTE,
    salaryMin: new Prisma.Decimal('10000000'),
    salaryMax: new Prisma.Decimal('15000000'),
    deadline: dateOnly('2026-12-31'),
    createdAt: new Date('2026-12-20T08:00:00.000Z'),
    updatedAt: new Date('2026-12-20T08:00:00.000Z'),
    skills: [{ id: 's1', skillName: 'Java', requiredLevel: 'Junior' }],
    company: {
      id: 'comp-1',
      name: 'Công ty Công nghệ AGU',
      industry: 'Phần mềm',
      companySize: '50-100',
      website: 'https://agu.example',
      address: 'An Giang',
      logoFile: { storageKey: 'logos/comp-1/a.png' },
    },
    ...overrides,
  };
}

function createPrismaMock() {
  const $transaction = jest.fn();
  const mock = {
    $queryRaw: jest.fn(),
    $transaction,
    job: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
    company: {
      findMany: jest.fn(),
    },
    student: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
    },
    savedJob: {
      count: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      deleteMany: jest.fn(),
    },
  };

  $transaction.mockImplementation((arg: unknown): unknown => {
    if (typeof arg === 'function') {
      return (arg as (tx: unknown) => unknown)(mock);
    }
    return Promise.all(arg as Promise<unknown>[]);
  });

  return mock;
}

describe('JobDiscoveryService (Module 07 - TASK-S3-08 & TASK-S3-09)', () => {
  let service: JobDiscoveryService;
  let prismaMock: ReturnType<typeof createPrismaMock>;
  let companyServiceMock: {
    resolveLogoUrl: jest.Mock;
  };

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(FIXED_NOW);

    prismaMock = createPrismaMock();
    companyServiceMock = {
      resolveLogoUrl: jest.fn((key: string | null | undefined) =>
        Promise.resolve(key ? `https://minio.local/${key}` : null),
      ),
    };

    service = new JobDiscoveryService(
      prismaMock as unknown as PrismaService,
      companyServiceMock as unknown as CompanyService,
    );
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  // ===================================================================
  // 1. DTO VALIDATION (ValidationPipe với enableImplicitConversion: true)
  // ===================================================================
  describe('DTO validation (query params)', () => {
    it('QueryPublicJobsDto chấp nhận salaryMin = 0 và salaryMax tối đa 2 chữ số thập phân', async () => {
      const dto = await validateQueryDto(QueryPublicJobsDto, {
        salaryMin: '0',
        salaryMax: '15000000.50',
      });

      expect(dto.salaryMin).toBe(0);
      expect(dto.salaryMax).toBe(15000000.5);
    });

    it('QueryPublicJobsDto từ chối salaryMin âm, rỗng, chữ cái hoặc quá 2 chữ số thập phân', async () => {
      for (const bad of ['-1', '', '   ', 'abc', '1000.123']) {
        await expect(
          validateQueryDto(QueryPublicJobsDto, { salaryMin: bad }),
        ).rejects.toBeInstanceOf(BadRequestException);
      }
    });

    it('QueryBookmarksDto validate đúng biên page và limit', async () => {
      const valid = await validateQueryDto(QueryBookmarksDto, {
        page: '2',
        limit: '20',
      });
      expect(valid.page).toBe(2);
      expect(valid.limit).toBe(20);

      for (const bad of [
        { page: '0' },
        { page: '' },
        { page: 'abc' },
        { limit: '101' },
      ]) {
        await expect(
          validateQueryDto(QueryBookmarksDto, bad),
        ).rejects.toBeInstanceOf(BadRequestException);
      }
    });

    it('QueryPublicCompaniesDto chuẩn hóa boolean nghiêm ngặt cho hasActiveJobs', async () => {
      const omitted = await validateQueryDto(QueryPublicCompaniesDto, {});
      expect(omitted.hasActiveJobs).toBe(false);

      const whenTrue = await validateQueryDto(QueryPublicCompaniesDto, {
        hasActiveJobs: 'true',
      });
      expect(whenTrue.hasActiveJobs).toBe(true);

      const whenFalse = await validateQueryDto(QueryPublicCompaniesDto, {
        hasActiveJobs: 'false',
      });
      expect(whenFalse.hasActiveJobs).toBe(false);

      for (const bad of ['yes', '1', '', '   ', null]) {
        await expect(
          validateQueryDto(QueryPublicCompaniesDto, { hasActiveJobs: bad }),
        ).rejects.toBeInstanceOf(BadRequestException);
      }
    });
  });

  // ===================================================================
  // 2. SEARCH PUBLIC JOBS (TASK-S3-08 + salaryMin/salaryMax + isBookmarked)
  // ===================================================================
  describe('searchPublicJobs', () => {
    it('từ chối khi deadlineFrom > deadlineTo (400 Bad Request)', async () => {
      await expect(
        service.searchPublicJobs({
          deadlineFrom: '2026-12-31',
          deadlineTo: '2026-12-01',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(prismaMock.$transaction).not.toHaveBeenCalled();
    });

    it('từ chối khi salaryMin > salaryMax (400 Bad Request)', async () => {
      await expect(
        service.searchPublicJobs({
          salaryMin: 20_000_000,
          salaryMax: 10_000_000,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(prismaMock.$transaction).not.toHaveBeenCalled();
    });

    it('trả mảng rỗng và bỏ qua findMany khi không có tin phù hợp', async () => {
      prismaMock.$queryRaw
        .mockResolvedValueOnce([{ total: 0 }])
        .mockResolvedValueOnce([]);

      const result = await service.searchPublicJobs({ page: 1, limit: 10 });

      expect(result).toEqual({
        items: [],
        meta: { total: 0, page: 1, limit: 10, totalPages: 0 },
      });
      expect(prismaMock.job.findMany).not.toHaveBeenCalled();
      expect(prismaMock.savedJob.findMany).not.toHaveBeenCalled();
    });

    it('áp dụng khóa công khai, unaccent, escape ký tự LIKE, EXISTS cho skills, giữ đúng thứ tự và cache logoUrl', async () => {
      prismaMock.$queryRaw
        .mockResolvedValueOnce([{ total: 2 }])
        .mockResolvedValueOnce([{ id: 'job-2' }, { id: 'job-1' }]);

      companyServiceMock.resolveLogoUrl.mockResolvedValue(
        'https://minio.local/logo-1.png',
      );

      prismaMock.job.findMany.mockResolvedValueOnce([
        buildPublicJobRecord(),
        buildPublicJobRecord({
          id: 'job-2',
          title: 'Thực tập sinh NestJS',
          location: 'An Giang',
          employmentType: EmploymentType.INTERNSHIP,
          workMode: WorkMode.HYBRID,
          salaryMin: null,
          salaryMax: null,
          deadline: null,
          createdAt: new Date('2026-12-21T08:00:00.000Z'),
          updatedAt: new Date('2026-12-21T08:00:00.000Z'),
          skills: [{ id: 's2', skillName: 'Python', requiredLevel: null }],
        }),
      ]);

      const result = await service.searchPublicJobs({
        keyword: '100% cong_nghe',
        industry: 'phan mem',
        location: 'an giang',
        skills: ['java', 'python'],
        page: 1,
        limit: 10,
      });

      // Kiểm tra thứ tự được giữ theo idRows: job-2 đứng trước job-1
      expect(result.items.map((item) => item.id)).toEqual(['job-2', 'job-1']);
      expect(result.meta).toEqual({
        total: 2,
        page: 1,
        limit: 10,
        totalPages: 1,
      });

      // Kiểm tra salary được chuyển sang number, deadline dạng YYYY-MM-DD, isBookmarked = false khi không có userId
      expect(result.items[1].salaryMin).toBe(10000000);
      expect(result.items[1].deadline).toBe('2026-12-31');
      expect(result.items[0].isBookmarked).toBe(false);
      expect(result.items[1].isBookmarked).toBe(false);

      // Kiểm tra resolveLogoUrl chỉ gọi 1 lần cho cùng storageKey; không tra savedJob khi không có userId
      expect(companyServiceMock.resolveLogoUrl).toHaveBeenCalledTimes(1);
      expect(prismaMock.student.findFirst).not.toHaveBeenCalled();
      expect(prismaMock.savedJob.findMany).not.toHaveBeenCalled();

      // Đảm bảo không lộ storageKey hay cột kiểm duyệt nội bộ
      expect(result.items[0].company).not.toHaveProperty('logoFile');
      expect(result.items[0]).not.toHaveProperty('rejectionReason');
      expect(result.items[0]).not.toHaveProperty('reviewedBy');
      expect(result.items[0]).not.toHaveProperty('reviewedAt');

      // Kiểm tra toàn bộ SQL sinh ra (gồm cả phần nội suy bên trong Prisma.join)
      const countSql = flattenTaggedRawCall(
        prismaMock.$queryRaw.mock.calls[0] as unknown[],
      );
      expect(countSql).toContain('FROM public.jobs j');
      expect(countSql).toContain('INNER JOIN public.companies c');
      expect(countSql).toContain(TODAY_VN);
      expect(countSql).toContain('unaccent(');
      expect(countSql).toContain("ESCAPE '\\'");
      expect(countSql).toContain('100\\% cong\\_nghe');
      expect(countSql).toContain('EXISTS (');
      expect(countSql).toContain('LOWER(btrim(js.skill_name)) IN (');
      expect(countSql).toContain('java');
      expect(countSql).toContain('python');
    });

    it('xử lý đúng salaryMin = 0 (không bị bỏ qua do falsy) với điều kiện overlap COALESCE', async () => {
      prismaMock.$queryRaw
        .mockResolvedValueOnce([{ total: 0 }])
        .mockResolvedValueOnce([]);

      await service.searchPublicJobs({
        salaryMin: 0,
        salaryMax: 15_000_000,
        page: 1,
        limit: 10,
      });

      const countSql = flattenTaggedRawCall(
        prismaMock.$queryRaw.mock.calls[0] as unknown[],
      );
      expect(countSql).toContain(
        'COALESCE(j.salary_max, j.salary_min) >= 0::numeric',
      );
      expect(countSql).toContain(
        'COALESCE(j.salary_min, j.salary_max) <= 15000000::numeric',
      );
    });

    it('gắn cờ isBookmarked bằng đúng 1 query savedJob.findMany cho STUDENT (chống N+1)', async () => {
      prismaMock.$queryRaw
        .mockResolvedValueOnce([{ total: 2 }])
        .mockResolvedValueOnce([{ id: 'job-2' }, { id: 'job-1' }]);
      prismaMock.job.findMany.mockResolvedValueOnce([
        buildPublicJobRecord({ id: 'job-1' }),
        buildPublicJobRecord({ id: 'job-2', title: 'QA Automation' }),
      ]);
      prismaMock.student.findFirst.mockResolvedValueOnce({ id: 'stu-1' });
      prismaMock.savedJob.findMany.mockResolvedValueOnce([{ jobId: 'job-2' }]);

      const result = await service.searchPublicJobs(
        { page: 1, limit: 10 },
        'user-stu-1',
      );

      expect(result.items[0].id).toBe('job-2');
      expect(result.items[0].isBookmarked).toBe(true);
      expect(result.items[1].id).toBe('job-1');
      expect(result.items[1].isBookmarked).toBe(false);
      expect(prismaMock.savedJob.findMany).toHaveBeenCalledTimes(1);
      expect(prismaMock.savedJob.findMany).toHaveBeenCalledWith({
        where: { studentId: 'stu-1', jobId: { in: ['job-2', 'job-1'] } },
        select: { jobId: true },
      });
    });

    it('trả isBookmarked = false và không truy vấn savedJob khi người gọi không phải STUDENT', async () => {
      prismaMock.$queryRaw
        .mockResolvedValueOnce([{ total: 1 }])
        .mockResolvedValueOnce([{ id: 'job-1' }]);
      prismaMock.job.findMany.mockResolvedValueOnce([buildPublicJobRecord()]);
      prismaMock.student.findFirst.mockResolvedValueOnce(null);

      const result = await service.searchPublicJobs(
        { page: 1, limit: 10 },
        'user-employer',
      );

      expect(result.items[0].isBookmarked).toBe(false);
      expect(prismaMock.savedJob.findMany).not.toHaveBeenCalled();
    });
  });

  // ===================================================================
  // 3. GET PUBLIC JOB DETAIL
  // ===================================================================
  describe('getPublicJobDetail', () => {
    it('getPublicJobDetail ném 404 khi tin không tồn tại hoặc không còn công khai', async () => {
      prismaMock.job.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.getPublicJobDetail('550e8400-e29b-41d4-a716-446655440000'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('trả chi tiết kèm description và isBookmarked = true cho STUDENT đã lưu', async () => {
      prismaMock.job.findFirst.mockResolvedValueOnce(
        buildPublicJobRecord({
          description: 'Mô tả chi tiết công việc',
          company: {
            ...buildPublicJobRecord().company,
            description: 'Giới thiệu doanh nghiệp',
          },
        }),
      );
      prismaMock.student.findFirst.mockResolvedValueOnce({ id: 'stu-1' });
      prismaMock.savedJob.findUnique.mockResolvedValueOnce({ id: 'bm-1' });

      const detail = await service.getPublicJobDetail('job-1', 'user-stu-1');

      expect(detail.description).toBe('Mô tả chi tiết công việc');
      expect(detail.isBookmarked).toBe(true);
      expect(detail.company).not.toHaveProperty('logoFile');
      expect(prismaMock.savedJob.findUnique).toHaveBeenCalledWith({
        where: { studentId_jobId: { studentId: 'stu-1', jobId: 'job-1' } },
        select: { id: true },
      });
    });

    it('trả isBookmarked = false cho role khác STUDENT mà không gọi savedJob.findUnique', async () => {
      prismaMock.job.findFirst.mockResolvedValueOnce(
        buildPublicJobRecord({
          description: 'Mô tả',
          company: { ...buildPublicJobRecord().company, description: 'Mô tả' },
        }),
      );
      prismaMock.student.findFirst.mockResolvedValueOnce(null);

      const detail = await service.getPublicJobDetail('job-1', 'user-admin');

      expect(detail.isBookmarked).toBe(false);
      expect(prismaMock.savedJob.findUnique).not.toHaveBeenCalled();
    });
  });

  // ===================================================================
  // 4. BOOKMARK (TASK-S3-09 - P1)
  // ===================================================================
  describe('createBookmark', () => {
    it('ném 403 Forbidden nếu tài khoản chưa có hồ sơ sinh viên', async () => {
      prismaMock.student.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.createBookmark('user-no-profile', 'job-1'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prismaMock.$transaction).not.toHaveBeenCalled();
    });

    it('ném 404 Not Found khi tin không còn công khai và không tạo bookmark', async () => {
      prismaMock.student.findUnique.mockResolvedValueOnce({ id: 'stu-1' });
      prismaMock.job.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.createBookmark('user-stu-1', 'job-closed'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prismaMock.savedJob.create).not.toHaveBeenCalled();
    });

    it('tạo bookmark thành công cho tin đủ điều kiện công khai', async () => {
      const savedAt = new Date('2026-12-20T18:00:00.000Z');
      prismaMock.student.findUnique.mockResolvedValueOnce({ id: 'stu-1' });
      prismaMock.job.findFirst.mockResolvedValueOnce({ id: 'job-1' });
      prismaMock.savedJob.create.mockResolvedValueOnce({
        id: 'bm-1',
        jobId: 'job-1',
        createdAt: savedAt,
      });

      const res = await service.createBookmark('user-stu-1', 'job-1');

      expect(res).toEqual({
        id: 'bm-1',
        jobId: 'job-1',
        isBookmarked: true,
        savedAt,
      });
    });

    it('bắt lỗi P2002 ngoài transaction và trả 409 Conflict khi lưu trùng', async () => {
      prismaMock.student.findUnique.mockResolvedValueOnce({ id: 'stu-1' });
      prismaMock.job.findFirst.mockResolvedValueOnce({ id: 'job-1' });
      prismaMock.savedJob.create.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );

      await expect(
        service.createBookmark('user-stu-1', 'job-1'),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('không nuốt các lỗi DB khác P2002', async () => {
      prismaMock.student.findUnique.mockResolvedValueOnce({ id: 'stu-1' });
      prismaMock.job.findFirst.mockResolvedValueOnce({ id: 'job-1' });
      prismaMock.savedJob.create.mockRejectedValueOnce(new Error('DB down'));

      await expect(
        service.createBookmark('user-stu-1', 'job-1'),
      ).rejects.toThrow('DB down');
    });
  });

  describe('removeBookmark', () => {
    it('xóa theo điều kiện kép (studentId AND jobId) kể cả khi tin đã đóng/hết hạn', async () => {
      prismaMock.student.findUnique.mockResolvedValueOnce({ id: 'stu-1' });
      prismaMock.savedJob.deleteMany.mockResolvedValueOnce({ count: 1 });

      const res = await service.removeBookmark('user-stu-1', 'job-closed');

      expect(res).toEqual({ jobId: 'job-closed', isBookmarked: false });
      expect(prismaMock.savedJob.deleteMany).toHaveBeenCalledWith({
        where: { studentId: 'stu-1', jobId: 'job-closed' },
      });
      expect(prismaMock.job.findFirst).not.toHaveBeenCalled();
    });

    it('ném 404 Not Found khi chưa lưu hoặc cố xóa bookmark của sinh viên khác', async () => {
      prismaMock.student.findUnique.mockResolvedValueOnce({ id: 'stu-2' });
      prismaMock.savedJob.deleteMany.mockResolvedValueOnce({ count: 0 });

      await expect(
        service.removeBookmark('user-stu-2', 'job-of-stu-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('getMyBookmarks', () => {
    it('ném 403 Forbidden nếu thiếu hồ sơ sinh viên', async () => {
      prismaMock.student.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.getMyBookmarks('user-other', { page: 1, limit: 10 }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('trả mảng rỗng khi chưa lưu tin nào và không gọi resolveLogoUrl', async () => {
      prismaMock.student.findUnique.mockResolvedValueOnce({ id: 'stu-1' });
      prismaMock.savedJob.count.mockResolvedValueOnce(0);
      prismaMock.savedJob.findMany.mockResolvedValueOnce([]);

      const res = await service.getMyBookmarks('user-stu-1', {
        page: 1,
        limit: 10,
      });

      expect(res).toEqual({
        items: [],
        meta: { total: 0, page: 1, limit: 10, totalPages: 0 },
      });
      expect(companyServiceMock.resolveLogoUrl).not.toHaveBeenCalled();
    });

    it('tính đúng 4 nhãn availabilityStatus theo biên UTC+7 và ẩn status/verificationStatus gốc', async () => {
      prismaMock.student.findUnique.mockResolvedValueOnce({ id: 'stu-1' });
      prismaMock.savedJob.count.mockResolvedValueOnce(6);

      const baseSaved = (
        id: string,
        jobId: string,
        jobStatus: JobStatus,
        deadline: Date | null,
        verificationStatus: CompanyVerificationStatus,
      ) => ({
        id,
        jobId,
        createdAt: new Date('2026-12-20T10:00:00.000Z'),
        job: {
          ...buildPublicJobRecord({ id: jobId, deadline }),
          status: jobStatus,
          company: {
            ...buildPublicJobRecord().company,
            verificationStatus,
          },
        },
      });

      // todayVn hiện tại là 2026-12-21
      prismaMock.savedJob.findMany.mockResolvedValueOnce([
        baseSaved(
          'bm-1',
          'j-avail-today',
          JobStatus.PUBLISHED,
          dateOnly(TODAY_VN),
          CompanyVerificationStatus.APPROVED,
        ),
        baseSaved(
          'bm-2',
          'j-avail-null',
          JobStatus.PUBLISHED,
          null,
          CompanyVerificationStatus.APPROVED,
        ),
        baseSaved(
          'bm-3',
          'j-expired',
          JobStatus.PUBLISHED,
          dateOnly('2026-12-20'),
          CompanyVerificationStatus.APPROVED,
        ),
        baseSaved(
          'bm-4',
          'j-closed',
          JobStatus.CLOSED,
          dateOnly('2026-12-30'),
          CompanyVerificationStatus.APPROVED,
        ),
        baseSaved(
          'bm-5',
          'j-comp-suspended',
          JobStatus.PUBLISHED,
          dateOnly('2026-12-30'),
          CompanyVerificationStatus.SUSPENDED,
        ),
        baseSaved(
          'bm-6',
          'j-rejected',
          JobStatus.REJECTED,
          dateOnly('2026-12-30'),
          CompanyVerificationStatus.APPROVED,
        ),
      ]);

      const res = await service.getMyBookmarks('user-stu-1', {
        page: 1,
        limit: 10,
      });

      expect(
        res.items.map((item) => ({
          jobId: item.jobId,
          isAvailable: item.isAvailable,
          availabilityStatus: item.availabilityStatus,
        })),
      ).toEqual([
        {
          jobId: 'j-avail-today',
          isAvailable: true,
          availabilityStatus: 'AVAILABLE',
        },
        {
          jobId: 'j-avail-null',
          isAvailable: true,
          availabilityStatus: 'AVAILABLE',
        },
        {
          jobId: 'j-expired',
          isAvailable: false,
          availabilityStatus: 'EXPIRED',
        },
        {
          jobId: 'j-closed',
          isAvailable: false,
          availabilityStatus: 'CLOSED',
        },
        {
          jobId: 'j-comp-suspended',
          isAvailable: false,
          availabilityStatus: 'UNAVAILABLE',
        },
        {
          jobId: 'j-rejected',
          isAvailable: false,
          availabilityStatus: 'UNAVAILABLE',
        },
      ]);

      for (const item of res.items) {
        expect(item.job.isBookmarked).toBe(true);
        expect(item.job).not.toHaveProperty('status');
        expect(item.job.company).not.toHaveProperty('verificationStatus');
        expect(item.job.company).not.toHaveProperty('logoFile');
      }
    });
  });

  // ===================================================================
  // 5. SEARCH PUBLIC COMPANIES (GET /api/v1/jobs/companies)
  // ===================================================================
  describe('searchPublicCompanies', () => {
    it('trả mảng rỗng và không gọi company.findMany khi không có doanh nghiệp khớp', async () => {
      prismaMock.$queryRaw
        .mockResolvedValueOnce([{ total: 0 }])
        .mockResolvedValueOnce([]);

      const res = await service.searchPublicCompanies({
        hasActiveJobs: true,
        keyword: 'phan_mem%',
        page: 1,
        limit: 10,
      });

      expect(res).toEqual({
        items: [],
        meta: { total: 0, page: 1, limit: 10, totalPages: 0 },
      });

      const countSql = flattenTaggedRawCall(
        prismaMock.$queryRaw.mock.calls[0] as unknown[],
      );
      expect(countSql).toContain('APPROVED::company_verification_status');
      expect(countSql).toContain('unaccent(');
      expect(countSql).toContain('phan\\_mem\\%');
      expect(countSql).toContain('EXISTS (');
      expect(prismaMock.company.findMany).not.toHaveBeenCalled();
    });

    it('giữ đúng thứ tự tên Bước 1, gắn activeJobCount, gom logo và ẩn trường nội bộ CRM', async () => {
      prismaMock.$queryRaw
        .mockResolvedValueOnce([{ total: 2 }])
        .mockResolvedValueOnce([
          { id: 'c-a', activeJobCount: 3 },
          { id: 'c-b', activeJobCount: 0 },
        ]);

      prismaMock.company.findMany.mockResolvedValueOnce([
        {
          id: 'c-b',
          name: 'Beta Co',
          industry: 'Tài chính',
          companySize: '10-50',
          website: null,
          address: 'Cần Thơ',
          logoFile: { storageKey: 'logos/shared.png' },
        },
        {
          id: 'c-a',
          name: 'Alpha Tech',
          industry: 'Phần mềm',
          companySize: '50-100',
          website: 'https://alpha.vn',
          address: 'An Giang',
          logoFile: { storageKey: 'logos/shared.png' },
        },
      ]);

      const res = await service.searchPublicCompanies({
        hasActiveJobs: false,
        page: 1,
        limit: 10,
      });

      expect(res.items.map((c) => c.id)).toEqual(['c-a', 'c-b']);
      expect(res.items[0].activeJobCount).toBe(3);
      expect(res.items[1].activeJobCount).toBe(0);
      expect(res.items[0].logoUrl).toBe('https://minio.local/logos/shared.png');
      expect(res.items[0]).not.toHaveProperty('logoFile');
      expect(res.items[0]).not.toHaveProperty('taxCode');
      expect(res.items[0]).not.toHaveProperty('email');
      expect(res.items[0]).not.toHaveProperty('phone');
      expect(res.items[0]).not.toHaveProperty('relationshipStatus');
      expect(res.items[0]).not.toHaveProperty('verificationStatus');
      expect(companyServiceMock.resolveLogoUrl).toHaveBeenCalledTimes(1);
    });
  });
});
