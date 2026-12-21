import 'dotenv/config';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { EmploymentType, JobStatus, PrismaClient, WorkMode } from '@prisma/client';
import { App } from 'supertest/types';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { getTodayInVietnam, parseDateOnlyToUtc } from '../src/common/utils/job-date.util';
import { PrismaService } from '../src/infrastructure/database/prisma.service';
import { JobAutoCloseService } from '../src/modules/job/services/job-auto-close.service';
import { JobService } from '../src/modules/job/services/job.service';

type TestUser = {
  id: string;
  email: string;
  token: string;
};

const JWT_SECRET =
  process.env.JWT_SECRET || 'super_secret_jwt_access_key_agu_crm_2026';
const PREFIX = `m6test-${Date.now()}`;
const todayVn = getTodayInVietnam();
const todayDate = parseDateOnlyToUtc(todayVn);
const expiredDate = new Date(todayDate.getTime() - 24 * 60 * 60 * 1000);
const tomorrowDate = new Date(todayDate.getTime() + 24 * 60 * 60 * 1000);

describe('Module 06 job lifecycle and concurrency (PostgreSQL)', () => {
  let app: INestApplication<App> | undefined;
  let prisma: PrismaService | undefined;
  let employerA: TestUser;
  let employerB: TestUser;
  let employerC: TestUser;
  let careerCenter: TestUser;
  let student: TestUser;
  let admin: TestUser;
  let employerWithoutPermission: TestUser;
  let companyA: { id: string };
  let companyB: { id: string };
  let companyC: { id: string };
  const userIds: string[] = [];
  const companyIds: string[] = [];
  const jobIds: string[] = [];

  async function createUser(
    index: string,
    role: string,
    permissions: string[],
  ): Promise<TestUser> {
    const email = `${PREFIX}.${index}@example.test`;
    const user = await prisma!.user.create({
      data: { email, passwordHash: 'isolated-e2e-test-hash' },
      select: { id: true, email: true },
    });
    userIds.push(user.id);
    const token = await new JwtService().signAsync(
      { sub: user.id, email, roles: [role], permissions },
      { secret: JWT_SECRET, expiresIn: '1h' },
    );
    return { ...user, token };
  }

  async function createCompany(
    name: string,
    verificationStatus: 'APPROVED' | 'SUSPENDED',
  ): Promise<{ id: string }> {
    const company = await prisma!.company.create({
      data: {
        name: `${PREFIX}-${name}`,
        email: `${PREFIX}.${name}@company.test`,
        taxCode: `${PREFIX}-${name}`,
        verificationStatus,
      },
      select: { id: true },
    });
    companyIds.push(company.id);
    return company;
  }

  async function attachEmployer(
    companyId: string,
    user: TestUser,
    index: string,
  ): Promise<void> {
    await prisma!.companyContact.create({
      data: {
        companyId,
        userId: user.id,
        fullName: `${PREFIX} ${index}`,
        email: user.email,
        isPrimary: true,
        isActive: true,
      },
    });
  }

  async function createJob(
    companyId: string,
    creatorId: string,
    overrides: {
      status?: JobStatus;
      deadline?: Date | null;
      rejectionReason?: string | null;
      reviewedBy?: string | null;
      reviewedAt?: Date | null;
      salaryMin?: number | null;
      salaryMax?: number | null;
      title?: string;
    } = {},
  ): Promise<{ id: string }> {
    const job = await prisma!.job.create({
      data: {
        companyId,
        createdBy: creatorId,
        title: overrides.title ?? `${PREFIX} Backend Developer`,
        description: `${PREFIX} Detailed job description`,
        employmentType: EmploymentType.FULL_TIME,
        workMode: WorkMode.REMOTE,
        status: overrides.status ?? JobStatus.DRAFT,
        deadline:
          overrides.deadline === undefined ? tomorrowDate : overrides.deadline,
        salaryMin: overrides.salaryMin ?? null,
        salaryMax: overrides.salaryMax ?? null,
        rejectionReason:
          overrides.rejectionReason ??
          (overrides.status === JobStatus.REJECTED
            ? 'Previous rejection reason'
            : null),
        reviewedBy: overrides.reviewedBy ?? null,
        reviewedAt: overrides.reviewedAt ?? null,
      },
      select: { id: true },
    });
    jobIds.push(job.id);
    return job;
  }

  const auth = (user: TestUser) => `Bearer ${user.token}`;
  const http = () => request(app!.getHttpServer());

  beforeAll(async () => {
    const probe = new PrismaClient();
    let preexistingExpiredCount = 0;
    try {
      await probe.$connect();
      await probe.$queryRaw`SELECT 1`;
      preexistingExpiredCount = await probe.job.count({
        where: {
          status: JobStatus.PUBLISHED,
          deadline: { not: null, lt: todayDate },
        },
      });
    } catch (error: unknown) {
      throw new Error(
        `PostgreSQL test database is unavailable: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    } finally {
      await probe.$disconnect();
    }
    if (preexistingExpiredCount > 0) {
      throw new Error(
        `Safety stop: found ${preexistingExpiredCount} pre-existing expired PUBLISHED job(s); auto-close concurrency tests were not run.`,
      );
    }

    const { Test } = await import('@nestjs/testing');
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    await app.init();
    const database = app.get(PrismaService);
    prisma = database;

    employerA = await createUser('employer-a', 'EMPLOYER', [
      'JOB_CREATE',
      'JOB_UPDATE',
    ]);
    employerB = await createUser('employer-b', 'EMPLOYER', [
      'JOB_CREATE',
      'JOB_UPDATE',
    ]);
    employerC = await createUser('employer-c', 'EMPLOYER', [
      'JOB_CREATE',
      'JOB_UPDATE',
    ]);
    careerCenter = await createUser('career-center', 'CAREER_CENTER', [
      'JOB_APPROVE',
    ]);
    student = await createUser('student', 'STUDENT', []);
    admin = await createUser('admin', 'ADMIN', []);
    employerWithoutPermission = await createUser('employer-no-permission', 'EMPLOYER', []);

    companyA = await createCompany('company-a', 'APPROVED');
    companyB = await createCompany('company-b', 'APPROVED');
    companyC = await createCompany('company-c', 'SUSPENDED');
    await attachEmployer(companyA.id, employerA, 'Employer A');
    await attachEmployer(companyB.id, employerB, 'Employer B');
    await attachEmployer(companyC.id, employerC, 'Employer C');
  }, 120_000);

  afterAll(async () => {
    if (prisma) {
      if (jobIds.length > 0) {
        await prisma.notification.deleteMany({
          where: { resourceId: { in: jobIds } },
        });
        await prisma.activityLog.deleteMany({
          where: { resourceId: { in: jobIds } },
        });
        await prisma.job.deleteMany({ where: { id: { in: jobIds } } });
      }
      if (companyIds.length > 0 || userIds.length > 0) {
        await prisma.companyContact.deleteMany({
          where: {
            OR: [
              ...(companyIds.length > 0
                ? [{ companyId: { in: companyIds } }]
                : []),
              ...(userIds.length > 0 ? [{ userId: { in: userIds } }] : []),
            ],
          },
        });
      }
      if (companyIds.length > 0) {
        await prisma.company.deleteMany({ where: { id: { in: companyIds } } });
      }
      if (userIds.length > 0) {
        await prisma.userRole.deleteMany({ where: { userId: { in: userIds } } });
        await prisma.user.deleteMany({ where: { id: { in: userIds } } });
      }

      const [users, companies, contacts, jobs, activityLogs, notifications] =
        await Promise.all([
          userIds.length > 0
            ? prisma.user.count({ where: { id: { in: userIds } } })
            : 0,
          companyIds.length > 0
            ? prisma.company.count({ where: { id: { in: companyIds } } })
            : 0,
          prisma.companyContact.count({
            where: {
              OR: [
                ...(companyIds.length > 0
                  ? [{ companyId: { in: companyIds } }]
                  : []),
                ...(userIds.length > 0 ? [{ userId: { in: userIds } }] : []),
              ],
            },
          }),
          jobIds.length > 0
            ? prisma.job.count({ where: { id: { in: jobIds } } })
            : 0,
          jobIds.length > 0
            ? prisma.activityLog.count({
                where: { resourceId: { in: jobIds } },
              })
            : 0,
          jobIds.length > 0
            ? prisma.notification.count({
                where: { resourceId: { in: jobIds } },
              })
            : 0,
        ]);
      expect([users, companies, contacts, jobs, activityLogs, notifications]).toEqual(
        [0, 0, 0, 0, 0, 0],
      );
    }
    await app?.close();
  });

  it('enforces JWT, role, permission, IDOR, UUID, and DTO whitelist boundaries', async () => {
    const ownJob = await createJob(companyA.id, employerA.id);

    await http().get('/api/v1/employer/jobs').expect(401);
    await http()
      .get('/api/v1/employer/jobs')
      .set('Authorization', 'Bearer invalid-token')
      .expect(401);
    await http()
      .get('/api/v1/employer/jobs')
      .set('Authorization', auth(student))
      .expect(403);
    await http()
      .post(`/api/v1/career-center/jobs/${ownJob.id}/approve`)
      .set('Authorization', auth(admin))
      .send({})
      .expect(403);
    await http()
      .post('/api/v1/employer/jobs')
      .set('Authorization', auth(employerWithoutPermission))
      .send({
        title: 'Forbidden create',
        description: 'No permission',
        employmentType: EmploymentType.FULL_TIME,
      })
      .expect(403);

    await http()
      .get(`/api/v1/employer/jobs/${ownJob.id}`)
      .set('Authorization', auth(employerB))
      .expect(404);
    await http()
      .get('/api/v1/employer/jobs/not-a-uuid')
      .set('Authorization', auth(employerA))
      .expect(400);

    await http()
      .post('/api/v1/employer/jobs')
      .set('Authorization', auth(employerA))
      .send({
        title: 'Unknown field rejection',
        description: 'The DTO should reject all system fields',
        employmentType: EmploymentType.FULL_TIME,
        status: JobStatus.PUBLISHED,
        companyId: companyA.id,
        createdBy: employerA.id,
        reviewedBy: careerCenter.id,
      })
      .expect(400);
    await http()
      .post('/api/v1/employer/jobs')
      .set('Authorization', auth(employerC))
      .send({
        title: 'Suspended company job',
        description: 'Must not create',
        employmentType: EmploymentType.FULL_TIME,
      })
      .expect(403);
  });

  it('persists explicit SQL NULL and zero salary values for DRAFT and REJECTED jobs', async () => {
    for (const status of [JobStatus.DRAFT, JobStatus.REJECTED]) {
      const job = await createJob(companyA.id, employerA.id, {
        status,
        salaryMin: 1000,
        salaryMax: 2000,
        deadline: tomorrowDate,
        rejectionReason: status === JobStatus.REJECTED ? 'Previous reason' : null,
        reviewedBy: status === JobStatus.REJECTED ? careerCenter.id : null,
        reviewedAt: status === JobStatus.REJECTED ? new Date() : null,
      });

      await http()
        .patch(`/api/v1/employer/jobs/${job.id}`)
        .set('Authorization', auth(employerA))
        .send({ salaryMin: null, salaryMax: null, deadline: null })
        .expect(200);
      let saved = await prisma!.job.findUniqueOrThrow({ where: { id: job.id } });
      expect(saved.salaryMin).toBeNull();
      expect(saved.salaryMax).toBeNull();
      expect(saved.deadline).toBeNull();

      await http()
        .patch(`/api/v1/employer/jobs/${job.id}`)
        .set('Authorization', auth(employerA))
        .send({ salaryMin: 0 })
        .expect(200);
      saved = await prisma!.job.findUniqueOrThrow({ where: { id: job.id } });
      expect(saved.salaryMin?.toString()).toBe('0');
    }
  });

  it('summarizes all job statuses, counts NULL deadline as active, and hides moderation fields', async () => {
    const statuses = [
      JobStatus.DRAFT,
      JobStatus.PENDING_APPROVAL,
      JobStatus.REJECTED,
      JobStatus.CLOSED,
    ];
    for (const status of statuses) {
      await createJob(companyA.id, employerA.id, { status });
    }
    await createJob(companyA.id, employerA.id, {
      status: JobStatus.PUBLISHED,
      deadline: null,
      rejectionReason: 'must not be exposed',
      reviewedBy: careerCenter.id,
      reviewedAt: new Date(),
    });
    await createJob(companyA.id, employerA.id, {
      status: JobStatus.PUBLISHED,
      deadline: todayDate,
    });
    await createJob(companyA.id, employerA.id, {
      status: JobStatus.PUBLISHED,
      deadline: expiredDate,
    });

    const summary = await app!.get(JobService).getCompanyJobSummary(
      companyA.id,
      new Date(),
    );

    expect(summary.byStatus[JobStatus.PUBLISHED]).toBe(3);
    expect(summary.publishedBreakdown).toEqual({ active: 2, expired: 1 });
    expect(
      summary.publishedBreakdown.active + summary.publishedBreakdown.expired,
    ).toBe(summary.byStatus[JobStatus.PUBLISHED]);
    expect(summary.recentJobs.some((job) => job.deadline === null)).toBe(true);
    for (const job of summary.recentJobs) {
      expect(job).not.toHaveProperty('rejectionReason');
      expect(job).not.toHaveProperty('reviewedBy');
      expect(job).not.toHaveProperty('reviewedAt');
    }
  });

  it('serializes two concurrent approvals and approval versus rejection to one transition/log', async () => {
    const approvalJob = await createJob(companyA.id, employerA.id, {
      status: JobStatus.PENDING_APPROVAL,
    });
    const approvalResponses = await Promise.all([
      http()
        .post(`/api/v1/career-center/jobs/${approvalJob.id}/approve`)
        .set('Authorization', auth(careerCenter))
        .send({}),
      http()
        .post(`/api/v1/career-center/jobs/${approvalJob.id}/approve`)
        .set('Authorization', auth(careerCenter))
        .send({}),
    ]);
    expect(
      approvalResponses.map((response) => response.status).sort((a, b) => a - b),
    ).toEqual([200, 409]);
    expect(
      await prisma!.activityLog.count({
        where: { resourceId: approvalJob.id, action: 'APPROVE_JOB' },
      }),
    ).toBe(1);

    const decisionJob = await createJob(companyA.id, employerA.id, {
      status: JobStatus.PENDING_APPROVAL,
    });
    const decisionResponses = await Promise.all([
      http()
        .post(`/api/v1/career-center/jobs/${decisionJob.id}/approve`)
        .set('Authorization', auth(careerCenter))
        .send({}),
      http()
        .post(`/api/v1/career-center/jobs/${decisionJob.id}/reject`)
        .set('Authorization', auth(careerCenter))
        .send({ rejectionReason: 'Concurrency rejection' }),
    ]);
    expect(
      decisionResponses.map((response) => response.status).sort((a, b) => a - b),
    ).toEqual([200, 409]);
    expect(
      await prisma!.activityLog.count({
        where: {
          resourceId: decisionJob.id,
          action: { in: ['APPROVE_JOB', 'REJECT_JOB'] },
        },
      }),
    ).toBe(1);
  });

  it('serializes Career Center/Career Center and Career Center/Employer concurrent closes', async () => {
    const sameRoleJob = await createJob(companyA.id, employerA.id, {
      status: JobStatus.PUBLISHED,
    });
    const sameRoleResponses = await Promise.all([
      http()
        .post(`/api/v1/career-center/jobs/${sameRoleJob.id}/close`)
        .set('Authorization', auth(careerCenter))
        .send({ reason: 'Close race' }),
      http()
        .post(`/api/v1/career-center/jobs/${sameRoleJob.id}/close`)
        .set('Authorization', auth(careerCenter))
        .send({}),
    ]);
    expect(
      sameRoleResponses.map((response) => response.status).sort((a, b) => a - b),
    ).toEqual([200, 409]);
    expect(
      await prisma!.activityLog.count({
        where: { resourceId: sameRoleJob.id, action: 'CLOSE_JOB' },
      }),
    ).toBe(1);

    const crossRoleJob = await createJob(companyA.id, employerA.id, {
      status: JobStatus.PUBLISHED,
    });
    const crossRoleResponses = await Promise.all([
      http()
        .post(`/api/v1/career-center/jobs/${crossRoleJob.id}/close`)
        .set('Authorization', auth(careerCenter))
        .send({}),
      http()
        .post(`/api/v1/employer/jobs/${crossRoleJob.id}/close`)
        .set('Authorization', auth(employerA))
        .send({}),
    ]);
    expect(
      crossRoleResponses.map((response) => response.status).sort((a, b) => a - b),
    ).toEqual([200, 409]);
    expect(
      await prisma!.activityLog.count({
        where: { resourceId: crossRoleJob.id, action: 'CLOSE_JOB' },
      }),
    ).toBe(1);
  });

  it('serializes HTTP close against scheduler auto-close and two scheduler runs', async () => {
    const httpRaceJob = await createJob(companyA.id, employerA.id, {
      status: JobStatus.PUBLISHED,
      deadline: expiredDate,
    });
    const autoClose = app!.get(JobAutoCloseService);
    const [httpResponse, schedulerResult] = await Promise.all([
      http()
        .post(`/api/v1/career-center/jobs/${httpRaceJob.id}/close`)
        .set('Authorization', auth(careerCenter))
        .send({ reason: 'Manual close wins if first' }),
      autoClose.runAutoCloseExpiredJobs(new Date()),
    ]);
    if (httpResponse.status === 200) {
      expect(schedulerResult.skipped).toBeGreaterThanOrEqual(1);
    } else {
      expect(httpResponse.status).toBe(409);
      expect(schedulerResult.closed).toBeGreaterThanOrEqual(1);
    }
    expect(
      await prisma!.activityLog.count({
        where: {
          resourceId: httpRaceJob.id,
          action: { in: ['CLOSE_JOB', 'AUTO_CLOSE_EXPIRED_JOB'] },
        },
      }),
    ).toBe(1);
    await expect(
      prisma!.job.findUniqueOrThrow({
        where: { id: httpRaceJob.id },
        select: { status: true },
      }),
    ).resolves.toMatchObject({ status: JobStatus.CLOSED });

    const schedulerRaceJob = await createJob(companyA.id, employerA.id, {
      status: JobStatus.PUBLISHED,
      deadline: expiredDate,
    });
    const [first, second] = await Promise.all([
      autoClose.runAutoCloseExpiredJobs(new Date()),
      autoClose.runAutoCloseExpiredJobs(new Date()),
    ]);
    expect(first.closed + second.closed).toBe(1);
    expect(first.skipped + second.skipped).toBe(1);
    expect(
      await prisma!.activityLog.count({
        where: {
          resourceId: schedulerRaceJob.id,
          action: 'AUTO_CLOSE_EXPIRED_JOB',
        },
      }),
    ).toBe(1);
  });
});
