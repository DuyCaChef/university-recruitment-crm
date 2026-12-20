import { JobStatus } from '@prisma/client';
import { JobAutoCloseService } from './job-auto-close.service';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { CompanyService } from '../../company/services/company.service';
import { NotificationService } from '../../notification/services/notification.service';

describe('JobAutoCloseService', () => {
  const createMocks = () => {
    const tx = {
      job: {
        updateMany: jest.fn(),
      },
      activityLog: {
        create: jest.fn(),
      },
    };

    const prisma = {
      job: {
        findMany: jest.fn(),
      },
      $transaction: jest.fn((callback: (client: typeof tx) => unknown) =>
        callback(tx),
      ),
    };

    const companyService = {
      resolveCompanyNotificationRecipientUserIds: jest
        .fn()
        .mockResolvedValue(['user-hr-1']),
    };

    const notificationService = {
      createNotification: jest.fn().mockResolvedValue({ id: 'notif-1' }),
    };

    const service = new JobAutoCloseService(
      prisma as unknown as PrismaService,
      companyService as unknown as CompanyService,
      notificationService as unknown as NotificationService,
    );

    return { service, prisma, tx, companyService, notificationService };
  };

  it('TC-07: tính đúng mốc cutoff theo giờ Việt Nam (17:30 UTC = 00:30 hôm sau ở VN)', async () => {
    const { service, prisma } = createMocks();
    prisma.job.findMany.mockResolvedValueOnce([]);

    // 2026-12-20T17:30:00Z -> 2026-12-21 00:30:00+07:00
    const result = await service.runAutoCloseExpiredJobs(
      new Date('2026-12-20T17:30:00.000Z'),
    );

    expect(result).toEqual({
      cutoffDateVn: '2026-12-21',
      scanned: 0,
      closed: 0,
      skipped: 0,
      failed: 0,
    });
    expect(prisma.job.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: JobStatus.PUBLISHED,
          deadline: {
            not: null,
            lt: new Date('2026-12-21T00:00:00.000Z'),
          },
        },
      }),
    );
  });

  it('TC-06 & TC-10: đóng tin quá hạn, ghi ActivityLog/notification; bỏ qua khi count === 0', async () => {
    const { service, prisma, tx, notificationService } = createMocks();
    const expiredDeadline = new Date('2026-12-19T00:00:00.000Z');

    prisma.job.findMany.mockResolvedValueOnce([
      {
        id: 'job-1',
        companyId: 'comp-1',
        title: 'Backend Dev',
        deadline: expiredDeadline,
      },
      {
        id: 'job-2',
        companyId: 'comp-1',
        title: 'QA Engineer',
        deadline: expiredDeadline,
      },
    ]);
    tx.job.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 }); // job-2 vừa bị đóng thủ công/instance khác

    const result = await service.runAutoCloseExpiredJobs(
      new Date('2026-12-20T03:00:00.000Z'),
    );

    expect(result).toEqual({
      cutoffDateVn: '2026-12-20',
      scanned: 2,
      closed: 1,
      skipped: 1,
      failed: 0,
    });
    expect(tx.activityLog.create).toHaveBeenCalledTimes(1);
    expect(tx.activityLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          actorUserId: null,
          action: 'AUTO_CLOSE_EXPIRED_JOB',
          resourceType: 'JOB',
          resourceId: 'job-1',
        }),
      }),
    );
    expect(notificationService.createNotification).toHaveBeenCalledTimes(1);
    expect(notificationService.createNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'JOB_AUTO_CLOSED',
        eventKey: 'JOB_AUTO_CLOSE:job-1:2026-12-19',
      }),
    );
  });

  it('TC-11: lỗi DB ở 1 job không chặn các job còn lại trong batch', async () => {
    const { service, prisma, tx } = createMocks();
    const expiredDeadline = new Date('2026-12-19T00:00:00.000Z');

    prisma.job.findMany.mockResolvedValueOnce([
      {
        id: 'job-ok-1',
        companyId: 'comp-1',
        title: 'Job 1',
        deadline: expiredDeadline,
      },
      {
        id: 'job-err',
        companyId: 'comp-1',
        title: 'Job 2',
        deadline: expiredDeadline,
      },
      {
        id: 'job-ok-2',
        companyId: 'comp-1',
        title: 'Job 3',
        deadline: expiredDeadline,
      },
    ]);
    tx.job.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockRejectedValueOnce(new Error('DB transient error'))
      .mockResolvedValueOnce({ count: 1 });

    const result = await service.runAutoCloseExpiredJobs(
      new Date('2026-12-20T03:00:00.000Z'),
    );

    expect(result).toEqual({
      cutoffDateVn: '2026-12-20',
      scanned: 3,
      closed: 2,
      skipped: 0,
      failed: 1,
    });
    expect(tx.activityLog.create).toHaveBeenCalledTimes(2);
  });
});
