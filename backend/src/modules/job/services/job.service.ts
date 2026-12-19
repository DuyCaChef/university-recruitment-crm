import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { JobStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { CompanyService } from '../../company/services/company.service';
import { CreateJobDto, JobSkillItemDto } from '../dto/create-job.dto';
import { UpdateJobDto } from '../dto/update-job.dto';
import { QueryEmployerJobsDto } from '../dto/query-employer-jobs.dto';
import {
  formatDateOnly,
  getTodayInVietnam,
  isValidDateOnlyString,
  parseDateOnlyToUtc,
} from '../../../common/utils/job-date.util';

export interface EmployerJobActionContext {
  userId: string;
  ipAddress?: string;
}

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

@Injectable()
export class JobService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly companyService: CompanyService,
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

    const deadlineDate =
      dto.deadline !== undefined && dto.deadline !== null
        ? this.validateAndParseDeadline(dto.deadline)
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

      return this.mapJobResponse(createdJob);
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

    return {
      items: records.map((job) => this.mapJobResponse(job)),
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

    return this.mapJobResponse(job);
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

    const parsedIncomingDeadline =
      dto.deadline !== undefined
        ? dto.deadline === null
          ? null
          : this.validateAndParseDeadline(dto.deadline)
        : undefined;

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
          const disallowedFields = providedFields.filter(
            (field) => field !== 'description',
          );
          if (disallowedFields.length > 0) {
            throw new BadRequestException(
              `Tin tuyển dụng đang ở trạng thái PUBLISHED chỉ được phép chỉnh sửa trực tiếp trường description. Các trường bị chặn: ${disallowedFields.join(', ')}.`,
            );
          }
        }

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

      return this.mapJobResponse(updatedJob);
    } catch (error: unknown) {
      if (this.isPrismaUniqueConstraintError(error)) {
        throw new BadRequestException(
          'Danh sách kỹ năng chứa mục bị trùng lặp (không phân biệt chữ hoa/thường).',
        );
      }
      throw error;
    }
  }

  // =====================================================================
  // 2. PRIVATE HELPERS (ELIGIBILITY, VALIDATION, DIFF & SERIALIZER)
  // =====================================================================

  // Hàm kiểm tra eligibility của doanh nghiệp thông qua public contract của CompanyService (BR-JOB-04).
  // Nếu không eligible, ném ForbiddenException với thông báo chuẩn.
  private async ensureCompanyEligibleToRecruit(
    companyId: string,
  ): Promise<void> {
    const isEligible = await this.companyService.canCompanyRecruit(companyId);
    if (!isEligible) {
      throw new ForbiddenException(
        'Doanh nghiệp chưa được xác minh pháp nhân (APPROVED) hoặc đang tạm ngưng, không thể tạo hoặc chỉnh sửa tin tuyển dụng.',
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
  private validateAndParseDeadline(deadlineStr: string): Date {
    const trimmed = deadlineStr.trim();

    if (!isValidDateOnlyString(trimmed)) {
      throw new BadRequestException(
        'Hạn nộp hồ sơ (deadline) không đúng định dạng YYYY-MM-DD hoặc ngày không tồn tại.',
      );
    }

    const todayVn = getTodayInVietnam();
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
  private mapJobResponse(job: JobRecordWithSkills) {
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
      rejectionReason: job.rejectionReason,
      reviewedBy: job.reviewedBy ? 'Career Center' : null,
      reviewedAt: job.reviewedAt,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
      skills: job.skills,
    };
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
