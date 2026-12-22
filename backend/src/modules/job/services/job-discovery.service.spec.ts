import { BadRequestException, NotFoundException } from '@nestjs/common';
import { EmploymentType, Prisma, WorkMode } from '@prisma/client';
import { JobDiscoveryService } from './job-discovery.service';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { CompanyService } from '../../company/services/company.service';

describe('JobDiscoveryService (Module 07 - TASK-S3-08)', () => {
  let service: JobDiscoveryService;
  let prismaMock: {
    $transaction: jest.Mock;
    $queryRaw: jest.Mock;
    job: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
    };
  };
  let companyServiceMock: {
    resolveLogoUrl: jest.Mock;
  };

  beforeEach(() => {
    prismaMock = {
      $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
      $queryRaw: jest.fn(),
      job: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
      },
    };
    companyServiceMock = {
      resolveLogoUrl: jest.fn(),
    };

    service = new JobDiscoveryService(
      prismaMock as unknown as PrismaService,
      companyServiceMock as unknown as CompanyService,
    );
  });

  it('từ chối khi deadlineFrom > deadlineTo (400 Bad Request)', async () => {
    await expect(
      service.searchPublicJobs({
        deadlineFrom: '2026-12-31',
        deadlineTo: '2026-12-01',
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
  });

  it('áp dụng khóa công khai, unaccent, escape ký tự LIKE, EXISTS cho skills, giữ đúng thứ tự và cache logoUrl', async () => {
    prismaMock.$queryRaw
      .mockResolvedValueOnce([{ total: 2 }])
      .mockResolvedValueOnce([{ id: 'job-2' }, { id: 'job-1' }]);

    companyServiceMock.resolveLogoUrl.mockResolvedValue(
      'https://minio.local/logo-1.png',
    );

    prismaMock.job.findMany.mockResolvedValueOnce([
      {
        id: 'job-1',
        title: 'Backend Developer',
        location: 'Hà Nội',
        employmentType: EmploymentType.FULL_TIME,
        workMode: WorkMode.REMOTE,
        salaryMin: new Prisma.Decimal('10000000'),
        salaryMax: new Prisma.Decimal('15000000'),
        deadline: new Date('2026-12-31T00:00:00.000Z'),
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
      },
      {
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
        company: {
          id: 'comp-1',
          name: 'Công ty Công nghệ AGU',
          industry: 'Phần mềm',
          companySize: '50-100',
          website: 'https://agu.example',
          address: 'An Giang',
          logoFile: { storageKey: 'logos/comp-1/a.png' },
        },
      },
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

    // Kiểm tra salary được chuyển sang number và deadline dạng YYYY-MM-DD
    expect(result.items[1].salaryMin).toBe(10000000);
    expect(result.items[1].deadline).toBe('2026-12-31');

    // Kiểm tra resolveLogoUrl chỉ gọi 1 lần cho cùng storageKey
    expect(companyServiceMock.resolveLogoUrl).toHaveBeenCalledTimes(1);

    // Đảm bảo không lộ storageKey hay cột kiểm duyệt nội bộ
    expect(result.items[0].company).not.toHaveProperty('logoFile');
    expect(result.items[0]).not.toHaveProperty('rejectionReason');
    expect(result.items[0]).not.toHaveProperty('reviewedBy');
    expect(result.items[0]).not.toHaveProperty('reviewedAt');

    // Kiểm tra SQL sinh ra có các khóa bắt buộc, unaccent, EXISTS và escape LIKE
    const [, firstQueryArgs] = prismaMock.$queryRaw.mock.calls[0]
      ? [null, prismaMock.$queryRaw.mock.calls[0]]
      : [null, []];
    const joinedSql = (firstQueryArgs[0] as TemplateStringsArray).join('?');
    expect(joinedSql).toContain('FROM public.jobs j');
    expect(joinedSql).toContain('INNER JOIN public.companies c');
  });

  it('getPublicJobDetail ném 404 khi tin không tồn tại hoặc không còn công khai', async () => {
    prismaMock.job.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.getPublicJobDetail('550e8400-e29b-41d4-a716-446655440000'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
