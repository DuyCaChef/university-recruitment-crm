import {
  BadRequestException,
  ConflictException,
  HttpException,
  Type,
  ValidationPipe,
} from '@nestjs/common';
import {
  EmploymentType,
  JobStatus,
  Prisma,
  WorkMode,
  CompanyVerificationStatus,
} from '@prisma/client';
import { CompanyService } from '../../company/services/company.service';
import { AuthService } from '../../auth/services/auth.service';
import { NotificationService } from '../../notification/services/notification.service';
import { StorageService } from '../../../infrastructure/storage/storage.service';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import * as jobDateUtil from '../../../common/utils/job-date.util';
import { CreateJobDto } from '../dto/create-job.dto';
import { CloseJobDto } from '../dto/close-job.dto';
import { UpdateJobDto } from '../dto/update-job.dto';
import { JobService } from './job.service';

const FIXED_NOW = new Date('2026-12-20T17:30:00.000Z');
const TODAY_VN = '2026-12-21';
const EMPLOYER_ID = '11111111-1111-1111-1111-111111111111';
const COMPANY_ID = '22222222-2222-2222-2222-222222222222';
const JOB_ID = '33333333-3333-3333-3333-333333333333';

const validationPipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  transformOptions: {
    enableImplicitConversion: true,
  },
});

async function validateDto<T extends object>(
  dtoClass: Type<T>,
  payload: Record<string, unknown>,
): Promise<T> {
  return validationPipe.transform(payload, {
    type: 'body',
    metatype: dtoClass,
  });
}

function dateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function makeJob(overrides: Record<string, unknown> = {}) {
  return {
    id: JOB_ID,
    companyId: COMPANY_ID,
    createdBy: EMPLOYER_ID,
    title: 'Backend developer',
    description: 'Existing description',
    location: null,
    employmentType: EmploymentType.FULL_TIME,
    workMode: WorkMode.REMOTE,
    salaryMin: null,
    salaryMax: null,
    deadline: dateOnly(TODAY_VN),
    status: JobStatus.DRAFT,
    rejectionReason: null,
    reviewedBy: null,
    reviewedAt: null,
    createdAt: FIXED_NOW,
    updatedAt: FIXED_NOW,
    skills: [],
    ...overrides,
  };
}

function makeCareerCenterJob(overrides: Record<string, unknown> = {}) {
  return {
    ...makeJob(),
    company: {
      id: COMPANY_ID,
      name: 'Example company',
      taxCode: '1234567890',
      email: 'hr@example.com',
      verificationStatus: CompanyVerificationStatus.APPROVED,
      relationshipStatus: 'ACTIVE',
    },
    creator: { id: EMPLOYER_ID, email: 'employer@example.com' },
    reviewer: null,
    ...overrides,
  };
}

function createServiceMocks() {
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: JOB_ID }]),
    job: {
      create: jest.fn().mockResolvedValue({ id: JOB_ID }),
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      update: jest.fn().mockResolvedValue(undefined),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    jobSkill: {
      deleteMany: jest.fn(),
      createMany: jest.fn(),
    },
    activityLog: {
      create: jest.fn().mockResolvedValue(undefined),
    },
  };
  const prisma = {
    $transaction: jest.fn(
      (
        arg:
          ((transaction: typeof tx) => Promise<unknown>) | Promise<unknown>[],
      ) => (Array.isArray(arg) ? Promise.all(arg) : arg(tx)),
    ),
    job: {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      findFirst: jest.fn(),
    },
    user: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    company: {
      findUnique: jest.fn().mockResolvedValue({ name: 'Example company' }),
    },
  };
  const companyService = {
    resolveEmployerCompanyIdOrThrow: jest.fn().mockResolvedValue(COMPANY_ID),
    canCompanyRecruit: jest.fn().mockResolvedValue(true),
    resolveCompanyNotificationRecipientUserIds: jest.fn().mockResolvedValue([]),
  };
  const notificationService = {
    createNotification: jest.fn().mockResolvedValue({ id: 'notification-id' }),
  };
  const service = new JobService(
    prisma as unknown as PrismaService,
    companyService as unknown as CompanyService,
    notificationService as unknown as NotificationService,
  );

  return { service, prisma, tx, companyService, notificationService };
}

describe('JobService Module 06 - TASK-S3-07a', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(FIXED_NOW);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  describe('CreateJobDto and UpdateJobDto validation', () => {
    const blankStringCases = [
      ['title', '   '],
      ['title', '\n\t'],
      ['description', '   '],
      ['description', '\n\t'],
      ['skills', '   '],
      ['skills', '\n\t'],
      ['deadline', '   '],
      ['deadline', '\n\t'],
      ['salaryMin', '   '],
      ['salaryMin', '\n\t'],
      ['salaryMax', '   '],
      ['salaryMax', '\n\t'],
    ] as const;

    it.each(['CreateJobDto', 'UpdateJobDto'] as const)(
      '%s rejects whitespace-only values in all relevant fields',
      async (dtoName) => {
        const dtoClass =
          dtoName === 'CreateJobDto' ? CreateJobDto : UpdateJobDto;

        for (const [field, value] of blankStringCases) {
          const payload: Record<string, unknown> =
            dtoName === 'CreateJobDto'
              ? {
                  title: 'Valid title',
                  description: 'Valid description',
                  employmentType: EmploymentType.INTERNSHIP,
                }
              : {};

          if (field === 'skills') {
            payload.skills = [{ skillName: value }];
          } else {
            payload[field] = value;
          }

          await expect(validateDto(dtoClass, payload)).rejects.toBeInstanceOf(
            BadRequestException,
          );
        }
      },
    );

    it.each([
      ['title', 123],
      ['description', true],
      ['skills', [{ skillName: 456 }]],
      ['deadline', 20261231],
      ['salaryMin', true],
    ])('rejects implicit coercion for %s', async (field, value) => {
      const payload: Record<string, unknown> = {
        title: 'Valid title',
        description: 'Valid description',
        employmentType: EmploymentType.INTERNSHIP,
        [field]: value,
      };

      await expect(validateDto(CreateJobDto, payload)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it.each(['2026-02-30', '31/12/2026', '2026-12-31T00:00:00Z', 'abc'])(
      'rejects invalid date-only deadline %s',
      async (deadline) => {
        await expect(
          validateDto(CreateJobDto, {
            title: 'Valid title',
            description: 'Valid description',
            employmentType: EmploymentType.INTERNSHIP,
            deadline,
          }),
        ).rejects.toBeInstanceOf(BadRequestException);
      },
    );

    it('preserves null and zero in UpdateJobDto', async () => {
      const cleared = await validateDto(UpdateJobDto, {
        salaryMin: null,
        salaryMax: null,
        deadline: null,
      });
      const zero = await validateDto(UpdateJobDto, { salaryMin: 0 });

      expect(cleared).toMatchObject({
        salaryMin: null,
        salaryMax: null,
        deadline: null,
      });
      expect(zero.salaryMin).toBe(0);
    });

    it.each([
      ['title', { title: null }],
      ['description', { description: null }],
      ['employmentType', { employmentType: null }],
      ['skills', { skills: null }],
    ])(
      'rejects null for required UpdateJobDto field %s',
      async (_field, payload) => {
        await expect(validateDto(UpdateJobDto, payload)).rejects.toBeInstanceOf(
          BadRequestException,
        );
      },
    );
  });

  describe('updateJob', () => {
    const context = { userId: EMPLOYER_ID };

    it('rejects an expired PUBLISHED job before update or activity log, even for unchanged description', async () => {
      const { service, tx } = createServiceMocks();
      const current = makeJob({
        status: JobStatus.PUBLISHED,
        deadline: dateOnly('2026-12-20'),
      });
      tx.job.findUniqueOrThrow.mockResolvedValueOnce(current);

      await expect(
        service.updateJob(context, JOB_ID, {
          description: current.description,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(tx.job.update).not.toHaveBeenCalled();
      expect(tx.activityLog.create).not.toHaveBeenCalled();
    });

    it.each([
      ['today', dateOnly(TODAY_VN)],
      ['null', null],
    ])(
      'allows a PUBLISHED description-only update with %s deadline',
      async (_label, deadline) => {
        const { service, tx } = createServiceMocks();
        const current = makeJob({ status: JobStatus.PUBLISHED, deadline });
        const refreshed = makeJob({
          ...current,
          description: 'Updated description',
        });
        tx.job.findUniqueOrThrow
          .mockResolvedValueOnce(current)
          .mockResolvedValueOnce(refreshed);

        const result = await service.updateJob(context, JOB_ID, {
          description: 'Updated description',
        });

        expect(result.description).toBe('Updated description');
        expect(result.isExpired).toBe(false);
      },
    );

    it('reports the PUBLISHED whitelist error before validating a past incoming deadline', async () => {
      const { service, tx } = createServiceMocks();
      tx.job.findUniqueOrThrow.mockResolvedValueOnce(
        makeJob({ status: JobStatus.PUBLISHED, deadline: dateOnly(TODAY_VN) }),
      );

      let thrown: unknown;
      try {
        await service.updateJob(context, JOB_ID, {
          description: 'Updated description',
          deadline: '2020-01-01',
        });
      } catch (error: unknown) {
        thrown = error;
      }

      expect(thrown).toBeInstanceOf(BadRequestException);
      expect((thrown as HttpException).message).toContain('description');
      expect((thrown as HttpException).message).not.toContain('quá hạn');
    });

    it.each([JobStatus.DRAFT, JobStatus.REJECTED])(
      'persists explicit null salary and deadline values for %s',
      async (status) => {
        const { service, tx } = createServiceMocks();
        const current = makeJob({
          status,
          salaryMin: new Prisma.Decimal(1000),
          salaryMax: new Prisma.Decimal(2000),
        });
        const refreshed = makeJob({
          ...current,
          salaryMin: null,
          salaryMax: null,
          deadline: null,
        });
        tx.job.findUniqueOrThrow
          .mockResolvedValueOnce(current)
          .mockResolvedValueOnce(refreshed);

        await service.updateJob(context, JOB_ID, {
          salaryMin: null,
          salaryMax: null,
          deadline: null,
        });

        expect(tx.job.update).toHaveBeenCalledWith(
          expect.objectContaining({
            data: {
              salaryMin: null,
              salaryMax: null,
              deadline: null,
            },
          }),
        );
      },
    );
  });

  describe('derived isExpired values and page date consistency', () => {
    const statuses = [
      JobStatus.PUBLISHED,
      JobStatus.DRAFT,
      JobStatus.PENDING_APPROVAL,
      JobStatus.REJECTED,
      JobStatus.CLOSED,
    ];

    it('derives isExpired for employer and Career Center responses', async () => {
      const { service, prisma } = createServiceMocks();
      const records = [
        makeJob({
          id: 'published-expired',
          status: JobStatus.PUBLISHED,
          deadline: dateOnly('2026-12-20'),
        }),
        makeJob({
          id: 'published-today',
          status: JobStatus.PUBLISHED,
          deadline: dateOnly(TODAY_VN),
        }),
        makeJob({
          id: 'published-no-deadline',
          status: JobStatus.PUBLISHED,
          deadline: null,
        }),
        ...statuses
          .filter((status) => status !== JobStatus.PUBLISHED)
          .map((status) =>
            makeJob({
              id: `status-${status}`,
              status,
              deadline: dateOnly('2026-12-20'),
            }),
          ),
      ];
      const employerPage = { items: records, meta: {} };

      prisma.$transaction.mockResolvedValueOnce([
        records.length,
        records,
      ] as never);
      const employerResult = await service.getMyJobs(EMPLOYER_ID, {});
      const employerItems = employerResult.items;

      expect(employerItems.map((job) => job.isExpired)).toEqual([
        true,
        false,
        false,
        false,
        false,
        false,
        false,
      ]);
      expect(employerPage.items).toHaveLength(records.length);

      prisma.$transaction.mockResolvedValueOnce([
        records.length,
        records.map((job) => makeCareerCenterJob(job)),
      ] as never);
      const careerCenterResult = await service.getReviewQueue({
        status: 'ALL',
      } as never);

      expect(careerCenterResult.items.map((job) => job.isExpired)).toEqual([
        true,
        false,
        false,
        false,
        false,
        false,
        false,
      ]);
    });

    it('uses one todayVn value for all items on each page', async () => {
      const todaySpy = jest
        .spyOn(jobDateUtil, 'getTodayInVietnam')
        .mockReturnValue(TODAY_VN);
      const { service, prisma } = createServiceMocks();
      const jobs = [
        makeJob({
          status: JobStatus.PUBLISHED,
          deadline: dateOnly('2026-12-20'),
        }),
        makeJob({
          id: 'second-job',
          status: JobStatus.PUBLISHED,
          deadline: dateOnly(TODAY_VN),
        }),
      ];

      prisma.$transaction.mockResolvedValueOnce([2, jobs] as never);
      await service.getMyJobs(EMPLOYER_ID, {});
      expect(todaySpy).toHaveBeenCalledTimes(1);

      todaySpy.mockClear();
      prisma.$transaction.mockResolvedValueOnce([
        2,
        jobs.map((job) => makeCareerCenterJob(job)),
      ] as never);
      await service.getReviewQueue({ status: 'ALL' } as never);
      expect(todaySpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('transaction contract and deadline boundary', () => {
    it.each([
      [
        'expired deadline',
        dateOnly('2026-12-20'),
        {
          eligible: false,
          reason: 'DEADLINE_EXPIRED',
          job: {
            id: JOB_ID,
            companyId: COMPANY_ID,
            title: 'Backend developer',
            status: JobStatus.PUBLISHED,
            deadline: '2026-12-20',
          },
        },
      ],
      [
        'deadline today',
        dateOnly(TODAY_VN),
        {
          eligible: true,
          reason: null,
          job: {
            id: JOB_ID,
            companyId: COMPANY_ID,
            title: 'Backend developer',
            status: JobStatus.PUBLISHED,
            deadline: TODAY_VN,
          },
        },
      ],
    ])(
      'evaluates application eligibility at %s using the supplied transaction',
      async (_label, deadline, expected) => {
        const { service, prisma, tx, companyService } = createServiceMocks();
        tx.job.findUnique.mockResolvedValue(
          makeJob({ status: JobStatus.PUBLISHED, deadline }),
        );

        const result = await service.evaluateJobApplicationEligibility(
          JOB_ID,
          FIXED_NOW,
          tx as never,
        );

        expect(result).toEqual(expected);
        expect(tx.job.findUnique).toHaveBeenCalledTimes(1);
        expect(prisma.job.findUnique).not.toHaveBeenCalled();
        if (expected.eligible) {
          expect(companyService.canCompanyRecruit).toHaveBeenCalledWith(
            COMPANY_ID,
            tx,
          );
        } else {
          expect(companyService.canCompanyRecruit).not.toHaveBeenCalled();
        }
      },
    );

    it('rejects approval when the PENDING_APPROVAL deadline is expired', async () => {
      const { service, prisma, tx, companyService } = createServiceMocks();
      prisma.job.findUnique.mockResolvedValue({
        id: JOB_ID,
        companyId: COMPANY_ID,
        status: JobStatus.PENDING_APPROVAL,
      });
      tx.job.findUniqueOrThrow.mockResolvedValue(
        makeCareerCenterJob({
          status: JobStatus.PENDING_APPROVAL,
          deadline: dateOnly('2026-12-20'),
        }),
      );

      await expect(
        service.approveJob({ userId: 'reviewer-id' }, JOB_ID),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(companyService.canCompanyRecruit).toHaveBeenCalledWith(COMPANY_ID);
      expect(tx.job.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('CompanyService transaction contract', () => {
    it('reads company through the supplied transaction client', async () => {
      const prisma = {
        company: { findUnique: jest.fn() },
      };
      const tx = {
        company: {
          findUnique: jest.fn().mockResolvedValue({
            verificationStatus: CompanyVerificationStatus.APPROVED,
          }),
        },
      };
      const companyService = new CompanyService(
        prisma as unknown as PrismaService,
        {} as StorageService,
        {} as NotificationService,
        {} as AuthService,
      );

      await expect(
        companyService.canCompanyRecruit(COMPANY_ID, tx as never),
      ).resolves.toBe(true);

      expect(tx.company.findUnique).toHaveBeenCalledWith({
        where: { id: COMPANY_ID },
        select: { verificationStatus: true },
      });
      expect(prisma.company.findUnique).not.toHaveBeenCalled();
    });
  });

  describe('getCompanyJobSummary', () => {
    function createSummaryServiceMocks() {
      const tx = {
        job: {
          groupBy: jest.fn().mockResolvedValue([]),
          count: jest.fn().mockResolvedValue(0),
          findMany: jest.fn().mockResolvedValue([]),
        },
      };
      const prisma = {
        $transaction: jest.fn(
          (
            callback: (transaction: typeof tx) => Promise<unknown>,
            _options?: unknown,
          ) => callback(tx),
        ),
        job: {
          groupBy: jest.fn(),
          count: jest.fn(),
          findMany: jest.fn(),
        },
      };
      const service = new JobService(
        prisma as unknown as PrismaService,
        {} as CompanyService,
        {} as NotificationService,
      );

      return { service, prisma, tx };
    }

    it('returns zeros and empty array when company has no jobs', async () => {
      const { service, prisma, tx } = createSummaryServiceMocks();

      const result = await service.getCompanyJobSummary(COMPANY_ID, FIXED_NOW);

      expect(result).toEqual({
        companyId: COMPANY_ID,
        referenceDateVn: TODAY_VN,
        total: 0,
        byStatus: {
          [JobStatus.DRAFT]: 0,
          [JobStatus.PENDING_APPROVAL]: 0,
          [JobStatus.PUBLISHED]: 0,
          [JobStatus.REJECTED]: 0,
          [JobStatus.CLOSED]: 0,
        },
        publishedBreakdown: { active: 0, expired: 0 },
        recentJobs: [],
      });
      expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      });
      expect(tx.job.groupBy).toHaveBeenCalledTimes(1);
      expect(tx.job.count).toHaveBeenCalledTimes(1);
      expect(tx.job.findMany).toHaveBeenCalledTimes(1);
    });

    it('counts all 5 statuses, splits PUBLISHED by Vietnam date, caps at 5 recent jobs and hides review columns', async () => {
      const { service, tx } = createSummaryServiceMocks();
      tx.job.groupBy.mockResolvedValue([
        { status: JobStatus.DRAFT, _count: { _all: 2 } },
        { status: JobStatus.PENDING_APPROVAL, _count: { _all: 1 } },
        { status: JobStatus.PUBLISHED, _count: { _all: 4 } },
        { status: JobStatus.REJECTED, _count: { _all: 3 } },
        { status: JobStatus.CLOSED, _count: { _all: 5 } },
      ]);
      // Trong 4 tin PUBLISHED có 1 tin deadline < 2026-12-21 (quá hạn), 3 tin còn hạn (gồm cả deadline = 2026-12-21 và null)
      tx.job.count.mockResolvedValue(1);
      tx.job.findMany.mockResolvedValue([
        {
          id: 'job-expired',
          title: 'Expired published job',
          location: 'An Giang',
          employmentType: EmploymentType.INTERNSHIP,
          workMode: WorkMode.ONSITE,
          salaryMin: new Prisma.Decimal(3000000),
          salaryMax: new Prisma.Decimal(5000000),
          deadline: dateOnly('2026-12-20'),
          status: JobStatus.PUBLISHED,
          createdAt: FIXED_NOW,
          updatedAt: FIXED_NOW,
          // Giả lập nếu nguồn trả thừa thì mapper vẫn không được làm lộ
          rejectionReason: 'Secret reason',
          reviewedBy: 'secret-reviewer-id',
          reviewedAt: FIXED_NOW,
        },
        {
          id: 'job-today',
          title: 'Deadline today job',
          location: null,
          employmentType: EmploymentType.FULL_TIME,
          workMode: WorkMode.REMOTE,
          salaryMin: null,
          salaryMax: null,
          deadline: dateOnly(TODAY_VN),
          status: JobStatus.PUBLISHED,
          createdAt: FIXED_NOW,
          updatedAt: FIXED_NOW,
        },
        {
          id: 'job-null-deadline',
          title: 'No deadline job',
          location: null,
          employmentType: EmploymentType.PART_TIME,
          workMode: null,
          salaryMin: null,
          salaryMax: null,
          deadline: null,
          status: JobStatus.PUBLISHED,
          createdAt: FIXED_NOW,
          updatedAt: FIXED_NOW,
        },
      ]);

      const result = await service.getCompanyJobSummary(COMPANY_ID, FIXED_NOW);

      expect(result.total).toBe(15);
      expect(result.byStatus).toEqual({
        [JobStatus.DRAFT]: 2,
        [JobStatus.PENDING_APPROVAL]: 1,
        [JobStatus.PUBLISHED]: 4,
        [JobStatus.REJECTED]: 3,
        [JobStatus.CLOSED]: 5,
      });
      expect(result.publishedBreakdown).toEqual({ active: 3, expired: 1 });
      expect(
        result.publishedBreakdown.active + result.publishedBreakdown.expired,
      ).toBe(result.byStatus[JobStatus.PUBLISHED]);

      // Kiểm tra tham số truy vấn DB: hạn theo UTC+7, take = 5, loại 3 cột kiểm duyệt khỏi select
      expect(tx.job.count).toHaveBeenCalledWith({
        where: {
          companyId: COMPANY_ID,
          status: JobStatus.PUBLISHED,
          deadline: { lt: dateOnly(TODAY_VN) },
        },
      });

      const findManyArg = tx.job.findMany.mock.calls[0][0] as {
        take: number;
        orderBy: unknown;
        select: Record<string, boolean>;
      };
      expect(findManyArg.take).toBe(5);
      expect(findManyArg.orderBy).toEqual([
        { createdAt: 'desc' },
        { id: 'desc' },
      ]);
      expect(findManyArg.select).not.toHaveProperty('rejectionReason');
      expect(findManyArg.select).not.toHaveProperty('reviewedBy');
      expect(findManyArg.select).not.toHaveProperty('reviewedAt');

      // Kiểm tra output đã convert Decimal, format DATE, tính isExpired và không lộ cột nội bộ
      expect(result.recentJobs[0].salaryMin).toBe(3000000);
      expect(result.recentJobs[0].deadline).toBe('2026-12-20');
      expect(result.recentJobs[0].isExpired).toBe(true);
      expect(result.recentJobs[1].isExpired).toBe(false);
      expect(result.recentJobs[2].isExpired).toBe(false);
      for (const item of result.recentJobs) {
        expect(item).not.toHaveProperty('rejectionReason');
        expect(item).not.toHaveProperty('reviewedBy');
        expect(item).not.toHaveProperty('reviewedAt');
      }
    });

    it('uses caller transaction client directly without starting a nested transaction', async () => {
      const { service, prisma, tx } = createSummaryServiceMocks();
      tx.job.groupBy.mockResolvedValue([
        { status: JobStatus.PUBLISHED, _count: { _all: 1 } },
      ]);
      tx.job.count.mockResolvedValue(2); // Mô phỏng lệch snapshot khi caller dùng READ COMMITTED

      const result = await service.getCompanyJobSummary(
        COMPANY_ID,
        FIXED_NOW,
        tx as never,
      );

      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(result.publishedBreakdown).toEqual({ active: 0, expired: 1 });
    });
  });

  describe('CloseJobDto validation', () => {
    it('trims a valid reason and normalizes null or whitespace to null', async () => {
      await expect(
        validateDto(CloseJobDto, { reason: '  Policy violation  ' }),
      ).resolves.toMatchObject({ reason: 'Policy violation' });
      await expect(
        validateDto(CloseJobDto, { reason: null }),
      ).resolves.toMatchObject({ reason: null });
      await expect(
        validateDto(CloseJobDto, { reason: '   ' }),
      ).resolves.toMatchObject({ reason: null });
    });

    it.each([123, true])('rejects non-string reason %p', async (reason) => {
      await expect(
        validateDto(CloseJobDto, { reason }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects a reason longer than 500 characters and unknown fields', async () => {
      await expect(
        validateDto(CloseJobDto, { reason: 'x'.repeat(501) }),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        validateDto(CloseJobDto, { reason: 'valid', status: JobStatus.CLOSED }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('createJob', () => {
    const context = { userId: EMPLOYER_ID };
    const payload = {
      title: ' Backend role ',
      description: ' Build services ',
      employmentType: EmploymentType.FULL_TIME,
    };

    it('forbids creation when the company is not approved', async () => {
      const { service, companyService, prisma } = createServiceMocks();
      companyService.canCompanyRecruit.mockResolvedValue(false);

      await expect(service.createJob(context, payload)).rejects.toMatchObject({
        status: 403,
      });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it.each([
      [{ salaryMin: -1 }, 'negative salary'],
      [{ salaryMin: 500, salaryMax: 400 }, 'inverted salary range'],
      [{ deadline: '2026-12-20' }, 'expired deadline'],
      [
        {
          skills: [
            { skillName: 'TypeScript' },
            { skillName: 'typescript' },
          ],
        },
        'case-insensitive duplicate skills',
      ],
    ])('rejects %s', async (extra, _label) => {
      const { service, prisma } = createServiceMocks();

      await expect(
        service.createJob(context, { ...payload, ...extra } as CreateJobDto),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('creates a DRAFT job and records CREATE_JOB', async () => {
      const { service, tx } = createServiceMocks();
      tx.job.findUniqueOrThrow.mockResolvedValueOnce(
        makeJob({ title: 'Backend role', description: 'Build services' }),
      );

      await service.createJob(context, payload);

      expect(tx.job.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: JobStatus.DRAFT }),
        }),
      );
      expect(tx.activityLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ action: 'CREATE_JOB' }),
        }),
      );
    });
  });

  describe('getMyJobDetail and update lifecycle', () => {
    const context = { userId: EMPLOYER_ID };

    it('returns 404 when getMyJobDetail cannot find a job owned by the employer', async () => {
      const { service, prisma } = createServiceMocks();
      prisma.job.findFirst.mockResolvedValue(null);

      await expect(service.getMyJobDetail(EMPLOYER_ID, JOB_ID)).rejects.toMatchObject({
        status: 404,
      });
    });

    it('returns 404 for an update attempted against another company job', async () => {
      const { service, tx } = createServiceMocks();
      tx.$queryRaw.mockResolvedValueOnce([]);

      await expect(
        service.updateJob(context, JOB_ID, { title: 'Changed' }),
      ).rejects.toMatchObject({ status: 404 });
    });

    it.each([JobStatus.DRAFT, JobStatus.REJECTED])(
      'keeps review metadata when updating a %s job',
      async (status) => {
        const { service, tx } = createServiceMocks();
        const current = makeJob({
          status,
          rejectionReason: 'Previous feedback',
          reviewedBy: 'reviewer-id',
          reviewedAt: FIXED_NOW,
        });
        tx.job.findUniqueOrThrow
          .mockResolvedValueOnce(current)
          .mockResolvedValueOnce(current);

        const result = await service.updateJob(context, JOB_ID, {
          title: 'Updated title',
        });

        expect(result).toMatchObject({
          status,
          rejectionReason: 'Previous feedback',
          reviewedBy: 'Career Center',
          reviewedAt: FIXED_NOW,
        });
      },
    );

    it.each([JobStatus.PENDING_APPROVAL, JobStatus.CLOSED])(
      'rejects updates to a %s job',
      async (status) => {
        const { service, tx } = createServiceMocks();
        tx.job.findUniqueOrThrow.mockResolvedValueOnce(makeJob({ status }));

        await expect(
          service.updateJob(context, JOB_ID, { title: 'Updated title' }),
        ).rejects.toBeInstanceOf(BadRequestException);
      },
    );

    it('rejects an empty update payload before opening a transaction', async () => {
      const { service, prisma } = createServiceMocks();

      await expect(
        service.updateJob(context, JOB_ID, {}),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('does not write an update or activity log when no field changes', async () => {
      const { service, tx } = createServiceMocks();
      const current = makeJob();
      tx.job.findUniqueOrThrow.mockResolvedValueOnce(current);

      await service.updateJob(context, JOB_ID, { title: current.title });

      expect(tx.job.update).not.toHaveBeenCalled();
      expect(tx.activityLog.create).not.toHaveBeenCalled();
    });
  });

  describe('submitJob', () => {
    const context = { userId: EMPLOYER_ID };

    it('submits a DRAFT and records SUBMIT_JOB', async () => {
      const { service, tx } = createServiceMocks();
      tx.job.findUniqueOrThrow
        .mockResolvedValueOnce(makeJob())
        .mockResolvedValueOnce(makeJob({ status: JobStatus.PENDING_APPROVAL }));

      await service.submitJob(context, JOB_ID);

      expect(tx.job.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: JobStatus.PENDING_APPROVAL }),
        }),
      );
      expect(tx.activityLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ action: 'SUBMIT_JOB' }),
        }),
      );
    });

    it('resubmits REJECTED while preserving the previous rejection reason', async () => {
      const { service, tx } = createServiceMocks();
      const rejected = makeJob({
        status: JobStatus.REJECTED,
        rejectionReason: 'Please revise',
      });
      tx.job.findUniqueOrThrow
        .mockResolvedValueOnce(rejected)
        .mockResolvedValueOnce({
          ...rejected,
          status: JobStatus.PENDING_APPROVAL,
        });

      await service.submitJob(context, JOB_ID);

      const updateData = tx.job.updateMany.mock.calls[0][0].data;
      expect(updateData).not.toHaveProperty('rejectionReason');
      expect(tx.activityLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'RESUBMIT_JOB',
            newValues: expect.objectContaining({
              previousRejectionReason: 'Please revise',
            }),
          }),
        }),
      );
    });

    it('forbids a suspended company and rejects repeated or invalid-state submissions', async () => {
      const suspended = createServiceMocks();
      suspended.companyService.canCompanyRecruit.mockResolvedValue(false);
      await expect(
        suspended.service.submitJob(context, JOB_ID),
      ).rejects.toMatchObject({ status: 403 });

      const repeated = createServiceMocks();
      repeated.tx.job.findUniqueOrThrow.mockResolvedValueOnce(
        makeJob({ status: JobStatus.PENDING_APPROVAL }),
      );
      await expect(
        repeated.service.submitJob(context, JOB_ID),
      ).rejects.toMatchObject({ status: 409 });
    });

    it('rejects an expired deadline and isolates notification errors after commit', async () => {
      const expired = createServiceMocks();
      expired.tx.job.findUniqueOrThrow.mockResolvedValueOnce(
        makeJob({ deadline: dateOnly('2026-12-20') }),
      );
      await expect(
        expired.service.submitJob(context, JOB_ID),
      ).rejects.toBeInstanceOf(BadRequestException);

      const success = createServiceMocks();
      success.tx.job.findUniqueOrThrow
        .mockResolvedValueOnce(makeJob())
        .mockResolvedValueOnce(makeJob({ status: JobStatus.PENDING_APPROVAL }));
      success.prisma.user = {
        findMany: jest.fn().mockRejectedValue(new Error('notification lookup failed')),
      };
      success.prisma.company = {
        findUnique: jest.fn().mockResolvedValue({ name: 'Example company' }),
      };

      await expect(
        success.service.submitJob(context, JOB_ID),
      ).resolves.toMatchObject({ status: JobStatus.PENDING_APPROVAL });
      expect(success.tx.activityLog.create).toHaveBeenCalledTimes(1);
    });
  });

  describe('approveJob and rejectJob', () => {
    const context = { userId: 'career-center-id' };

    it('approves a valid job, clears rejectionReason, and records APPROVE_JOB', async () => {
      const { service, prisma, tx } = createServiceMocks();
      prisma.job.findUnique.mockResolvedValueOnce({
        id: JOB_ID,
        companyId: COMPANY_ID,
        status: JobStatus.PENDING_APPROVAL,
      });
      tx.job.findUniqueOrThrow
        .mockResolvedValueOnce(
          makeCareerCenterJob({
            status: JobStatus.PENDING_APPROVAL,
            rejectionReason: 'Old rejection',
          }),
        )
        .mockResolvedValueOnce(
          makeCareerCenterJob({
            status: JobStatus.PUBLISHED,
            rejectionReason: null,
            reviewedBy: context.userId,
            reviewedAt: FIXED_NOW,
          }),
        );

      await service.approveJob(context, JOB_ID);

      expect(tx.job.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: JobStatus.PUBLISHED,
            rejectionReason: null,
          }),
        }),
      );
      expect(tx.activityLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ action: 'APPROVE_JOB' }),
        }),
      );
    });

    it('rejects approval for a wrong state, suspended company, or invalid core content', async () => {
      const wrongState = createServiceMocks();
      wrongState.prisma.job.findUnique.mockResolvedValueOnce({
        id: JOB_ID,
        companyId: COMPANY_ID,
        status: JobStatus.PUBLISHED,
      });
      await expect(
        wrongState.service.approveJob(context, JOB_ID),
      ).rejects.toMatchObject({ status: 409 });

      const suspended = createServiceMocks();
      suspended.prisma.job.findUnique.mockResolvedValueOnce({
        id: JOB_ID,
        companyId: COMPANY_ID,
        status: JobStatus.PENDING_APPROVAL,
      });
      suspended.companyService.canCompanyRecruit.mockResolvedValue(false);
      await expect(
        suspended.service.approveJob(context, JOB_ID),
      ).rejects.toMatchObject({ status: 409 });

      const invalid = createServiceMocks();
      invalid.prisma.job.findUnique.mockResolvedValueOnce({
        id: JOB_ID,
        companyId: COMPANY_ID,
        status: JobStatus.PENDING_APPROVAL,
      });
      invalid.tx.job.findUniqueOrThrow.mockResolvedValueOnce(
        makeCareerCenterJob({
          status: JobStatus.PENDING_APPROVAL,
          title: '   ',
        }),
      );
      await expect(
        invalid.service.approveJob(context, JOB_ID),
      ).rejects.toMatchObject({ status: 409 });
    });

    it('rejects a blank reason and accepts rejection for suspended companies and expired jobs', async () => {
      const { service, tx } = createServiceMocks();
      await expect(
        service.rejectJob(context, JOB_ID, { rejectionReason: '   ' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(tx.job.updateMany).not.toHaveBeenCalled();

      const allowed = createServiceMocks();
      allowed.tx.job.findUniqueOrThrow
        .mockResolvedValueOnce(
          makeCareerCenterJob({
            status: JobStatus.PENDING_APPROVAL,
            deadline: dateOnly('2026-12-20'),
            company: {
              ...makeCareerCenterJob().company,
              verificationStatus: CompanyVerificationStatus.SUSPENDED,
            },
          }),
        )
        .mockResolvedValueOnce(
          makeCareerCenterJob({
            status: JobStatus.REJECTED,
            rejectionReason: 'Please update',
          }),
        );

      await expect(
        allowed.service.rejectJob(context, JOB_ID, {
          rejectionReason: '  Please update  ',
        }),
      ).resolves.toMatchObject({ status: JobStatus.REJECTED });
      expect(allowed.tx.activityLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'REJECT_JOB',
            newValues: expect.objectContaining({
              rejectionReason: 'Please update',
            }),
          }),
        }),
      );
    });
  });

  describe('closeJobByEmployer and closeJobByCareerCenter', () => {
    const employerContext = { userId: EMPLOYER_ID };
    const reviewerContext = { userId: 'career-center-id' };

    it('closes expired PUBLISHED jobs for an employer and records wasDeadlineExpired', async () => {
      const { service, tx, companyService } = createServiceMocks();
      companyService.canCompanyRecruit.mockResolvedValue(false);
      const expired = makeJob({
        status: JobStatus.PUBLISHED,
        deadline: dateOnly('2026-12-20'),
      });
      tx.job.findUniqueOrThrow
        .mockResolvedValueOnce(expired)
        .mockResolvedValueOnce({ ...expired, status: JobStatus.CLOSED });

      await service.closeJobByEmployer(employerContext, JOB_ID);

      expect(tx.activityLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'CLOSE_JOB',
            newValues: expect.objectContaining({ wasDeadlineExpired: true }),
          }),
        }),
      );
      expect(companyService.canCompanyRecruit).not.toHaveBeenCalled();
    });

    it('returns 404 for another company and 409 for invalid or already closed status', async () => {
      const notOwned = createServiceMocks();
      notOwned.tx.$queryRaw.mockResolvedValueOnce([]);
      await expect(
        notOwned.service.closeJobByEmployer(employerContext, JOB_ID),
      ).rejects.toMatchObject({ status: 404 });

      for (const status of [JobStatus.DRAFT, JobStatus.CLOSED]) {
        const invalid = createServiceMocks();
        invalid.tx.job.findUniqueOrThrow.mockResolvedValueOnce(
          makeJob({ status }),
        );
        await expect(
          invalid.service.closeJobByEmployer(employerContext, JOB_ID),
        ).rejects.toMatchObject({ status: 409 });
      }
    });

    it('preserves review metadata and writes the Career Center close reason to the log', async () => {
      const { service, tx } = createServiceMocks();
      const published = makeCareerCenterJob({
        status: JobStatus.PUBLISHED,
        rejectionReason: 'Prior reason',
        reviewedBy: 'reviewer-id',
        reviewedAt: FIXED_NOW,
        deadline: dateOnly('2026-12-20'),
        company: {
          ...makeCareerCenterJob().company,
          verificationStatus: CompanyVerificationStatus.SUSPENDED,
        },
      });
      tx.job.findUniqueOrThrow
        .mockResolvedValueOnce(published)
        .mockResolvedValueOnce({ ...published, status: JobStatus.CLOSED });

      const result = await service.closeJobByCareerCenter(
        reviewerContext,
        JOB_ID,
        { reason: '  Policy breach  ' },
      );

      expect(result).toMatchObject({
        rejectionReason: 'Prior reason',
        reviewedBy: 'reviewer-id',
        reviewedAt: FIXED_NOW,
      });
      expect(tx.activityLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'CLOSE_JOB',
            newValues: expect.objectContaining({
              reason: 'Policy breach',
              wasDeadlineExpired: true,
            }),
          }),
        }),
      );
    });

    it('succeeds with no active HR recipients and isolates sync and async notification failures', async () => {
      const noRecipients = createServiceMocks();
      const published = makeCareerCenterJob({ status: JobStatus.PUBLISHED });
      noRecipients.tx.job.findUniqueOrThrow
        .mockResolvedValueOnce(published)
        .mockResolvedValueOnce({ ...published, status: JobStatus.CLOSED });
      noRecipients.companyService.resolveCompanyNotificationRecipientUserIds.mockResolvedValue(
        [],
      );
      await expect(
        noRecipients.service.closeJobByCareerCenter(reviewerContext, JOB_ID),
      ).resolves.toMatchObject({ status: JobStatus.CLOSED });

      for (const notification of [
        jest.fn(() => {
          throw new Error('sync notification failure');
        }),
        jest.fn().mockRejectedValue(new Error('async notification failure')),
      ]) {
        const failingNotification = createServiceMocks();
        failingNotification.companyService.resolveCompanyNotificationRecipientUserIds.mockResolvedValue(
          [EMPLOYER_ID],
        );
        failingNotification.notificationService.createNotification = notification;
        failingNotification.tx.job.findUniqueOrThrow
          .mockResolvedValueOnce(published)
          .mockResolvedValueOnce({ ...published, status: JobStatus.CLOSED });

        await expect(
          failingNotification.service.closeJobByCareerCenter(
            reviewerContext,
            JOB_ID,
          ),
        ).resolves.toMatchObject({ status: JobStatus.CLOSED });
        expect(failingNotification.tx.activityLog.create).toHaveBeenCalledTimes(
          1,
        );
      }
    });
  });

  describe('evaluateJobApplicationEligibility branch coverage', () => {
    it('returns the exact reason for all five blocked branches and allows eligible jobs', async () => {
      const missing = createServiceMocks();
      missing.prisma.job.findUnique.mockResolvedValueOnce(null);
      await expect(
        missing.service.evaluateJobApplicationEligibility(JOB_ID, FIXED_NOW),
      ).resolves.toMatchObject({ eligible: false, reason: 'JOB_NOT_FOUND' });

      const cases = [
        [JobStatus.CLOSED, null, true, 'JOB_CLOSED'],
        [JobStatus.DRAFT, null, true, 'JOB_NOT_PUBLISHED'],
        [JobStatus.PUBLISHED, dateOnly('2026-12-20'), true, 'DEADLINE_EXPIRED'],
      ] as const;
      for (const [status, deadline, companyEligible, reason] of cases) {
        const mocked = createServiceMocks();
        mocked.prisma.job.findUnique.mockResolvedValueOnce(
          makeJob({ status, deadline }),
        );
        mocked.companyService.canCompanyRecruit.mockResolvedValue(
          companyEligible,
        );
        await expect(
          mocked.service.evaluateJobApplicationEligibility(JOB_ID, FIXED_NOW),
        ).resolves.toMatchObject({ eligible: false, reason });
      }

      const ineligibleCompany = createServiceMocks();
      ineligibleCompany.prisma.job.findUnique.mockResolvedValueOnce(
        makeJob({ status: JobStatus.PUBLISHED, deadline: null }),
      );
      ineligibleCompany.companyService.canCompanyRecruit.mockResolvedValue(
        false,
      );
      await expect(
        ineligibleCompany.service.evaluateJobApplicationEligibility(
          JOB_ID,
          FIXED_NOW,
        ),
      ).resolves.toMatchObject({
        eligible: false,
        reason: 'COMPANY_NOT_ELIGIBLE',
      });

      const eligible = createServiceMocks();
      eligible.prisma.job.findUnique.mockResolvedValueOnce(
        makeJob({ status: JobStatus.PUBLISHED, deadline: null }),
      );
      await expect(
        eligible.service.evaluateJobApplicationEligibility(JOB_ID, FIXED_NOW),
      ).resolves.toMatchObject({ eligible: true, reason: null });
    });
  });
});
