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

  return { service, prisma, tx, companyService };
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
});
