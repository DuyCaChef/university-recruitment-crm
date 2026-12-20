import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { JobStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { CompanyService } from '../../company/services/company.service';
import { NotificationService } from '../../notification/services/notification.service';
import {
  formatDateOnly,
  getTodayInVietnam,
  parseDateOnlyToUtc,
  VIETNAM_TIMEZONE,
} from '../../../common/utils/job-date.util';

const AUTO_CLOSE_CRON_EXPRESSION = '0 * * * *'; // Mỗi đầu giờ theo múi giờ Asia/Ho_Chi_Minh
const AUTO_CLOSE_BATCH_SIZE = 100;
const AUTO_CLOSE_MAX_ITERATIONS = 500; // Giới hạn an toàn tối đa 50.000 bản ghi/lần chạy

export interface AutoCloseBatchResult {
  cutoffDateVn: string;
  scanned: number;
  closed: number;
  skipped: number;
  failed: number;
}

interface ExpiredJobCandidate {
  id: string;
  companyId: string;
  title: string;
  deadline: Date | null;
}

@Injectable()
export class JobAutoCloseService {
  private readonly logger = new Logger(JobAutoCloseService.name);
  private isRunning = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly companyService: CompanyService,
    private readonly notificationService: NotificationService,
  ) {}

  /**
   * Entry point do @nestjs/schedule kích hoạt mỗi đầu giờ theo múi giờ Asia/Ho_Chi_Minh.
   * Cờ isRunning ngăn hai tick chồng chéo trên cùng một instance Node.js.
   */
  @Cron(AUTO_CLOSE_CRON_EXPRESSION, {
    name: 'job-auto-close-expired',
    timeZone: VIETNAM_TIMEZONE,
  })
  async handleScheduledAutoClose(): Promise<void> {
    if (this.isRunning) {
      this.logger.warn(
        'Bỏ qua lượt chạy Auto-close do lượt trước trên instance này vẫn đang thực thi.',
      );
      return;
    }

    this.isRunning = true;
    try {
      await this.runAutoCloseExpiredJobs(new Date());
    } catch (error: unknown) {
      this.logger.error(
        `Lỗi tổng quát trong tác vụ Auto-close tin tuyển dụng quá hạn: ${
          error instanceof Error ? error.message : String(error)
        }`,
        error instanceof Error ? error.stack : undefined,
      );
    } finally {
      this.isRunning = false;
    }
  }

  /**
   * Quét theo từng lô và đóng các tin PUBLISHED có deadline < today_vn (UTC+7).
   * - Được tách public để gọi trực tiếp trong Unit/E2E Test với tham số `now` giả lập.
   * - Không giữ khóa isRunning ở hàm này để có thể kiểm thử concurrency DB song song.
   * - Tin có deadline IS NULL hoặc trạng thái khác PUBLISHED tuyệt đối không bị chạm tới.
   */
  async runAutoCloseExpiredJobs(
    now: Date = new Date(),
  ): Promise<AutoCloseBatchResult> {
    const todayVn = getTodayInVietnam(now);
    const cutoffDate = parseDateOnlyToUtc(todayVn);
    const excludedIds: string[] = [];

    let scanned = 0;
    let closed = 0;
    let skipped = 0;
    let failed = 0;
    let iterations = 0;
    let hitBatchCap = true;

    while (iterations < AUTO_CLOSE_MAX_ITERATIONS) {
      iterations += 1;

      const candidates = await this.prisma.job.findMany({
        where: {
          status: JobStatus.PUBLISHED,
          deadline: {
            not: null,
            lt: cutoffDate,
          },
          ...(excludedIds.length > 0 ? { id: { notIn: excludedIds } } : {}),
        },
        orderBy: [{ deadline: 'asc' }, { id: 'asc' }],
        take: AUTO_CLOSE_BATCH_SIZE,
        select: {
          id: true,
          companyId: true,
          title: true,
          deadline: true,
        },
      });

      if (candidates.length === 0) {
        hitBatchCap = false;
        break;
      }

      scanned += candidates.length;

      for (const candidate of candidates) {
        try {
          const outcome = await this.closeSingleExpiredJob(
            candidate,
            cutoffDate,
            todayVn,
          );

          if (outcome === 'closed') {
            closed += 1;
          } else {
            skipped += 1;
            excludedIds.push(candidate.id);
          }
        } catch (error: unknown) {
          failed += 1;
          excludedIds.push(candidate.id);
          this.logger.error(
            `Lỗi tự động đóng tin quá hạn jobId=${candidate.id}: ${
              error instanceof Error ? error.message : String(error)
            }`,
            error instanceof Error ? error.stack : undefined,
          );
        }
      }

      if (candidates.length < AUTO_CLOSE_BATCH_SIZE) {
        hitBatchCap = false;
        break;
      }
    }

    if (hitBatchCap) {
      this.logger.warn(
        `Tác vụ Auto-close đạt ngưỡng an toàn ${AUTO_CLOSE_MAX_ITERATIONS} lô (cutoff=${todayVn}). Các bản ghi còn lại sẽ được xử lý ở lượt chạy kế tiếp.`,
      );
    }

    const result: AutoCloseBatchResult = {
      cutoffDateVn: todayVn,
      scanned,
      closed,
      skipped,
      failed,
    };

    if (scanned > 0 || failed > 0) {
      this.logger.log(
        `Auto-close hoàn tất [cutoff=${result.cutoffDateVn}]: scanned=${result.scanned}, closed=${result.closed}, skipped=${result.skipped}, failed=${result.failed}.`,
      );
    } else {
      this.logger.debug(
        `Auto-close [cutoff=${result.cutoffDateVn}]: không có tin PUBLISHED quá hạn.`,
      );
    }

    return result;
  }

  /**
   * Đóng đúng 1 tin tuyển dụng quá hạn trong một Transaction ngắn riêng biệt:
   * - Conditional updateMany với đủ 3 điều kiện (id, PUBLISHED, deadline < cutoffDate)
   *   giúp an toàn khi chạy đa instance hoặc song song với Employer đóng thủ công.
   * - Nếu count === 0 -> bỏ qua, KHÔNG ghi ActivityLog và KHÔNG gửi Notification trùng.
   */
  private async closeSingleExpiredJob(
    candidate: ExpiredJobCandidate,
    cutoffDate: Date,
    todayVn: string,
  ): Promise<'closed' | 'skipped'> {
    const deadlineStr = formatDateOnly(candidate.deadline);
    const closedAt = new Date();

    const closedJob = await this.prisma.$transaction(async (tx) => {
      const updateResult = await tx.job.updateMany({
        where: {
          id: candidate.id,
          status: JobStatus.PUBLISHED,
          deadline: {
            not: null,
            lt: cutoffDate,
          },
        },
        data: {
          status: JobStatus.CLOSED,
          updatedAt: closedAt,
        },
      });

      if (updateResult.count === 0) {
        return null;
      }

      // actorUserId = null đánh dấu hành động tự động bởi hệ thống (khớp schema activity_logs)
      await tx.activityLog.create({
        data: {
          actorUserId: null,
          action: 'AUTO_CLOSE_EXPIRED_JOB',
          resourceType: 'JOB',
          resourceId: candidate.id,
          oldValues: {
            status: JobStatus.PUBLISHED,
            deadline: deadlineStr,
          } as unknown as Prisma.InputJsonValue,
          newValues: {
            status: JobStatus.CLOSED,
            deadline: deadlineStr,
            source: 'AUTO_CLOSE_SCHEDULER',
            reason: 'DEADLINE_EXPIRED',
            cutoffDateVn: todayVn,
          } as unknown as Prisma.InputJsonValue,
          ipAddress: null,
        },
      });

      return candidate;
    });

    if (!closedJob) {
      return 'skipped';
    }

    await this.notifyCompanyOnJobAutoClosed(closedJob, deadlineStr, todayVn);
    return 'closed';
  }

  /**
   * Phát thông báo in-app tới các đầu mối có tài khoản hợp lệ của doanh nghiệp sau khi commit.
   * eventKey gắn deadline giúp chống gửi trùng nếu có retry. Cô lập lỗi hoàn toàn (try/catch).
   */
  private async notifyCompanyOnJobAutoClosed(
    job: ExpiredJobCandidate,
    deadlineStr: string | null,
    todayVn: string,
  ): Promise<void> {
    try {
      const recipientUserIds =
        await this.companyService.resolveCompanyNotificationRecipientUserIds(
          job.companyId,
        );

      if (recipientUserIds.length === 0) return;

      const deadlineLabel = deadlineStr ?? todayVn;
      const eventKey = `JOB_AUTO_CLOSE:${job.id}:${deadlineLabel}`;
      const title = 'Tin tuyển dụng đã tự động đóng do hết hạn';
      const message = `Tin tuyển dụng "${job.title}" đã hết hạn nộp hồ sơ (${deadlineLabel}) và được hệ thống tự động chuyển sang trạng thái CLOSED.`;

      await Promise.allSettled(
        recipientUserIds.map((userId) =>
          this.notificationService.createNotification({
            userId,
            type: 'JOB_AUTO_CLOSED',
            title,
            message,
            resourceType: 'JOB',
            resourceId: job.id,
            eventKey,
          }),
        ),
      );
    } catch (error: unknown) {
      this.logger.error(
        `Lỗi gửi thông báo [JOB_AUTO_CLOSED] cho jobId=${job.id}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }
}
