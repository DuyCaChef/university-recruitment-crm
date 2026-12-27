import {
  ConflictException,
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  CompanyVerificationStatus,
  EmploymentType,
  JobStatus,
  Prisma,
  UserStatus,
  WorkMode,
} from '@prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { CompanyService } from '../../company/services/company.service';
import { NotificationService } from '../../notification/services/notification.service';
import { CreateJobDto, JobSkillItemDto } from '../dto/create-job.dto';
import { UpdateJobDto } from '../dto/update-job.dto';
import { QueryEmployerJobsDto } from '../dto/query-employer-jobs.dto';
import { RejectJobDto } from '../dto/reject-job.dto';
import { QueryCareerCenterJobsDto } from '../dto/query-career-center-jobs.dto';
import { CloseJobDto } from '../dto/close-job.dto';
import {
  formatDateOnly,
  getTodayInVietnam,
  isJobDeadlineExpired,
  isValidDateOnlyString,
  parseDateOnlyToUtc,
} from '../../../common/utils/job-date.util';

export interface EmployerJobActionContext {
  userId: string;
  ipAddress?: string;
}

export interface CareerCenterJobActionContext {
  userId: string;
  ipAddress?: string;
}

export type ApproveBlockReason =
  'COMPANY_NOT_ELIGIBLE' | 'DEADLINE_EXPIRED' | 'INVALID_CONTENT';

export type JobApplicationBlockReason =
  | 'JOB_NOT_FOUND'
  | 'JOB_NOT_PUBLISHED'
  | 'JOB_CLOSED'
  | 'DEADLINE_EXPIRED'
  | 'COMPANY_NOT_ELIGIBLE';

export interface JobApplicationEligibilityResult {
  eligible: boolean;
  reason: JobApplicationBlockReason | null;
  job?: {
    id: string;
    companyId: string;
    title: string;
    status: JobStatus;
    deadline: string | null;
  };
}

// Giới hạn số lượng tin tuyển dụng gần đây hiển thị trong trang tổng quan của doanh nghiệp (Employer Dashboard)
export const COMPANY_JOB_SUMMARY_RECENT_LIMIT = 5;

export interface CompanyJobStatusCounts {
  [JobStatus.DRAFT]: number;
  [JobStatus.PENDING_APPROVAL]: number;
  [JobStatus.PUBLISHED]: number;
  [JobStatus.REJECTED]: number;
  [JobStatus.CLOSED]: number;
}

export interface CompanyJobPublishedBreakdown {
  /** Số tin PUBLISHED còn hạn nhận đơn (deadline IS NULL hoặc deadline >= todayVn theo UTC+7) */
  active: number;
  /** Số tin PUBLISHED đã quá hạn (deadline < todayVn theo UTC+7, đang chờ Auto-close) */
  expired: number;
}

export interface CompanyJobSummaryRecentItem {
  id: string;
  title: string;
  location: string | null;
  employmentType: EmploymentType;
  workMode: WorkMode | null;
  salaryMin: number | null;
  salaryMax: number | null;
  deadline: string | null;
  status: JobStatus;
  /** Cờ dẫn xuất động: chỉ true khi status === PUBLISHED && deadline < todayVn */
  isExpired: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CompanyJobSummaryResult {
  companyId: string;
  /** Mốc ngày tham chiếu theo múi giờ Asia/Ho_Chi_Minh (YYYY-MM-DD) */
  referenceDateVn: string;
  /** Tổng số tin tuyển dụng qua cả 5 trạng thái */
  total: number;
  /** Bộ đếm đủ 5 trạng thái vòng đời Job (mặc định 0 nếu chưa có tin) */
  byStatus: CompanyJobStatusCounts;
  /** Tách riêng nhóm PUBLISHED: active + expired luôn bằng byStatus.PUBLISHED */
  publishedBreakdown: CompanyJobPublishedBreakdown;
  /** Tối đa 5 tin tạo gần nhất (đã loại 3 cột kiểm duyệt nội bộ) */
  recentJobs: CompanyJobSummaryRecentItem[];
}

const COMPANY_JOB_SUMMARY_RECENT_SELECT = {
  id: true,
  title: true,
  location: true,
  employmentType: true,
  workMode: true,
  salaryMin: true,
  salaryMax: true,
  deadline: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  // Chủ động KHÔNG select: rejectionReason, reviewedBy, reviewedAt (SEC-JOB-11)
  // Chủ động KHÔNG select: description (tránh tải 5 khối TEXT nặng cho widget tóm tắt)
} satisfies Prisma.JobSelect;

interface NormalizedSkill {
  skillName: string;
  requiredLevel: string | null;
}

const JOB_RESPONSE_SELECT = {
  id: true,
  companyId: true,
  createdBy: true,
  title: true,
  description: true,
  location: true,
  employmentType: true,
  workMode: true,
  salaryMin: true,
  salaryMax: true,
  deadline: true,
  status: true,
  rejectionReason: true,
  reviewedBy: true,
  reviewedAt: true,
  createdAt: true,
  updatedAt: true,
  skills: {
    orderBy: [{ skillName: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      skillName: true,
      requiredLevel: true,
    },
  },
} satisfies Prisma.JobSelect;

type JobRecordWithSkills = Prisma.JobGetPayload<{
  select: typeof JOB_RESPONSE_SELECT;
}>;

const CAREER_CENTER_JOB_SELECT = {
  ...JOB_RESPONSE_SELECT,
  company: {
    select: {
      id: true,
      name: true,
      taxCode: true,
      email: true,
      verificationStatus: true,
      relationshipStatus: true,
    },
  },
  creator: {
    select: {
      id: true,
      email: true,
    },
  },
  reviewer: {
    select: {
      id: true,
      email: true,
    },
  },
} satisfies Prisma.JobSelect;

type CareerCenterJobRecord = Prisma.JobGetPayload<{
  select: typeof CAREER_CENTER_JOB_SELECT;
}>;

@Injectable()
export class JobService {
  private readonly logger = new Logger(JobService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly companyService: CompanyService,
    private readonly notificationService: NotificationService,
  ) {}

  // =====================================================================
  // 1. LUỒNG EMPLOYER — TẠO, XEM VÀ CẬP NHẬT TIN TUYỂN DỤNG
  // =====================================================================

  /**
   * Tạo tin tuyển dụng mới ở trạng thái DRAFT kèm danh sách kỹ năng trong một Transaction.
   * Bắt buộc kiểm tra Company eligibility thông qua public contract của CompanyService (BR-JOB-04).
   */
  async createJob(context: EmployerJobActionContext, dto: CreateJobDto) {
    const companyId = await this.companyService.resolveEmployerCompanyIdOrThrow(
      context.userId,
    );
    await this.ensureCompanyEligibleToRecruit(companyId);

    const normalizedTitle = dto.title.trim();
    const normalizedDescription = dto.description.trim();
    const normalizedLocation = dto.location?.trim() || null;

    const salaryMinDecimal = this.toOptionalDecimal(dto.salaryMin);
    const salaryMaxDecimal = this.toOptionalDecimal(dto.salaryMax);
    this.validateSalaryRange(salaryMinDecimal, salaryMaxDecimal);

    const todayVn = getTodayInVietnam();

    const deadlineDate =
      dto.deadline !== undefined && dto.deadline !== null
        ? this.validateAndParseDeadline(dto.deadline, todayVn)
        : null;

    const normalizedSkills = this.normalizeAndValidateSkills(dto.skills ?? []);

    try {
      const createdJob = await this.prisma.$transaction(async (tx) => {
        const job = await tx.job.create({
          data: {
            companyId,
            createdBy: context.userId,
            title: normalizedTitle,
            description: normalizedDescription,
            location: normalizedLocation,
            employmentType: dto.employmentType,
            workMode: dto.workMode ?? null,
            salaryMin: salaryMinDecimal,
            salaryMax: salaryMaxDecimal,
            deadline: deadlineDate,
            status: JobStatus.DRAFT,
            rejectionReason: null,
            reviewedBy: null,
            reviewedAt: null,
          },
          select: { id: true },
        });

        if (normalizedSkills.length > 0) {
          await tx.jobSkill.createMany({
            data: normalizedSkills.map((skill) => ({
              jobId: job.id,
              skillName: skill.skillName,
              requiredLevel: skill.requiredLevel,
            })),
          });
        }

        const fullJob = await tx.job.findUniqueOrThrow({
          where: { id: job.id },
          select: JOB_RESPONSE_SELECT,
        });

        // Đồng bộ convention hiện tại của CompanyService (Sprint 5 sẽ chuyển sang AuditLogService)
        await tx.activityLog.create({
          data: {
            actorUserId: context.userId,
            action: 'CREATE_JOB',
            resourceType: 'JOB',
            resourceId: fullJob.id,
            newValues: {
              companyId: fullJob.companyId,
              title: fullJob.title,
              employmentType: fullJob.employmentType,
              workMode: fullJob.workMode,
              location: fullJob.location,
              salaryMin: this.decimalToNumber(fullJob.salaryMin),
              salaryMax: this.decimalToNumber(fullJob.salaryMax),
              deadline: formatDateOnly(fullJob.deadline),
              status: fullJob.status,
              skills: normalizedSkills,
            } as unknown as Prisma.InputJsonValue,
            ipAddress: this.normalizeIpAddress(context.ipAddress),
          },
        });

        return fullJob;
      });

      return this.mapJobResponse(createdJob, todayVn);
    } catch (error: unknown) {
      if (this.isPrismaUniqueConstraintError(error)) {
        throw new BadRequestException(
          'Danh sách kỹ năng chứa mục bị trùng lặp (không phân biệt chữ hoa/thường).',
        );
      }
      throw error;
    }
  }

  /**
   * Employer xem danh sách tin tuyển dụng thuộc doanh nghiệp của mình (phân trang, lọc, sắp xếp whitelist).
   */
  async getMyJobs(userId: string, query: QueryEmployerJobsDto) {
    const companyId =
      await this.companyService.resolveEmployerCompanyIdOrThrow(userId);

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const sortBy = query.sortBy ?? 'createdAt';
    const sortOrder = query.sortOrder ?? 'desc';
    const search = query.search?.trim() || null;

    const where: Prisma.JobWhereInput = {
      companyId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.employmentType ? { employmentType: query.employmentType } : {}),
      ...(query.workMode ? { workMode: query.workMode } : {}),
      ...(search
        ? {
            title: {
              contains: search,
              mode: 'insensitive',
            },
          }
        : {}),
    };

    const primaryOrderBy: Prisma.JobOrderByWithRelationInput =
      sortBy === 'title'
        ? { title: sortOrder }
        : sortBy === 'updatedAt'
          ? { updatedAt: sortOrder }
          : sortBy === 'deadline'
            ? { deadline: { sort: sortOrder, nulls: 'last' } }
            : { createdAt: sortOrder };

    const [total, records] = await this.prisma.$transaction([
      this.prisma.job.count({ where }),
      this.prisma.job.findMany({
        where,
        orderBy: [primaryOrderBy, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        select: JOB_RESPONSE_SELECT,
      }),
    ]);

    const todayVn = getTodayInVietnam();

    return {
      items: records.map((job) => this.mapJobResponse(job, todayVn)),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Employer xem chi tiết 01 tin tuyển dụng thuộc doanh nghiệp của mình (chống IDOR trả 404).
   */
  async getMyJobDetail(userId: string, jobId: string) {
    const companyId =
      await this.companyService.resolveEmployerCompanyIdOrThrow(userId);

    const job = await this.prisma.job.findFirst({
      where: {
        id: jobId,
        companyId,
      },
      select: JOB_RESPONSE_SELECT,
    });

    if (!job) {
      throw new NotFoundException(
        `Không tìm thấy tin tuyển dụng với mã định danh ${jobId}.`,
      );
    }

    return this.mapJobResponse(job, getTodayInVietnam());
  }

  /**
   * Employer cập nhật tin tuyển dụng với khóa bi quan mức dòng (FOR UPDATE):
   * - DRAFT / REJECTED: sửa mọi trường whitelist và skills; giữ nguyên status (REJECTED giữ nguyên rejectionReason cũ).
   * - PUBLISHED: chỉ cho sửa duy nhất description; gửi bất kỳ trường nào khác -> từ chối toàn bộ 400.
   * - PENDING_APPROVAL / CLOSED: chặn sửa 400.
   */
  async updateJob(
    context: EmployerJobActionContext,
    jobId: string,
    dto: UpdateJobDto,
  ) {
    const companyId = await this.companyService.resolveEmployerCompanyIdOrThrow(
      context.userId,
    );

    const providedFields = (
      Object.keys(dto) as Array<keyof UpdateJobDto>
    ).filter((key) => dto[key] !== undefined);

    if (providedFields.length === 0) {
      throw new BadRequestException(
        'Vui lòng cung cấp ít nhất một trường dữ liệu cần cập nhật.',
      );
    }

    await this.ensureCompanyEligibleToRecruit(companyId);

    const now = new Date();
    const todayVn = getTodayInVietnam(now);

    const normalizedIncomingSkills =
      dto.skills !== undefined
        ? this.normalizeAndValidateSkills(dto.skills)
        : undefined;

    try {
      const updatedJob = await this.prisma.$transaction(async (tx) => {
        // Khóa mức dòng kết hợp lọc company_id để chống IDOR và xung đột đồng thời khi Career Center duyệt tin
        const lockedRows = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id
          FROM public.jobs
          WHERE id = ${jobId}::uuid
            AND company_id = ${companyId}::uuid
          FOR UPDATE
        `;

        if (lockedRows.length === 0) {
          throw new NotFoundException(
            `Không tìm thấy tin tuyển dụng với mã định danh ${jobId}.`,
          );
        }

        const currentJob = await tx.job.findUniqueOrThrow({
          where: { id: jobId },
          select: JOB_RESPONSE_SELECT,
        });

        // Kiểm tra ma trận trạng thái được phép chỉnh sửa
        if (
          currentJob.status === JobStatus.PENDING_APPROVAL ||
          currentJob.status === JobStatus.CLOSED
        ) {
          throw new BadRequestException(
            `Không thể chỉnh sửa tin tuyển dụng khi đang ở trạng thái ${currentJob.status}.`,
          );
        }

        if (currentJob.status === JobStatus.PUBLISHED) {
          // LƯU Ý: Nếu nghiệm thu TASK-S3-05 yêu cầu chặn tuyệt đối cả description khi PUBLISHED,
          // thay khối if dưới đây bằng:
          // throw new BadRequestException('Không thể chỉnh sửa tin tuyển dụng đang ở trạng thái PUBLISHED.');
          if (isJobDeadlineExpired(currentJob.deadline, todayVn)) {
            const deadlineStr = formatDateOnly(currentJob.deadline);
            throw new BadRequestException(
              `Tin tuyển dụng đã quá hạn nộp hồ sơ (${deadlineStr}) so với hôm nay (${todayVn}, giờ Việt Nam UTC+7), không thể chỉnh sửa nội dung.`,
            );
          }

          const disallowedFields = providedFields.filter(
            (field) => field !== 'description',
          );
          if (disallowedFields.length > 0) {
            throw new BadRequestException(
              `Tin tuyển dụng đang ở trạng thái PUBLISHED chỉ được phép chỉnh sửa trực tiếp trường description. Các trường bị chặn: ${disallowedFields.join(', ')}.`,
            );
          }
        }

        // Chỉ kiểm tra nghiệp vụ deadline >= todayVn cho DRAFT / REJECTED
        const parsedIncomingDeadline =
          dto.deadline !== undefined
            ? dto.deadline === null
              ? null
              : this.validateAndParseDeadline(dto.deadline, todayVn)
            : undefined;

        // Kiểm tra chéo lương dựa trên dữ liệu hợp nhất (payload mới + giá trị cũ trong DB)
        const incomingSalaryMin =
          dto.salaryMin !== undefined
            ? this.toOptionalDecimal(dto.salaryMin)
            : undefined;
        const incomingSalaryMax =
          dto.salaryMax !== undefined
            ? this.toOptionalDecimal(dto.salaryMax)
            : undefined;

        const effectiveSalaryMin =
          incomingSalaryMin !== undefined
            ? incomingSalaryMin
            : currentJob.salaryMin;
        const effectiveSalaryMax =
          incomingSalaryMax !== undefined
            ? incomingSalaryMax
            : currentJob.salaryMax;

        this.validateSalaryRange(effectiveSalaryMin, effectiveSalaryMax);

        // Tính diff chính xác các trường thay đổi để tránh cập nhật và ghi Audit Log dư thừa
        const oldValues: Record<string, unknown> = {};
        const newValues: Record<string, unknown> = {};
        const updateData: Prisma.JobUncheckedUpdateInput = {};

        const trackField = <K extends keyof Prisma.JobUncheckedUpdateInput>(
          field: K,
          currentVal: unknown,
          nextVal: unknown,
          auditCurrent: unknown = currentVal,
          auditNext: unknown = nextVal,
          isEqual: (a: unknown, b: unknown) => boolean = (a, b) => a === b,
        ) => {
          if (nextVal !== undefined && !isEqual(currentVal, nextVal)) {
            oldValues[field as string] = auditCurrent ?? null;
            newValues[field as string] = auditNext ?? null;
            updateData[field] = nextVal as never;
          }
        };

        trackField(
          'title',
          currentJob.title,
          dto.title !== undefined ? dto.title.trim() : undefined,
        );
        trackField(
          'description',
          currentJob.description,
          dto.description !== undefined ? dto.description.trim() : undefined,
        );
        trackField(
          'location',
          currentJob.location,
          dto.location !== undefined ? dto.location?.trim() || null : undefined,
        );
        trackField(
          'employmentType',
          currentJob.employmentType,
          dto.employmentType,
        );
        trackField('workMode', currentJob.workMode, dto.workMode);
        trackField(
          'salaryMin',
          currentJob.salaryMin,
          incomingSalaryMin,
          this.decimalToNumber(currentJob.salaryMin),
          incomingSalaryMin !== undefined
            ? this.decimalToNumber(incomingSalaryMin)
            : undefined,
          (a, b) =>
            this.areDecimalsEqual(
              a as Prisma.Decimal | null,
              b as Prisma.Decimal | null,
            ),
        );
        trackField(
          'salaryMax',
          currentJob.salaryMax,
          incomingSalaryMax,
          this.decimalToNumber(currentJob.salaryMax),
          incomingSalaryMax !== undefined
            ? this.decimalToNumber(incomingSalaryMax)
            : undefined,
          (a, b) =>
            this.areDecimalsEqual(
              a as Prisma.Decimal | null,
              b as Prisma.Decimal | null,
            ),
        );

        const currentDeadlineStr = formatDateOnly(currentJob.deadline);
        const nextDeadlineStr =
          parsedIncomingDeadline !== undefined
            ? formatDateOnly(parsedIncomingDeadline)
            : undefined;
        trackField(
          'deadline',
          currentDeadlineStr,
          parsedIncomingDeadline,
          currentDeadlineStr,
          nextDeadlineStr,
          (a, b) => (a as string | null) === formatDateOnly(b as Date | null),
        );

        // So sánh danh sách skills nếu client có gửi lên
        const existingSkillsNormalized: NormalizedSkill[] =
          currentJob.skills.map((s) => ({
            skillName: s.skillName,
            requiredLevel: s.requiredLevel,
          }));
        const skillsChanged =
          normalizedIncomingSkills !== undefined &&
          !this.areSkillListsEqual(
            existingSkillsNormalized,
            normalizedIncomingSkills,
          );

        if (skillsChanged && normalizedIncomingSkills !== undefined) {
          oldValues.skills = existingSkillsNormalized;
          newValues.skills = normalizedIncomingSkills;
        }

        if (Object.keys(updateData).length === 0 && !skillsChanged) {
          return currentJob;
        }

        if (Object.keys(updateData).length > 0) {
          await tx.job.update({
            where: { id: jobId },
            data: updateData,
          });
        }

        if (skillsChanged && normalizedIncomingSkills !== undefined) {
          // Xóa toàn bộ rồi chèn lại trong cùng transaction để tránh đụng index uq_job_skills_name khi đổi hoa/thường
          await tx.jobSkill.deleteMany({
            where: { jobId },
          });

          if (normalizedIncomingSkills.length > 0) {
            await tx.jobSkill.createMany({
              data: normalizedIncomingSkills.map((skill) => ({
                jobId,
                skillName: skill.skillName,
                requiredLevel: skill.requiredLevel,
              })),
            });
          }
        }

        const refreshedJob = await tx.job.findUniqueOrThrow({
          where: { id: jobId },
          select: JOB_RESPONSE_SELECT,
        });

        await tx.activityLog.create({
          data: {
            actorUserId: context.userId,
            action: 'UPDATE_JOB',
            resourceType: 'JOB',
            resourceId: jobId,
            oldValues: {
              status: currentJob.status,
              ...oldValues,
            } as unknown as Prisma.InputJsonValue,
            newValues: {
              status: refreshedJob.status,
              ...newValues,
            } as unknown as Prisma.InputJsonValue,
            ipAddress: this.normalizeIpAddress(context.ipAddress),
          },
        });

        return refreshedJob;
      });

      return this.mapJobResponse(updatedJob, todayVn);
    } catch (error: unknown) {
      if (this.isPrismaUniqueConstraintError(error)) {
        throw new BadRequestException(
          'Danh sách kỹ năng chứa mục bị trùng lặp (không phân biệt chữ hoa/thường).',
        );
      }
      throw error;
    }
  }

  /**
   * Employer gửi duyệt lần đầu (DRAFT -> PENDING_APPROVAL) hoặc gửi lại (REJECTED -> PENDING_APPROVAL).
   * - Khi RESUBMIT: giữ nguyên rejectionReason, reviewedBy, reviewedAt cũ để Career Center đối chiếu.
   * - Submit lặp hoặc trạng thái khác DRAFT/REJECTED -> trả 409 Conflict.
   */
  async submitJob(context: EmployerJobActionContext, jobId: string) {
    const companyId = await this.companyService.resolveEmployerCompanyIdOrThrow(
      context.userId,
    );
    await this.ensureCompanyEligibleToRecruit(companyId, 'gửi duyệt');

    const now = new Date();
    const todayVn = getTodayInVietnam(now);

    const { updatedJob, isResubmit } = await this.prisma.$transaction(
      async (tx) => {
        // Khóa mức dòng kết hợp company_id để vừa chống IDOR vừa chống bấm submit đồng thời
        const lockedRows = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id
          FROM public.jobs
          WHERE id = ${jobId}::uuid
            AND company_id = ${companyId}::uuid
          FOR UPDATE
        `;

        if (lockedRows.length === 0) {
          throw new NotFoundException(
            `Không tìm thấy tin tuyển dụng với mã định danh ${jobId}.`,
          );
        }

        const currentJob = await tx.job.findUniqueOrThrow({
          where: { id: jobId },
          select: JOB_RESPONSE_SELECT,
        });

        if (
          currentJob.status !== JobStatus.DRAFT &&
          currentJob.status !== JobStatus.REJECTED
        ) {
          throw new ConflictException(
            `Chỉ có thể gửi duyệt tin tuyển dụng ở trạng thái DRAFT hoặc REJECTED (trạng thái hiện tại: ${currentJob.status}).`,
          );
        }

        // Kiểm tra lại dữ liệu tối thiểu, lương và hạn nộp (UTC+7) trước khi đưa vào hàng đợi
        this.validateJobReadyForSubmission(currentJob, todayVn);

        const resubmit = currentJob.status === JobStatus.REJECTED;
        const action = resubmit ? 'RESUBMIT_JOB' : 'SUBMIT_JOB';

        const updateResult = await tx.job.updateMany({
          where: {
            id: jobId,
            companyId,
            status: currentJob.status,
          },
          data: {
            status: JobStatus.PENDING_APPROVAL,
            updatedAt: now,
            // Chủ động không ghi đè rejectionReason / reviewedBy / reviewedAt khi RESUBMIT
          },
        });

        if (updateResult.count === 0) {
          throw new ConflictException(
            'Trạng thái tin tuyển dụng vừa thay đổi. Vui lòng tải lại trang và thử lại.',
          );
        }

        const refreshedJob = await tx.job.findUniqueOrThrow({
          where: { id: jobId },
          select: JOB_RESPONSE_SELECT,
        });

        await tx.activityLog.create({
          data: {
            actorUserId: context.userId,
            action,
            resourceType: 'JOB',
            resourceId: jobId,
            oldValues: {
              status: currentJob.status,
            } as unknown as Prisma.InputJsonValue,
            newValues: (resubmit
              ? {
                  status: refreshedJob.status,
                  previousRejectionReason: currentJob.rejectionReason,
                }
              : {
                  status: refreshedJob.status,
                }) as unknown as Prisma.InputJsonValue,
            ipAddress: this.normalizeIpAddress(context.ipAddress),
          },
        });

        return { updatedJob: refreshedJob, isResubmit: resubmit };
      },
    );

    // Phát thông báo sau khi transaction commit để đảm bảo cô lập lỗi
    await this.notifyCareerCenterOnJobSubmitted(updatedJob, isResubmit);

    return this.mapJobResponse(updatedJob, todayVn);
  }

  /**
   * Employer chủ động đóng tin tuyển dụng đang ở trạng thái PUBLISHED -> CLOSED .
   * - Chủ động KHÔNG gọi ensureCompanyEligibleToRecruit để công ty đang SUSPENDED vẫn tự dừng tuyển dụng được.
   * - Chặn IDOR (404) nếu tin không thuộc doanh nghiệp hiện tại; trạng thái khác PUBLISHED -> 409 Conflict.
   * - Không hỗ trợ mở lại tin CLOSED trong P0.
   */
  async closeJobByEmployer(context: EmployerJobActionContext, jobId: string) {
    const companyId = await this.companyService.resolveEmployerCompanyIdOrThrow(
      context.userId,
    );

    const now = new Date();
    const todayVn = getTodayInVietnam(now);

    const closedJob = await this.prisma.$transaction(async (tx) => {
      // Lớp 1: Khóa bi quan mức dòng kết hợp lọc company_id để chống IDOR và race condition với Auto-close/updateJob
      const lockedRows = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id
        FROM public.jobs
        WHERE id = ${jobId}::uuid
          AND company_id = ${companyId}::uuid
        FOR UPDATE
      `;

      if (lockedRows.length === 0) {
        throw new NotFoundException(
          `Không tìm thấy tin tuyển dụng với mã định danh ${jobId}.`,
        );
      }

      const currentJob = await tx.job.findUniqueOrThrow({
        where: { id: jobId },
        select: JOB_RESPONSE_SELECT,
      });

      if (currentJob.status !== JobStatus.PUBLISHED) {
        throw new ConflictException(
          `Chỉ có thể đóng tin tuyển dụng đang ở trạng thái PUBLISHED (trạng thái hiện tại: ${currentJob.status}).`,
        );
      }

      // Lớp 2: Conditional updateMany đảm bảo đúng trạng thái nguồn tại thời điểm ghi
      const updateResult = await tx.job.updateMany({
        where: {
          id: jobId,
          companyId,
          status: JobStatus.PUBLISHED,
        },
        data: {
          status: JobStatus.CLOSED,
          updatedAt: now,
        },
      });

      if (updateResult.count === 0) {
        throw new ConflictException(
          'Trạng thái tin tuyển dụng vừa thay đổi. Vui lòng tải lại trang và thử lại.',
        );
      }

      const refreshedJob = await tx.job.findUniqueOrThrow({
        where: { id: jobId },
        select: JOB_RESPONSE_SELECT,
      });

      const currentDeadlineStr = formatDateOnly(currentJob.deadline);

      await tx.activityLog.create({
        data: {
          actorUserId: context.userId,
          action: 'CLOSE_JOB',
          resourceType: 'JOB',
          resourceId: jobId,
          oldValues: {
            status: currentJob.status,
            deadline: currentDeadlineStr,
          } as unknown as Prisma.InputJsonValue,
          newValues: {
            status: refreshedJob.status,
            deadline: formatDateOnly(refreshedJob.deadline),
            closeMode: 'MANUAL',
            closedByRole: 'EMPLOYER',
            wasDeadlineExpired: isJobDeadlineExpired(
              currentJob.deadline,
              todayVn,
            ),
          } as unknown as Prisma.InputJsonValue,
          ipAddress: this.normalizeIpAddress(context.ipAddress),
        },
      });

      return refreshedJob;
    });

    return this.mapJobResponse(closedJob, todayVn);
  }

  /**
   * Public Contract cho Module 08 (Application) và kiểm thử TASK-S3-07:
   * Kiểm tra độc lập một tin có đủ điều kiện nhận đơn ứng tuyển mới hay không,
   * kể cả khi Scheduler Auto-close chưa kịp chạy (BR-JOB-11 / TC-JOB-24).
   * Lưu ý: Khi triển khai POST /applications ở Module 08, cần gọi kiểm tra lại ngay lúc nộp đơn.
   */
  async evaluateJobApplicationEligibility(
    jobId: string,
    now: Date = new Date(),
    tx?: Prisma.TransactionClient,
  ): Promise<JobApplicationEligibilityResult> {
    const db = tx ?? this.prisma;
    const job = await db.job.findUnique({
      where: { id: jobId },
      select: {
        id: true,
        companyId: true,
        title: true,
        status: true,
        deadline: true,
      },
    });

    if (!job) {
      return { eligible: false, reason: 'JOB_NOT_FOUND' };
    }

    const snapshot = {
      id: job.id,
      companyId: job.companyId,
      title: job.title,
      status: job.status,
      deadline: formatDateOnly(job.deadline),
    };

    if (job.status === JobStatus.CLOSED) {
      return { eligible: false, reason: 'JOB_CLOSED', job: snapshot };
    }

    if (job.status !== JobStatus.PUBLISHED) {
      return { eligible: false, reason: 'JOB_NOT_PUBLISHED', job: snapshot };
    }

    const todayVn = getTodayInVietnam(now);
    if (isJobDeadlineExpired(job.deadline, todayVn)) {
      return { eligible: false, reason: 'DEADLINE_EXPIRED', job: snapshot };
    }

    const isCompanyEligible = await this.companyService.canCompanyRecruit(
      job.companyId,
      tx,
    );

    if (!isCompanyEligible) {
      return {
        eligible: false,
        reason: 'COMPANY_NOT_ELIGIBLE',
        job: snapshot,
      };
    }

    return { eligible: true, reason: null, job: snapshot };
  }

  // PUBLIC READ CONTRACTS (MOD 05 / MOD 08 / MOD 14)

  /**
   * Public Read Contract (chỉ đọc) phục vụ Company 360° (Module 05) và Dashboard (Module 14):
   * - Đếm đủ 5 trạng thái qua 1 truy vấn groupBy (không N+1, không kéo toàn bộ bản ghi lên RAM).
   * - Tách PUBLISHED còn hạn (deadline IS NULL hoặc >= todayVn) và quá hạn (< todayVn) theo UTC+7.
   * - Trả tối đa 5 tin tạo gần nhất; ẩn tuyệt đối rejectionReason, reviewedBy, reviewedAt.
   * - Không truy vấn bảng companies (tuân thủ ranh giới module; caller tự kiểm tra công ty tồn tại).
   * - Hỗ trợ tùy chọn now (dễ test biên múi giờ) và tx (dùng chung transaction khi caller cần).
   */
  async getCompanyJobSummary(
    companyId: string,
    now: Date = new Date(),
    tx?: Prisma.TransactionClient,
  ): Promise<CompanyJobSummaryResult> {
    const todayVn = getTodayInVietnam(now);
    const todayVnDate = parseDateOnlyToUtc(todayVn);

    const readWithClient = async (db: Prisma.TransactionClient) => {
      // 1. Đếm gom nhóm theo 5 trạng thái trong 1 câu SQL GROUP BY
      const groupedStatuses = await db.job.groupBy({
        by: ['status'],
        where: { companyId },
        _count: { _all: true },
      });

      // 2. Đếm tin PUBLISHED đã quá hạn theo UTC+7
      // Trong PostgreSQL, NULL < date trả UNKNOWN (bị loại) nên tin không có hạn tự động thuộc nhóm còn hạn
      const expiredPublishedRaw = await db.job.count({
        where: {
          companyId,
          status: JobStatus.PUBLISHED,
          deadline: { lt: todayVnDate },
        },
      });

      // 3. Lấy tối đa 5 tin tạo gần nhất (khớp idx_jobs_created_id_desc, loại 3 cột kiểm duyệt từ SQL)
      const recentRecords = await db.job.findMany({
        where: {
          companyId,
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: COMPANY_JOB_SUMMARY_RECENT_LIMIT,
        select: COMPANY_JOB_SUMMARY_RECENT_SELECT,
      });

      return { groupedStatuses, expiredPublishedRaw, recentRecords };
    };

    const { groupedStatuses, expiredPublishedRaw, recentRecords } = tx
      ? await readWithClient(tx)
      : await this.prisma.$transaction((innerTx) => readWithClient(innerTx), {
          isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
        });

    // Khởi tạo đủ 5 trạng thái bằng 0 để doanh nghiệp chưa có tin vẫn trả shape đầy đủ
    const byStatus: CompanyJobStatusCounts = {
      [JobStatus.DRAFT]: 0,
      [JobStatus.PENDING_APPROVAL]: 0,
      [JobStatus.PUBLISHED]: 0,
      [JobStatus.REJECTED]: 0,
      [JobStatus.CLOSED]: 0,
    };

    for (const row of groupedStatuses) {
      byStatus[row.status] = row._count._all;
    }

    const total =
      byStatus[JobStatus.DRAFT] +
      byStatus[JobStatus.PENDING_APPROVAL] +
      byStatus[JobStatus.PUBLISHED] +
      byStatus[JobStatus.REJECTED] +
      byStatus[JobStatus.CLOSED];

    const publishedTotal = byStatus[JobStatus.PUBLISHED];
    // Phòng vệ khi caller truyền tx bên ngoài đang chạy ở mức cô lập mặc định READ COMMITTED
    const expired = Math.min(expiredPublishedRaw, publishedTotal);
    const active = publishedTotal - expired;

    const recentJobs: CompanyJobSummaryRecentItem[] = recentRecords.map(
      (job) => ({
        id: job.id,
        title: job.title,
        location: job.location,
        employmentType: job.employmentType,
        workMode: job.workMode,
        salaryMin: this.decimalToNumber(job.salaryMin),
        salaryMax: this.decimalToNumber(job.salaryMax),
        deadline: formatDateOnly(job.deadline),
        status: job.status,
        isExpired:
          job.status === JobStatus.PUBLISHED &&
          isJobDeadlineExpired(job.deadline, todayVn),
        createdAt: job.createdAt,
        updatedAt: job.updatedAt,
      }),
    );

    return {
      companyId,
      referenceDateVn: todayVn,
      total,
      byStatus,
      publishedBreakdown: {
        active,
        expired,
      },
      recentJobs,
    };
  }

  // =====================================================================
  // 2. LUỒNG CAREER CENTER — HÀNG ĐỢI, CHI TIẾT, DUYỆT & TỪ CHỐI TIN
  // =====================================================================

  /**
   * Career Center xem hàng đợi xét duyệt tin tuyển dụng (phân trang, lọc, tìm kiếm, sort whitelist).
   * Mặc định status = PENDING_APPROVAL, sortBy = updatedAt, sortOrder = desc (tin mới gửi/gửi lại lên đầu).
   */
  async getReviewQueue(query: QueryCareerCenterJobsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const statusFilter = query.status ?? JobStatus.PENDING_APPROVAL;
    const sortBy = query.sortBy ?? 'updatedAt';
    const sortOrder = query.sortOrder ?? 'desc';
    const search = query.search?.trim() || null;

    const where: Prisma.JobWhereInput = {
      ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
      ...(query.companyId ? { companyId: query.companyId } : {}),
      ...(query.employmentType ? { employmentType: query.employmentType } : {}),
      ...(query.workMode ? { workMode: query.workMode } : {}),
      ...(search
        ? {
            OR: [
              {
                title: {
                  contains: search,
                  mode: 'insensitive',
                },
              },
              {
                company: {
                  name: {
                    contains: search,
                    mode: 'insensitive',
                  },
                },
              },
              {
                company: {
                  taxCode: {
                    contains: search,
                    mode: 'insensitive',
                  },
                },
              },
            ],
          }
        : {}),
    };

    // Xác định thứ tự sắp xếp chính dựa trên sortBy và sortOrder, với nulls last cho deadline và reviewedAt
    const primaryOrderBy: Prisma.JobOrderByWithRelationInput =
      sortBy === 'title'
        ? { title: sortOrder }
        : sortBy === 'createdAt'
          ? { createdAt: sortOrder }
          : sortBy === 'deadline'
            ? { deadline: { sort: sortOrder, nulls: 'last' } }
            : sortBy === 'reviewedAt'
              ? { reviewedAt: { sort: sortOrder, nulls: 'last' } }
              : { updatedAt: sortOrder };

    // Thực hiện transaction để đếm tổng số bản ghi và lấy danh sách tin tuyển dụng theo phân trang
    const [total, records] = await this.prisma.$transaction([
      this.prisma.job.count({ where }),
      this.prisma.job.findMany({
        where,
        orderBy: [primaryOrderBy, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        select: CAREER_CENTER_JOB_SELECT,
      }),
    ]);

    const todayVn = getTodayInVietnam();

    return {
      items: records.map((job) =>
        this.mapCareerCenterJobResponse(job, todayVn),
      ),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Career Center xem chi tiết 01 tin tuyển dụng (kèm thông tin doanh nghiệp, kỹ năng, metadata duyệt,
   * lý do từ chối cũ nếu là tin resubmit, thông tin đóng tin mới nhất và lịch sử vòng đời từ activity_logs).
   */
  async getJobDetailForCareerCenter(jobId: string) {
    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      select: CAREER_CENTER_JOB_SELECT,
    });

    if (!job) {
      throw new NotFoundException(
        `Không tìm thấy tin tuyển dụng với mã định danh ${jobId}.`,
      );
    }

    const logs = await this.prisma.activityLog.findMany({
      where: {
        resourceType: 'JOB',
        resourceId: jobId,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 30,
      select: {
        id: true,
        action: true,
        oldValues: true,
        newValues: true,
        createdAt: true,
        actor: {
          select: {
            email: true,
          },
        },
      },
    });

    const activityHistory = logs.map((log) => {
      const oldRecord =
        log.oldValues &&
        typeof log.oldValues === 'object' &&
        !Array.isArray(log.oldValues)
          ? (log.oldValues as Record<string, unknown>)
          : null;
      const newRecord =
        log.newValues &&
        typeof log.newValues === 'object' &&
        !Array.isArray(log.newValues)
          ? (log.newValues as Record<string, unknown>)
          : null;

      const reasonRaw =
        typeof newRecord?.reason === 'string'
          ? newRecord.reason
          : typeof newRecord?.rejectionReason === 'string'
            ? newRecord.rejectionReason
            : typeof newRecord?.previousRejectionReason === 'string'
              ? newRecord.previousRejectionReason
              : null;

      return {
        id: log.id,
        action: log.action,
        actorEmail: log.actor?.email ?? null,
        createdAt: log.createdAt,
        oldStatus:
          typeof oldRecord?.status === 'string' ? oldRecord.status : null,
        newStatus:
          typeof newRecord?.status === 'string' ? newRecord.status : null,
        reason: reasonRaw,
        closeMode:
          typeof newRecord?.closeMode === 'string' ? newRecord.closeMode : null,
        closedByRole:
          typeof newRecord?.closedByRole === 'string'
            ? newRecord.closedByRole
            : null,
        wasDeadlineExpired:
          typeof newRecord?.wasDeadlineExpired === 'boolean'
            ? newRecord.wasDeadlineExpired
            : null,
      };
    });

    const latestClosureLog =
      job.status === JobStatus.CLOSED
        ? (activityHistory.find(
            (entry) =>
              entry.action === 'CLOSE_JOB' ||
              entry.action === 'AUTO_CLOSE_EXPIRED_JOB',
          ) ?? null)
        : null;

    const closureInfo = latestClosureLog
      ? {
          action: latestClosureLog.action,
          closeMode:
            latestClosureLog.closeMode ??
            (latestClosureLog.action === 'AUTO_CLOSE_EXPIRED_JOB'
              ? 'AUTO'
              : 'MANUAL'),
          closedByRole:
            latestClosureLog.closedByRole ??
            (latestClosureLog.action === 'AUTO_CLOSE_EXPIRED_JOB'
              ? 'SYSTEM'
              : null),
          closedByEmail: latestClosureLog.actorEmail,
          closedAt: latestClosureLog.createdAt,
          reason: latestClosureLog.reason,
          wasDeadlineExpired: latestClosureLog.wasDeadlineExpired,
        }
      : null;

    return {
      ...this.mapCareerCenterJobResponse(job, getTodayInVietnam()),
      closureInfo,
      activityHistory,
    };
  }

  /**
   * Career Center phê duyệt trực tiếp PENDING_APPROVAL -> PUBLISHED (không có trạng thái APPROVED trung gian).
   * Áp dụng Phương án B: chặn 409 Conflict nếu công ty không còn APPROVED, deadline < today_vn hoặc nội dung lõi lỗi.
   */
  async approveJob(context: CareerCenterJobActionContext, jobId: string) {
    // Kiểm tra tồn tại, trạng thái và gọi public contract CompanyService NGOÀI transaction
    // để tránh giữ row lock hoặc chiếm đồng thời 2 connection pool.
    const candidate = await this.prisma.job.findUnique({
      where: { id: jobId },
      select: {
        id: true,
        companyId: true,
        status: true,
      },
    });

    if (!candidate) {
      throw new NotFoundException(
        `Không tìm thấy tin tuyển dụng với mã định danh ${jobId}.`,
      );
    }

    if (candidate.status !== JobStatus.PENDING_APPROVAL) {
      throw new ConflictException(
        `Chỉ có thể phê duyệt tin tuyển dụng đang ở trạng thái PENDING_APPROVAL (trạng thái hiện tại: ${candidate.status}).`,
      );
    }

    const isCompanyEligible = await this.companyService.canCompanyRecruit(
      candidate.companyId,
    );
    if (!isCompanyEligible) {
      throw new ConflictException(
        'Không thể phê duyệt tin tuyển dụng vì doanh nghiệp hiện không ở trạng thái APPROVED (chưa xác minh hoặc đang tạm ngưng). Bạn có thể từ chối tin kèm lý do.',
      );
    }

    const now = new Date();
    const todayVn = getTodayInVietnam(now);

    const updatedJob = await this.prisma.$transaction(async (tx) => {
      // Lớp khóa bi quan FOR UPDATE để ngăn hai cán bộ Career Center cùng xử lý 1 tin
      const lockedRows = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id
        FROM public.jobs
        WHERE id = ${jobId}::uuid
        FOR UPDATE
      `;

      if (lockedRows.length === 0) {
        throw new NotFoundException(
          `Không tìm thấy tin tuyển dụng với mã định danh ${jobId}.`,
        );
      }

      const currentJob = await tx.job.findUniqueOrThrow({
        where: { id: jobId },
        select: CAREER_CENTER_JOB_SELECT,
      });

      if (currentJob.status !== JobStatus.PENDING_APPROVAL) {
        throw new ConflictException(
          `Tin tuyển dụng không còn ở trạng thái PENDING_APPROVAL (trạng thái hiện tại: ${currentJob.status}) hoặc vừa được cán bộ khác xử lý.`,
        );
      }

      // Kiểm tra lại trước khi ghi phòng trường hợp doanh nghiệp vừa đổi trạng thái ngay giữa 2 bước
      if (
        currentJob.company.verificationStatus !==
        CompanyVerificationStatus.APPROVED
      ) {
        throw new ConflictException(
          'Không thể phê duyệt tin tuyển dụng vì doanh nghiệp hiện không ở trạng thái APPROVED (chưa xác minh hoặc đang tạm ngưng). Bạn có thể từ chối tin kèm lý do.',
        );
      }

      this.assertJobEligibleToApprove(currentJob, todayVn);

      // Lớp bảo vệ thứ hai: conditional updateMany đảm bảo đúng trạng thái nguồn
      const updateResult = await tx.job.updateMany({
        where: {
          id: jobId,
          status: JobStatus.PENDING_APPROVAL,
        },
        data: {
          status: JobStatus.PUBLISHED,
          rejectionReason: null,
          reviewedBy: context.userId,
          reviewedAt: now,
          updatedAt: now,
        },
      });

      if (updateResult.count === 0) {
        throw new ConflictException(
          'Tin tuyển dụng này vừa được xử lý bởi một cán bộ Career Center khác.',
        );
      }

      const refreshedJob = await tx.job.findUniqueOrThrow({
        where: { id: jobId },
        select: CAREER_CENTER_JOB_SELECT,
      });

      await tx.activityLog.create({
        data: {
          actorUserId: context.userId,
          action: 'APPROVE_JOB',
          resourceType: 'JOB',
          resourceId: jobId,
          oldValues: {
            status: currentJob.status,
            rejectionReason: currentJob.rejectionReason,
          } as unknown as Prisma.InputJsonValue,
          newValues: {
            status: refreshedJob.status,
            rejectionReason: null,
            reviewedBy: context.userId,
            reviewedAt: now.toISOString(),
          } as unknown as Prisma.InputJsonValue,
          ipAddress: this.normalizeIpAddress(context.ipAddress),
        },
      });

      return refreshedJob;
    });

    await this.notifyCompanyOnJobReviewed(updatedJob, 'APPROVED');

    return this.mapCareerCenterJobResponse(updatedJob, todayVn);
  }

  /**
   * Career Center từ chối tin tuyển dụng PENDING_APPROVAL -> REJECTED kèm lý do bắt buộc.
   * Chủ động KHÔNG chặn theo trạng thái doanh nghiệp hoặc deadline hết hạn để tránh kẹt chết hàng đợi.
   */
  async rejectJob(
    context: CareerCenterJobActionContext,
    jobId: string,
    dto: RejectJobDto,
  ) {
    const normalizedReason = dto.rejectionReason?.trim() || '';
    if (!normalizedReason) {
      throw new BadRequestException(
        'Bắt buộc nhập lý do từ chối (rejectionReason) và không được để trống.',
      );
    }

    const now = new Date();

    const updatedJob = await this.prisma.$transaction(async (tx) => {
      const lockedRows = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id
        FROM public.jobs
        WHERE id = ${jobId}::uuid
        FOR UPDATE
      `;

      if (lockedRows.length === 0) {
        throw new NotFoundException(
          `Không tìm thấy tin tuyển dụng với mã định danh ${jobId}.`,
        );
      }

      const currentJob = await tx.job.findUniqueOrThrow({
        where: { id: jobId },
        select: CAREER_CENTER_JOB_SELECT,
      });

      if (currentJob.status !== JobStatus.PENDING_APPROVAL) {
        throw new ConflictException(
          `Chỉ có thể từ chối tin tuyển dụng đang ở trạng thái PENDING_APPROVAL (trạng thái hiện tại: ${currentJob.status}).`,
        );
      }

      const updateResult = await tx.job.updateMany({
        where: {
          id: jobId,
          status: JobStatus.PENDING_APPROVAL,
        },
        data: {
          status: JobStatus.REJECTED,
          rejectionReason: normalizedReason,
          reviewedBy: context.userId,
          reviewedAt: now,
          updatedAt: now,
        },
      });

      if (updateResult.count === 0) {
        throw new ConflictException(
          'Tin tuyển dụng này vừa được xử lý bởi một cán bộ Career Center khác.',
        );
      }

      const refreshedJob = await tx.job.findUniqueOrThrow({
        where: { id: jobId },
        select: CAREER_CENTER_JOB_SELECT,
      });

      await tx.activityLog.create({
        data: {
          actorUserId: context.userId,
          action: 'REJECT_JOB',
          resourceType: 'JOB',
          resourceId: jobId,
          oldValues: {
            status: currentJob.status,
            rejectionReason: currentJob.rejectionReason,
          } as unknown as Prisma.InputJsonValue,
          newValues: {
            status: refreshedJob.status,
            rejectionReason: normalizedReason,
            reviewedBy: context.userId,
            reviewedAt: now.toISOString(),
          } as unknown as Prisma.InputJsonValue,
          ipAddress: this.normalizeIpAddress(context.ipAddress),
        },
      });

      return refreshedJob;
    });

    await this.notifyCompanyOnJobReviewed(updatedJob, 'REJECTED');

    return this.mapCareerCenterJobResponse(updatedJob, getTodayInVietnam(now));
  }

  /**
   * Career Center chủ động đóng tin tuyển dụng đang ở trạng thái PUBLISHED -> CLOSED.
   * - Chủ động KHÔNG kiểm tra trạng thái doanh nghiệp (SUSPENDED vẫn đóng được) hay hạn nộp (quá hạn vẫn đóng được),
   *   phục vụ xử lý tin vi phạm, doanh nghiệp tạm ngưng hoặc HR bị khóa tài khoản.
   * - Chỉ cho phép chuyển PUBLISHED -> CLOSED (trạng thái khác kể cả CLOSED -> 409 Conflict).
   * - Khóa 2 lớp (FOR UPDATE + conditional updateMany) chống đóng trùng đồng thời.
   * - Giữ nguyên rejectionReason / reviewedBy / reviewedAt; lý do đóng (tùy chọn) lưu vào activity_logs và thông báo.
   */
  async closeJobByCareerCenter(
    context: CareerCenterJobActionContext,
    jobId: string,
    dto?: CloseJobDto,
  ) {
    // Phòng vệ thêm trường hợp service được gọi trực tiếp từ unit test hoặc module khác
    const normalizedReason = dto?.reason?.trim() || null;
    const now = new Date();
    const todayVn = getTodayInVietnam(now);

    const closedJob = await this.prisma.$transaction(async (tx) => {
      // Lớp 1: Khóa bi quan mức dòng (không lọc company_id vì Career Center quản lý toàn trường)
      const lockedRows = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id
        FROM public.jobs
        WHERE id = ${jobId}::uuid
        FOR UPDATE
      `;

      if (lockedRows.length === 0) {
        throw new NotFoundException(
          `Không tìm thấy tin tuyển dụng với mã định danh ${jobId}.`,
        );
      }

      const currentJob = await tx.job.findUniqueOrThrow({
        where: { id: jobId },
        select: CAREER_CENTER_JOB_SELECT,
      });

      if (currentJob.status !== JobStatus.PUBLISHED) {
        throw new ConflictException(
          `Chỉ có thể đóng tin tuyển dụng đang ở trạng thái PUBLISHED (trạng thái hiện tại: ${currentJob.status}).`,
        );
      }

      // Lớp 2: Conditional updateMany đảm bảo đúng trạng thái nguồn tại thời điểm ghi
      const updateResult = await tx.job.updateMany({
        where: {
          id: jobId,
          status: JobStatus.PUBLISHED,
        },
        data: {
          status: JobStatus.CLOSED,
          updatedAt: now,
        },
      });

      if (updateResult.count === 0) {
        throw new ConflictException(
          'Trạng thái tin tuyển dụng vừa thay đổi. Vui lòng tải lại trang và thử lại.',
        );
      }

      const refreshedJob = await tx.job.findUniqueOrThrow({
        where: { id: jobId },
        select: CAREER_CENTER_JOB_SELECT,
      });

      await tx.activityLog.create({
        data: {
          actorUserId: context.userId,
          action: 'CLOSE_JOB',
          resourceType: 'JOB',
          resourceId: jobId,
          oldValues: {
            status: currentJob.status,
            deadline: formatDateOnly(currentJob.deadline),
          } as unknown as Prisma.InputJsonValue,
          newValues: {
            status: refreshedJob.status,
            deadline: formatDateOnly(refreshedJob.deadline),
            closeMode: 'MANUAL',
            closedByRole: 'CAREER_CENTER',
            reason: normalizedReason,
            wasDeadlineExpired: isJobDeadlineExpired(
              currentJob.deadline,
              todayVn,
            ),
          } as unknown as Prisma.InputJsonValue,
          ipAddress: this.normalizeIpAddress(context.ipAddress),
        },
      });

      return refreshedJob;
    });

    // Phát thông báo sau khi transaction commit để lỗi thông báo không rollback việc đóng tin
    await this.notifyCompanyOnJobClosedByCareerCenter(
      closedJob,
      normalizedReason,
    );

    return this.mapCareerCenterJobResponse(closedJob, todayVn);
  }

  // =====================================================================
  // 3. PRIVATE HELPERS (ELIGIBILITY, VALIDATION, DIFF & SERIALIZER)
  // =====================================================================

  // Hàm kiểm tra eligibility của doanh nghiệp thông qua public contract của CompanyService (BR-JOB-04).
  // Nếu không eligible, ném ForbiddenException với thông báo chuẩn.
  private async ensureCompanyEligibleToRecruit(
    companyId: string,
    actionLabel = 'tạo hoặc chỉnh sửa',
  ): Promise<void> {
    const isEligible = await this.companyService.canCompanyRecruit(companyId);
    if (!isEligible) {
      throw new ForbiddenException(
        `Doanh nghiệp chưa được xác minh pháp nhân (APPROVED) hoặc đang tạm ngưng, không thể ${actionLabel} tin tuyển dụng.`,
      );
    }
  }

  // Kiểm tra dữ liệu tối thiểu, lương và hạn nộp trước khi gửi duyệt.
  private validateJobReadyForSubmission(
    job: JobRecordWithSkills,
    todayVn: string = getTodayInVietnam(),
  ): void {
    if (!job.title.trim()) {
      throw new BadRequestException(
        'Tiêu đề tin tuyển dụng không được để trống trước khi gửi duyệt.',
      );
    }

    if (!job.description.trim()) {
      throw new BadRequestException(
        'Mô tả công việc không được để trống trước khi gửi duyệt.',
      );
    }

    this.validateSalaryRange(job.salaryMin, job.salaryMax);

    const deadlineStr = formatDateOnly(job.deadline);
    if (deadlineStr !== null) {
      this.validateAndParseDeadline(deadlineStr, todayVn);
    }
  }

  // Đánh giá các lý do chặn phê duyệt tin tuyển dụng (dùng cho Career Center và Employer).
  private evaluateApproveBlockReasons(
    job: CareerCenterJobRecord,
    todayVn: string,
  ): ApproveBlockReason[] {
    const reasons: ApproveBlockReason[] = [];

    if (job.company.verificationStatus !== CompanyVerificationStatus.APPROVED) {
      reasons.push('COMPANY_NOT_ELIGIBLE');
    }

    if (isJobDeadlineExpired(job.deadline, todayVn)) {
      reasons.push('DEADLINE_EXPIRED');
    }

    const hasInvalidSalary =
      (job.salaryMin !== null && job.salaryMin.lt(0)) ||
      (job.salaryMax !== null && job.salaryMax.lt(0)) ||
      (job.salaryMin !== null &&
        job.salaryMax !== null &&
        job.salaryMax.lt(job.salaryMin));

    if (!job.title.trim() || !job.description.trim() || hasInvalidSalary) {
      reasons.push('INVALID_CONTENT');
    }

    return reasons;
  }

  // Kiểm tra eligibility của tin tuyển dụng trước khi phê duyệt (Career Center).
  private assertJobEligibleToApprove(
    job: CareerCenterJobRecord,
    todayVn: string,
  ): void {
    if (isJobDeadlineExpired(job.deadline, todayVn)) {
      const deadlineStr = formatDateOnly(job.deadline);
      throw new ConflictException(
        `Không thể phê duyệt tin tuyển dụng vì hạn nộp hồ sơ (${deadlineStr}) đã quá hạn so với hôm nay (${todayVn}, giờ Việt Nam UTC+7). Vui lòng từ chối tin để doanh nghiệp gia hạn và gửi lại.`,
      );
    }

    const reasons = this.evaluateApproveBlockReasons(job, todayVn);
    if (reasons.includes('INVALID_CONTENT')) {
      throw new ConflictException(
        'Không thể phê duyệt tin tuyển dụng do nội dung lõi (tiêu đề, mô tả hoặc khoảng lương) không hợp lệ. Vui lòng từ chối tin kèm lý do để doanh nghiệp chỉnh sửa.',
      );
    }
  }

  // Hàm tiện ích gửi thông báo đến tất cả cán bộ Career Center khi doanh nghiệp gửi tin tuyển dụng mới hoặc gửi lại (resubmit).
  private async notifyCareerCenterOnJobSubmitted(
    job: JobRecordWithSkills,
    isResubmit: boolean,
  ): Promise<void> {
    try {
      const [reviewers, company] = await Promise.all([
        this.prisma.user.findMany({
          where: {
            status: UserStatus.ACTIVE,
            userRoles: {
              some: {
                role: {
                  code: 'CAREER_CENTER',
                },
              },
            },
          },
          select: { id: true },
        }),
        this.prisma.company.findUnique({
          where: { id: job.companyId },
          select: { name: true },
        }),
      ]);

      if (reviewers.length === 0) return;

      const companyName = company?.name ?? 'Doanh nghiệp';
      const type = isResubmit ? 'JOB_RESUBMITTED' : 'JOB_SUBMITTED';
      const title = isResubmit
        ? 'Tin tuyển dụng được gửi duyệt lại'
        : 'Tin tuyển dụng mới chờ xét duyệt';
      const message = isResubmit
        ? `${companyName} vừa gửi duyệt lại tin tuyển dụng "${job.title}". Vui lòng kiểm tra và xét duyệt.`
        : `${companyName} vừa gửi tin tuyển dụng "${job.title}" chờ Trung tâm Hướng nghiệp xét duyệt.`;
      const eventKey = `${isResubmit ? 'JOB_RESUBMIT' : 'JOB_SUBMIT'}:${job.id}:${job.updatedAt.toISOString()}`;

      await Promise.allSettled(
        reviewers.map((reviewer) =>
          this.notificationService.createNotification({
            userId: reviewer.id,
            type,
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
        `Lỗi gửi thông báo [${isResubmit ? 'JOB_RESUBMITTED' : 'JOB_SUBMITTED'}] cho jobId=${job.id}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  /**
   * Gửi thông báo đến doanh nghiệp khi tin tuyển dụng được xét duyệt.
   */
  private async notifyCompanyOnJobReviewed(
    job: CareerCenterJobRecord,
    decision: 'APPROVED' | 'REJECTED',
  ): Promise<void> {
    try {
      const recipientUserIds =
        await this.companyService.resolveCompanyNotificationRecipientUserIds(
          job.companyId,
        );

      if (recipientUserIds.length === 0) return;

      const timestamp = (job.reviewedAt ?? job.updatedAt).toISOString();
      const isApproved = decision === 'APPROVED';

      const type = isApproved ? 'JOB_APPROVED' : 'JOB_REJECTED';
      const title = isApproved
        ? 'Tin tuyển dụng đã được phê duyệt'
        : 'Tin tuyển dụng bị từ chối';
      const reasonSummary = job.rejectionReason
        ? this.truncateText(job.rejectionReason, 220)
        : '';
      const message = isApproved
        ? `Tin tuyển dụng "${job.title}" đã được Trung tâm Hướng nghiệp phê duyệt và chuyển sang trạng thái PUBLISHED.`
        : `Tin tuyển dụng "${job.title}" chưa được phê duyệt. Lý do: ${reasonSummary} Vui lòng mở chi tiết tin để chỉnh sửa và gửi duyệt lại.`;
      const eventKey = `${isApproved ? 'JOB_APPROVE' : 'JOB_REJECT'}:${job.id}:${timestamp}`;

      await Promise.allSettled(
        recipientUserIds.map((userId) =>
          this.notificationService.createNotification({
            userId,
            type,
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
        `Lỗi gửi thông báo [JOB_${decision}] cho jobId=${job.id}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  /**
   * Gửi thông báo in-app cô lập lỗi tới các đầu mối hợp lệ của doanh nghiệp khi Career Center đóng tin.
   * Trường hợp doanh nghiệp không còn tài khoản HR hoạt động (ví dụ HR bị khóa) -> ghi warn và bỏ qua êm ái.
   */
  private async notifyCompanyOnJobClosedByCareerCenter(
    job: CareerCenterJobRecord,
    reason: string | null,
  ): Promise<void> {
    try {
      const recipientUserIds =
        await this.companyService.resolveCompanyNotificationRecipientUserIds(
          job.companyId,
        );

      if (recipientUserIds.length === 0) {
        this.logger.warn(
          `Bỏ qua gửi thông báo [JOB_CLOSED_BY_CAREER_CENTER] cho jobId=${job.id} vì công ty ${job.companyId} không có tài khoản người nhận hoạt động.`,
        );
        return;
      }

      const title = 'Tin tuyển dụng đã bị Trung tâm Hướng nghiệp đóng';
      const reasonPart = reason
        ? ` Lý do: ${this.truncateText(reason, 220)}`
        : '';
      const message = `Tin tuyển dụng "${job.title}" đã được Trung tâm Hướng nghiệp đóng thủ công và chuyển sang trạng thái CLOSED.${reasonPart}`;
      const eventKey = `JOB_CLOSE_BY_CC:${job.id}:${job.updatedAt.toISOString()}`;

      const results = await Promise.allSettled(
        recipientUserIds.map((userId) =>
          this.notificationService.createNotification({
            userId,
            type: 'JOB_CLOSED_BY_CAREER_CENTER',
            title,
            message,
            resourceType: 'JOB',
            resourceId: job.id,
            eventKey,
          }),
        ),
      );

      results.forEach((result, index) => {
        if (result.status === 'rejected') {
          this.logger.error(
            `Lỗi gửi thông báo [JOB_CLOSED_BY_CAREER_CENTER] cho jobId=${job.id}, userId=${recipientUserIds[index]}: ${
              result.reason instanceof Error
                ? result.reason.message
                : String(result.reason)
            }`,
          );
        }
      });
    } catch (error: unknown) {
      this.logger.error(
        `Lỗi gửi thông báo [JOB_CLOSED_BY_CAREER_CENTER] cho jobId=${job.id}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  // Hàm tiện ích chuyển đổi number | null | undefined sang Prisma.Decimal | null để lưu vào DB.
  // Nếu value là undefined hoặc null -> trả về null.
  // Nếu value là number hợp lệ -> trả về Prisma.Decimal tương ứng.
  private toOptionalDecimal(
    value: number | null | undefined,
  ): Prisma.Decimal | null {
    if (value === undefined || value === null) return null;
    return new Prisma.Decimal(value);
  }

  // Hàm tiện ích chuyển đổi Prisma.Decimal | null sang number | null để trả về cho client.
  private decimalToNumber(value: Prisma.Decimal | null): number | null {
    if (value === null) return null;
    return value.toNumber();
  }

  // Hàm tiện ích so sánh hai giá trị Prisma.Decimal | null.
  private areDecimalsEqual(
    a: Prisma.Decimal | null,
    b: Prisma.Decimal | null,
  ): boolean {
    if (a === null && b === null) return true;
    if (a === null || b === null) return false;
    return a.equals(b);
  }

  // Hàm kiểm tra tính hợp lệ của mức lương (salaryMin, salaryMax) theo các quy tắc:
  private validateSalaryRange(
    salaryMin: Prisma.Decimal | null,
    salaryMax: Prisma.Decimal | null,
  ): void {
    if (salaryMin !== null && salaryMin.lt(0)) {
      throw new BadRequestException(
        'Mức lương tối thiểu (salaryMin) không được âm.',
      );
    }

    if (salaryMax !== null && salaryMax.lt(0)) {
      throw new BadRequestException(
        'Mức lương tối đa (salaryMax) không được âm.',
      );
    }

    if (salaryMin !== null && salaryMax !== null && salaryMax.lt(salaryMin)) {
      throw new BadRequestException(
        'Mức lương tối đa (salaryMax) phải lớn hơn hoặc bằng mức lương tối thiểu (salaryMin).',
      );
    }
  }

  // Hàm kiểm tra tính hợp lệ của deadline (YYYY-MM-DD) và chuyển sang Date UTC.
  private validateAndParseDeadline(
    deadlineStr: string,
    todayVn: string = getTodayInVietnam(),
  ): Date {
    const trimmed = deadlineStr.trim();

    if (!isValidDateOnlyString(trimmed)) {
      throw new BadRequestException(
        'Hạn nộp hồ sơ (deadline) không đúng định dạng YYYY-MM-DD hoặc ngày không tồn tại.',
      );
    }

    if (trimmed < todayVn) {
      throw new BadRequestException(
        `Hạn nộp hồ sơ (deadline) phải từ ngày hiện tại (${todayVn}, giờ Việt Nam UTC+7) trở đi.`,
      );
    }

    return parseDateOnlyToUtc(trimmed);
  }

  // Hàm chuẩn hóa và kiểm tra danh sách kỹ năng (skills) của tin tuyển dụng:
  // - Loại bỏ khoảng trắng đầu/cuối của skillName và requiredLevel.
  // - Nếu skillName trống -> ném BadRequestException.
  // - Nếu skillName bị trùng lặp (không phân biệt chữ hoa/thường) -> ném BadRequestException.
  // - Trả về danh sách NormalizedSkill đã chuẩn hóa.
  private normalizeAndValidateSkills(
    skills: JobSkillItemDto[],
  ): NormalizedSkill[] {
    const seen = new Set<string>();
    const normalized: NormalizedSkill[] = [];

    for (const item of skills) {
      const skillName = item.skillName.trim();
      if (!skillName) {
        throw new BadRequestException('Tên kỹ năng không được để trống.');
      }

      const key = skillName.toLowerCase();
      if (seen.has(key)) {
        throw new BadRequestException(
          `Kỹ năng "${skillName}" bị trùng lặp trong danh sách (không phân biệt chữ hoa/thường).`,
        );
      }

      seen.add(key);
      normalized.push({
        skillName,
        requiredLevel: item.requiredLevel?.trim() || null,
      });
    }

    return normalized;
  }

  // Hàm so sánh hai danh sách kỹ năng đã chuẩn hóa (NormalizedSkill) để xác định xem chúng có giống nhau hay không.
  // So sánh dựa trên skillName (không phân biệt chữ hoa/thường) và requiredLevel.
  private areSkillListsEqual(
    current: NormalizedSkill[],
    incoming: NormalizedSkill[],
  ): boolean {
    if (current.length !== incoming.length) return false;

    const sortFn = (a: NormalizedSkill, b: NormalizedSkill) =>
      a.skillName.toLowerCase().localeCompare(b.skillName.toLowerCase());

    const sortedCurrent = [...current].sort(sortFn);
    const sortedIncoming = [...incoming].sort(sortFn);

    return sortedCurrent.every(
      (item, index) =>
        item.skillName === sortedIncoming[index].skillName &&
        item.requiredLevel === sortedIncoming[index].requiredLevel,
    );
  }

  // Hàm tiện ích ánh xạ dữ liệu JobRecordWithSkills từ DB sang định dạng trả về cho client.
  private mapJobResponse(job: JobRecordWithSkills, todayVn: string) {
    return {
      id: job.id,
      companyId: job.companyId,
      createdBy: job.createdBy,
      title: job.title,
      description: job.description,
      location: job.location,
      employmentType: job.employmentType,
      workMode: job.workMode,
      salaryMin: this.decimalToNumber(job.salaryMin),
      salaryMax: this.decimalToNumber(job.salaryMax),
      deadline: formatDateOnly(job.deadline),
      status: job.status,
      isExpired:
        job.status === JobStatus.PUBLISHED &&
        isJobDeadlineExpired(job.deadline, todayVn),
      rejectionReason: job.rejectionReason,
      reviewedBy: job.reviewedBy ? 'Career Center' : null,
      reviewedAt: job.reviewedAt,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
      skills: job.skills,
    };
  }

  // Hàm tiện ích ánh xạ dữ liệu CareerCenterJobRecord từ DB sang định dạng trả về cho Career Center.
  private mapCareerCenterJobResponse(
    job: CareerCenterJobRecord,
    todayVn: string,
  ) {
    const approveBlockReasons =
      job.status === JobStatus.PENDING_APPROVAL
        ? this.evaluateApproveBlockReasons(job, todayVn)
        : [];

    return {
      id: job.id,
      companyId: job.companyId,
      createdBy: job.createdBy,
      title: job.title,
      description: job.description,
      location: job.location,
      employmentType: job.employmentType,
      workMode: job.workMode,
      salaryMin: this.decimalToNumber(job.salaryMin),
      salaryMax: this.decimalToNumber(job.salaryMax),
      deadline: formatDateOnly(job.deadline),
      status: job.status,
      isExpired:
        job.status === JobStatus.PUBLISHED &&
        isJobDeadlineExpired(job.deadline, todayVn),
      rejectionReason: job.rejectionReason,
      reviewedBy: job.reviewedBy,
      reviewedAt: job.reviewedAt,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
      skills: job.skills,
      company: job.company,
      creator: job.creator,
      reviewer: job.reviewer,
      canApprove:
        job.status === JobStatus.PENDING_APPROVAL &&
        approveBlockReasons.length === 0,
      approveBlockReasons,
    };
  }

  // Hàm tiện ích cắt bớt chuỗi text nếu vượt quá maxLength, thêm dấu "..." vào cuối.
  private truncateText(text: string, maxLength: number): string {
    if (text.length <= maxLength) return text;
    return `${text.slice(0, maxLength).trimEnd()}...`;
  }

  // Hàm tiện ích chuẩn hóa địa chỉ IP (IPv4/IPv6) để lưu vào ActivityLog, cắt bớt nếu quá dài (45 ký tự).
  private normalizeIpAddress(ipAddress?: string): string | null {
    return ipAddress ? ipAddress.slice(0, 45) : null;
  }

  // Hàm tiện ích kiểm tra xem lỗi có phải là lỗi vi phạm ràng buộc duy nhất của Prisma hay không (ví dụ: trùng skillName trong job_skills).
  private isPrismaUniqueConstraintError(error: unknown): boolean {
    return (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    );
  }
}
