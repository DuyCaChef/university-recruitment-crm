import { ForbiddenException, Logger, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AuditLogService } from '../../../infrastructure/audit/audit-log.service';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { StorageService } from '../../../infrastructure/storage/storage.service';
import { maskPiiInFreeText } from '../../../common/utils/data-masking.util';
import { CompanyService } from '../../company/services/company.service';
import { PublicCareerProfileQueryDto } from '../dto/public-career-profile.dto';
import { StudentService } from './student.service';

interface SqlLike {
  readonly strings: readonly string[];
  readonly values: readonly unknown[];
}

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

function buildPublicStudentRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: 'stu-1',
    displayName: null,
    bio: 'Liên hệ mình qua 0912 345 678 hoặc an_dth235632@student.agu.edu.vn, CCCD 089203001234.',
    updatedAt: new Date('2026-12-20T08:00:00.000Z'),
    studentMaster: {
      fullName: 'Nguyễn Văn An',
      major: 'Công nghệ thông tin',
      faculty: 'Khoa Công nghệ Thông tin',
      academicYear: 23,
    },
    avatarFile: {
      storageKey: 'avatars/stu-1.png',
    },
    skills: [
      { skillName: 'ReactJS', proficiency: 'Thành thạo' },
      { skillName: 'NestJS', proficiency: 'Khá' },
    ],
    experiences: [
      {
        companyName: 'AGU Tech 0912345678',
        position: 'Backend Intern hr@company.vn',
        startDate: new Date('2026-06-01T00:00:00.000Z'),
        endDate: null,
        description: 'Gọi trực tiếp +84 987 654 321 hoặc email hr@test.vn.',
      },
    ],
    projects: [
      {
        name: 'Web CRM 089203001234',
        description: 'Hỗ trợ qua số bàn 0296.384.1110.',
        role: 'Lead lead@proj.vn',
        technologies: 'NestJS, 0987654321',
        projectUrl: 'https://github.com/agu-crm/0912345678-demo',
        startDate: new Date('2026-01-01T00:00:00.000Z'),
        endDate: new Date('2026-05-01T00:00:00.000Z'),
      },
    ],
    ...overrides,
  };
}

function createPrismaMock() {
  const $transaction = jest.fn();
  const mock = {
    $queryRaw: jest.fn(),
    $transaction,
    student: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
    userRole: {
      findFirst: jest.fn(),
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

describe('TASK-S3-10 / S3-10a — Public Student Profiles, Data Masking & Audit Log', () => {
  let service: StudentService;
  let prisma: ReturnType<typeof createPrismaMock>;
  let storageService: { getFileUrl: jest.Mock };
  let auditLogService: { record: jest.Mock };
  let companyService: {
    resolveEmployerCompanyIdOrThrow: jest.Mock;
    canCompanyRecruit: jest.Mock;
  };

  beforeEach(() => {
    prisma = createPrismaMock();
    storageService = {
      getFileUrl: jest.fn(
        async (_bucket: string, key: string) => `https://signed.local/${key}`,
      ),
    };
    auditLogService = {
      record: jest.fn().mockResolvedValue(undefined),
    };
    companyService = {
      resolveEmployerCompanyIdOrThrow: jest.fn(async () => 'company-1'),
      canCompanyRecruit: jest.fn(async () => true),
    };

    service = new StudentService(
      prisma as unknown as PrismaService,
      storageService as unknown as StorageService,
      auditLogService as unknown as AuditLogService,
      companyService as unknown as CompanyService,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('maskPiiInFreeText', () => {
    it('che mờ email, SĐT di động/cố định/+84 và CCCD 12 số mà không phá vỡ dữ liệu thường', () => {
      const input =
        'Năm 2025-2026. SĐT: 0912 345 678, QT: +84 987 654 321, Bàn: 0296.384.1110, Mail: an_dth235@student.agu.edu.vn., CCCD: 089203001234, Ngân sách: 15000000.';
      const result = maskPiiInFreeText(input);

      expect(result).toContain('Năm 2025-2026.');
      expect(result).toContain('091****678');
      expect(result).toContain('+84****321');
      expect(result).toContain('029****110');
      expect(result).toContain('an***@student.agu.edu.vn.');
      expect(result).toContain('089******234');
      expect(result).toContain('Ngân sách: 15000000.');
      expect(result).not.toContain('0912 345 678');
      expect(result).not.toContain('089203001234');
    });

    it('giữ nguyên mã hex/chuỗi số không phải SĐT VN', () => {
      expect(maskPiiInFreeText('commit 0912345678ab')).toBe(
        'commit 0912345678ab',
      );
      expect(maskPiiInFreeText(null)).toBeNull();
    });
  });

  describe('PublicCareerProfileQueryDto validation', () => {
    it('chuẩn hóa mảng skills từ chuỗi phẩy và mảng lặp lại', async () => {
      const dto = plainToInstance(PublicCareerProfileQueryDto, {
        skills: ['ReactJS, NestJS', 'nestjs', '  SQL  '],
        page: '2',
        limit: '20',
        hasExperience: 'true',
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
      expect(dto.skills).toEqual(['reactjs', 'nestjs', 'sql']);
      expect(dto.page).toBe(2);
      expect(dto.limit).toBe(20);
      expect(dto.hasExperience).toBe(true);
    });

    it('từ chối page/limit/boolean/sortBy sai định dạng', async () => {
      for (const bad of [
        { page: '' },
        { page: '0' },
        { limit: '101' },
        { hasExperience: 'yes' },
        { hasProject: '1' },
        { sortBy: 'gpa' },
      ]) {
        const dto = plainToInstance(PublicCareerProfileQueryDto, bad);
        expect((await validate(dto)).length).toBeGreaterThan(0);
      }
    });
  });

  describe('searchEmployerStudentProfiles', () => {
    it('chặn 403 Forbidden khi doanh nghiệp chưa APPROVED', async () => {
      companyService.canCompanyRecruit.mockResolvedValueOnce(false);

      await expect(
        service.searchEmployerStudentProfiles('user-emp-pending', {}),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('trả về thời điểm cập nhật trên từng hồ sơ trong danh sách công khai', async () => {
      prisma.$queryRaw
        .mockResolvedValueOnce([{ total: 1 }])
        .mockResolvedValueOnce([{ id: 'stu-1' }]);
      prisma.student.findMany.mockResolvedValueOnce([
        buildPublicStudentRecord(),
      ]);

      const res = await service.searchEmployerStudentProfiles('user-emp-1', {});

      expect(res.data.items[0].updatedAt).toBe('2026-12-20T08:00:00.000Z');
    });

    it('lọc cứng visibility=TRUE, user=ACTIVE, student_status=ACTIVE, unaccent, EXISTS OR skills và không quét display_name/bio/description', async () => {
      prisma.$queryRaw
        .mockResolvedValueOnce([{ total: 0 }])
        .mockResolvedValueOnce([]);

      const res = await service.searchEmployerStudentProfiles('user-emp-1', {
        keyword: '100%_cong nghe',
        skills: ['java', 'nestjs'],
        hasExperience: true,
        hasProject: false,
        page: 1,
        limit: 10,
      });

      expect(res.data).toEqual({
        items: [],
        meta: { total: 0, page: 1, limit: 10, totalPages: 0 },
      });

      const countSql = flattenTaggedRawCall(
        prisma.$queryRaw.mock.calls[0] as unknown[],
      );
      expect(countSql).toContain('s.career_profile_visibility = TRUE');
      expect(countSql).toContain('ACTIVE::user_status');
      expect(countSql).toContain('ACTIVE::student_status');
      expect(countSql).toContain('100\\%\\_cong nghe');
      expect(countSql).toContain(
        'LOWER(btrim(ss.skill_name)) IN (java,nestjs)',
      );
      expect(countSql).toContain('NOT EXISTS');
      expect(countSql).not.toContain('s.display_name');
      expect(countSql).not.toContain('s.bio');
      expect(countSql).not.toContain('description');
      expect(prisma.student.findMany).not.toHaveBeenCalled();
    });

    it('giữ đúng thứ tự Bước 1, che mờ PII cả trường ngắn (trừ projectUrl) và tuyệt đối không lộ trường nhạy cảm', async () => {
      prisma.$queryRaw
        .mockResolvedValueOnce([{ total: 2 }])
        .mockResolvedValueOnce([{ id: 'stu-2' }, { id: 'stu-1' }]);

      prisma.student.findMany.mockResolvedValueOnce([
        buildPublicStudentRecord({ id: 'stu-1' }),
        buildPublicStudentRecord({
          id: 'stu-2',
          displayName: 'Trần Minh 0912345678',
          avatarFile: null,
        }),
      ]);

      const res = await service.searchEmployerStudentProfiles('user-emp-1', {
        page: 1,
        limit: 10,
      });

      expect(res.data.items.map((item) => item.studentId)).toEqual([
        'stu-2',
        'stu-1',
      ]);
      expect(res.data.items[0].fullName).toBe('Trần Minh 091****678');

      const sv1 = res.data.items[1];
      expect(sv1.bio).toContain('091****678');
      expect(sv1.bio).toContain('an***@student.agu.edu.vn');
      expect(sv1.bio).toContain('089******234');
      expect(sv1.experiences[0].companyName).toBe('AGU Tech 091****678');
      expect(sv1.experiences[0].position).toBe(
        'Backend Intern hr***@company.vn',
      );
      expect(sv1.experiences[0].description).toContain('+84****321');
      expect(sv1.experiences[0].description).toContain('h***@test.vn');
      expect(sv1.projects[0].name).toBe('Web CRM 089******234');
      expect(sv1.projects[0].description).toContain('029****110');
      expect(sv1.projects[0].role).toBe('Lead le***@proj.vn');
      expect(sv1.projects[0].technologies).toBe('NestJS, 098****321');
      expect(sv1.projects[0].projectUrl).toBe(
        'https://github.com/agu-crm/0912345678-demo',
      );
      expect(sv1.avatarUrl).toBe('https://signed.local/avatars/stu-1.png');

      for (const item of res.data.items) {
        expect(item).not.toHaveProperty('phone');
        expect(item).not.toHaveProperty('email');
        expect(item).not.toHaveProperty('institutionalEmail');
        expect(item).not.toHaveProperty('address');
        expect(item).not.toHaveProperty('dateOfBirth');
        expect(item).not.toHaveProperty('gender');
        expect(item).not.toHaveProperty('gpa');
        expect(item).not.toHaveProperty('studentCode');
        expect(item).not.toHaveProperty('citizenId');
        expect(item).not.toHaveProperty('cvs');
        expect(item).not.toHaveProperty('storageKey');
        expect(item).not.toHaveProperty('avatarFile');
      }
      expect(storageService.getFileUrl).toHaveBeenCalledTimes(1);
      expect(auditLogService.record).not.toHaveBeenCalled();
    });
  });

  describe('getEmployerStudentProfile (Detail + VIEW_PUBLIC_STUDENT_PROFILE)', () => {
    it('chặn 403 khi công ty chưa APPROVED và không ghi audit log', async () => {
      companyService.canCompanyRecruit.mockResolvedValueOnce(false);

      await expect(
        service.getEmployerStudentProfile('user-emp-pending', 'stu-1'),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.student.findFirst).not.toHaveBeenCalled();
      expect(auditLogService.record).not.toHaveBeenCalled();
    });

    it('ném 404 khi hồ sơ ẩn/không tồn tại và không ghi audit log', async () => {
      prisma.student.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.getEmployerStudentProfile('user-emp-1', 'hidden-id'),
      ).rejects.toThrow(NotFoundException);
      expect(auditLogService.record).not.toHaveBeenCalled();
    });

    it('trả chi tiết đã che mờ PII và ghi audit VIEW_PUBLIC_STUDENT_PROFILE không chứa PII', async () => {
      prisma.student.findFirst.mockResolvedValueOnce(
        buildPublicStudentRecord(),
      );

      const res = await service.getEmployerStudentProfile(
        'user-emp-1',
        'stu-1',
      );

      expect(res.statusCode).toBe(200);
      expect(res.data.studentId).toBe('stu-1');
      expect(res.data.experiences[0].companyName).toBe('AGU Tech 091****678');
      expect(res.data.projects[0].projectUrl).toBe(
        'https://github.com/agu-crm/0912345678-demo',
      );
      expect(auditLogService.record).toHaveBeenCalledTimes(1);
      expect(auditLogService.record).toHaveBeenCalledWith({
        actorUserId: 'user-emp-1',
        action: 'VIEW_PUBLIC_STUDENT_PROFILE',
        resourceType: 'STUDENT',
        resourceId: 'stu-1',
        newValues: {
          viewerRole: 'EMPLOYER',
          companyId: 'company-1',
          endpoint: 'EMPLOYER_STUDENT_PROFILES',
        },
      });
    });

    it('vẫn trả 200 nếu ghi audit log gặp lỗi tạm thời (fail-open + log cảnh báo)', async () => {
      const warnSpy = jest
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => undefined);
      prisma.student.findFirst.mockResolvedValueOnce(
        buildPublicStudentRecord(),
      );
      auditLogService.record.mockRejectedValueOnce(new Error('Audit DB down'));

      const res = await service.getEmployerStudentProfile(
        'user-emp-1',
        'stu-1',
      );

      expect(res.statusCode).toBe(200);
      expect(res.data.studentId).toBe('stu-1');
      expect(warnSpy).toHaveBeenCalledTimes(1);
      warnSpy.mockRestore();
    });
  });

  describe('searchPublicCareerProfiles & getPublicCareerProfile', () => {
    it('CAREER_CENTER bỏ qua kiểm tra Company APPROVED và giữ data.total cho Frontend cũ', async () => {
      prisma.userRole.findFirst.mockResolvedValueOnce({ userId: 'user-cc-1' });
      prisma.$queryRaw
        .mockResolvedValueOnce([{ total: 1 }])
        .mockResolvedValueOnce([{ id: 'stu-1' }]);
      prisma.student.findMany.mockResolvedValueOnce([
        buildPublicStudentRecord(),
      ]);

      const res = await service.searchPublicCareerProfiles('user-cc-1', {
        skill: 'NestJS',
      });

      expect(
        companyService.resolveEmployerCompanyIdOrThrow,
      ).not.toHaveBeenCalled();
      expect(res.data.total).toBe(1);
      expect(res.data.meta.total).toBe(1);
      expect(res.data.items).toHaveLength(1);
      expect(auditLogService.record).not.toHaveBeenCalled();
    });

    it('getPublicCareerProfile ghi log VIEW_PUBLIC_STUDENT_PROFILE cho CAREER_CENTER', async () => {
      prisma.userRole.findFirst.mockResolvedValueOnce({ userId: 'user-cc-1' });
      prisma.student.findFirst.mockResolvedValueOnce(
        buildPublicStudentRecord(),
      );

      const res = await service.getPublicCareerProfile('user-cc-1', 'stu-1');

      expect(res.statusCode).toBe(200);
      expect(auditLogService.record).toHaveBeenCalledWith({
        actorUserId: 'user-cc-1',
        action: 'VIEW_PUBLIC_STUDENT_PROFILE',
        resourceType: 'STUDENT',
        resourceId: 'stu-1',
        newValues: {
          viewerRole: 'CAREER_CENTER',
          companyId: null,
          endpoint: 'CAREER_PROFILES',
        },
      });
    });

    it('getPublicCareerProfile trả 404 khi hồ sơ ẩn/không tồn tại và không ghi log', async () => {
      prisma.userRole.findFirst.mockResolvedValueOnce({ userId: 'user-cc-1' });
      prisma.student.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.getPublicCareerProfile('user-cc-1', 'hidden-id'),
      ).rejects.toThrow(NotFoundException);
      expect(auditLogService.record).not.toHaveBeenCalled();
    });
  });
});
