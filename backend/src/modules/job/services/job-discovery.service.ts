import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { CompanyVerificationStatus, JobStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { CompanyService } from '../../company/services/company.service';
import {
  formatDateOnly,
  getTodayInVietnam,
  parseDateOnlyToUtc,
} from '../../../common/utils/job-date.util';
import { QueryPublicJobsDto } from '../dto/query-public-jobs.dto';

// =====================================================================
// SELECT ALLOWLIST — CHỈ TRẢ DỮ LIỆU ĐƯỢC PHÉP CÔNG KHAI
// Tuyệt đối loại bỏ:
// - Job: rejectionReason, reviewedBy, reviewedAt, createdBy, status (nội bộ kiểm duyệt)
// - Company: taxCode, email, phone, verificationStatus, relationshipStatus, logoFileId, storageKey
// =====================================================================

const PUBLIC_COMPANY_BASE_SELECT = {
  id: true,
  name: true,
  industry: true,
  companySize: true,
  website: true,
  address: true,
  logoFile: {
    select: {
      storageKey: true,
    },
  },
} satisfies Prisma.CompanySelect;

const PUBLIC_JOB_LIST_SELECT = {
  id: true,
  title: true,
  location: true,
  employmentType: true,
  workMode: true,
  salaryMin: true,
  salaryMax: true,
  deadline: true,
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
  company: {
    select: PUBLIC_COMPANY_BASE_SELECT,
  },
} satisfies Prisma.JobSelect;

const PUBLIC_JOB_DETAIL_SELECT = {
  ...PUBLIC_JOB_LIST_SELECT,
  description: true,
  company: {
    select: {
      ...PUBLIC_COMPANY_BASE_SELECT,
      description: true,
    },
  },
} satisfies Prisma.JobSelect;

type PublicJobListRecord = Prisma.JobGetPayload<{
  select: typeof PUBLIC_JOB_LIST_SELECT;
}>;

type PublicJobDetailRecord = Prisma.JobGetPayload<{
  select: typeof PUBLIC_JOB_DETAIL_SELECT;
}>;

@Injectable()
export class JobDiscoveryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly companyService: CompanyService,
  ) {}

  // =====================================================================
  // 1. DANH SÁCH, TÌM KIẾM KHÔNG DẤU, LỌC ĐA TIÊU CHÍ & PHÂN TRANG
  // =====================================================================

  /**
   * Truy vấn danh sách tin tuyển dụng công khai (GET /api/v1/jobs).
   * Áp dụng 5 lớp bảo vệ bắt buộc:
   * 1. j.status = 'PUBLISHED'
   * 2. j.deadline IS NULL OR j.deadline >= todayVn (Asia/Ho_Chi_Minh, UTC+7)
   * 3. c.verification_status = 'APPROVED' (loại PENDING, REJECTED, SUSPENDED)
   * 4. Lọc kỹ năng bằng EXISTS (OR logic, không nhân bản dòng)
   * 5. Chiến lược 2 bước: Bước 1 raw SQL tham số hóa (unaccent), Bước 2 Prisma findMany + select allowlist
   */
  async searchPublicJobs(query: QueryPublicJobsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const offset = (page - 1) * limit;

    // Kiểm tra tính hợp lệ của khoảng hạn nộp nếu cả 2 đầu mút đều được gửi
    if (
      query.deadlineFrom &&
      query.deadlineTo &&
      query.deadlineFrom > query.deadlineTo
    ) {
      throw new BadRequestException(
        'Khoảng hạn nộp không hợp lệ: deadlineFrom không được lớn hơn deadlineTo.',
      );
    }

    const todayVn = getTodayInVietnam();
    const todayVnDate = parseDateOnlyToUtc(todayVn);

    // 3 điều kiện công khai bắt buộc (luôn luôn gắn vào mọi câu truy vấn)
    const conditions: Prisma.Sql[] = [
      Prisma.sql`j.status = ${JobStatus.PUBLISHED}::job_status`, // Tin tuyển dụng đã được duyệt và công khai
      Prisma.sql`(j.deadline IS NULL OR j.deadline >= ${todayVn}::date)`, // Tin tuyển dụng chưa hết hạn nộp
      Prisma.sql`c.verification_status = ${CompanyVerificationStatus.APPROVED}::company_verification_status`, // Công ty đã được duyệt và công khai
    ];

    // Tìm kiếm không dấu tiếng Việt theo title, description và tên doanh nghiệp
    if (query.keyword) {
      const escapedKeyword = this.escapeLikePattern(query.keyword);
      // Sử dụng LOWER + unaccent để tìm kiếm không phân biệt chữ hoa/thường và không dấu
      conditions.push(Prisma.sql`(
        LOWER(unaccent(j.title)) LIKE '%' || LOWER(unaccent(${escapedKeyword})) || '%' ESCAPE '\\'
        OR LOWER(unaccent(j.description)) LIKE '%' || LOWER(unaccent(${escapedKeyword})) || '%' ESCAPE '\\'
        OR LOWER(unaccent(c.name)) LIKE '%' || LOWER(unaccent(${escapedKeyword})) || '%' ESCAPE '\\'
      )`);
    }

    // Lọc theo ngành nghề / lĩnh vực doanh nghiệp (companies.industry), hỗ trợ tiếng Việt không dấu
    if (query.industry) {
      const escapedIndustry = this.escapeLikePattern(query.industry);
      conditions.push(Prisma.sql`(
        c.industry IS NOT NULL
        AND LOWER(unaccent(c.industry)) LIKE '%' || LOWER(unaccent(${escapedIndustry})) || '%' ESCAPE '\\'
      )`);
    }

    // Lọc theo địa điểm làm việc (jobs.location), hỗ trợ tiếng Việt không dấu
    if (query.location) {
      const escapedLocation = this.escapeLikePattern(query.location);
      conditions.push(Prisma.sql`(
        j.location IS NOT NULL
        AND LOWER(unaccent(j.location)) LIKE '%' || LOWER(unaccent(${escapedLocation})) || '%' ESCAPE '\\'
      )`);
    }

    // Lọc theo loại hình công việc (FULL_TIME, PART_TIME, INTERNSHIP, CONTRACT)
    if (query.employmentType) {
      conditions.push(
        Prisma.sql`j.employment_type = ${query.employmentType}::employment_type`,
      );
    }

    // Lọc theo hình thức làm việc (ONSITE, REMOTE, HYBRID); tin work_mode = NULL tự động bị loại
    if (query.workMode) {
      conditions.push(Prisma.sql`j.work_mode = ${query.workMode}::work_mode`);
    }

    // Lọc theo doanh nghiệp cụ thể
    if (query.companyId) {
      conditions.push(Prisma.sql`j.company_id = ${query.companyId}::uuid`);
    }

    // Lọc theo khoảng hạn nộp hồ sơ (khi truyền cụ thể, tin deadline = NULL sẽ không khớp)
    if (query.deadlineFrom) {
      conditions.push(Prisma.sql`j.deadline >= ${query.deadlineFrom}::date`);
    }
    if (query.deadlineTo) {
      conditions.push(Prisma.sql`j.deadline <= ${query.deadlineTo}::date`);
    }

    // Lọc kỹ năng bằng EXISTS (OR logic) — tận dụng Expression Index idx_job_skills_lower_skill_name
    // và không gây trùng dòng khi một tin khớp nhiều kỹ năng cùng lúc
    if (query.skills && query.skills.length > 0) {
      const skillValues = query.skills.map((skill) => Prisma.sql`${skill}`);
      conditions.push(Prisma.sql`
        EXISTS (
          SELECT 1
          FROM public.job_skills js
          WHERE js.job_id = j.id
            AND LOWER(btrim(js.skill_name)) IN (${Prisma.join(skillValues)})
        )
      `);
    }

    const whereClause = Prisma.join(conditions, ' AND ');

    // Bước 1: Đếm tổng số tin khớp + lấy đúng danh sách UUID của trang hiện tại
    const [countRows, idRows] = await this.prisma.$transaction([
      this.prisma.$queryRaw<Array<{ total: number }>>`
        SELECT COUNT(*)::int AS total
        FROM public.jobs j
        INNER JOIN public.companies c ON c.id = j.company_id
        WHERE ${whereClause}
      `,
      this.prisma.$queryRaw<Array<{ id: string }>>`
        SELECT j.id
        FROM public.jobs j
        INNER JOIN public.companies c ON c.id = j.company_id
        WHERE ${whereClause}
        ORDER BY j.created_at DESC, j.id DESC
        LIMIT ${limit}
        OFFSET ${offset}
      `,
    ]);

    const total = Number(countRows[0]?.total ?? 0);
    const ids = idRows.map((row) => row.id);

    if (ids.length === 0) {
      return {
        items: [],
        meta: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      };
    }

    // Bước 2: Tải dữ liệu bằng Prisma select allowlist và tái khẳng định điều kiện công khai
    // để chặn race condition nếu tin vừa bị đóng hoặc công ty vừa bị suspend giữa 2 câu truy vấn
    const records = await this.prisma.job.findMany({
      where: {
        id: { in: ids },
        status: JobStatus.PUBLISHED,
        company: {
          verificationStatus: CompanyVerificationStatus.APPROVED,
        },
        OR: [{ deadline: null }, { deadline: { gte: todayVnDate } }],
      },
      select: PUBLIC_JOB_LIST_SELECT,
    });

    // Giữ nguyên thứ tự created_at DESC, id DESC từ Bước 1 (IN (...) không đảm bảo thứ tự)
    const recordMap = new Map(records.map((job) => [job.id, job]));
    const orderedJobs = ids
      .map((id) => recordMap.get(id))
      .filter((job): job is PublicJobListRecord => Boolean(job));

    // Gom và sinh Presigned URL một lần cho mỗi storageKey trùng nhau trong trang
    const logoUrlMap = await this.resolveUniqueLogoUrls(
      orderedJobs.map((job) => job.company.logoFile?.storageKey),
    );

    const items = orderedJobs.map((job) =>
      this.mapPublicJobListItem(job, logoUrlMap),
    );

    return {
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // =====================================================================
  // 2. XEM CHI TIẾT TIN TUYỂN DỤNG CÔNG KHAI
  // =====================================================================

  /**
   * Xem chi tiết 01 tin tuyển dụng công khai (GET /api/v1/jobs/:id).
   * Trả về 404 thống nhất cho mọi trường hợp: không tồn tại, DRAFT, PENDING_APPROVAL,
   * REJECTED, CLOSED, đã hết hạn (UTC+7), hoặc công ty không ở trạng thái APPROVED.
   */
  async getPublicJobDetail(jobId: string) {
    const todayVn = getTodayInVietnam();
    const todayVnDate = parseDateOnlyToUtc(todayVn);

    const job = await this.prisma.job.findFirst({
      where: {
        id: jobId,
        status: JobStatus.PUBLISHED,
        company: {
          verificationStatus: CompanyVerificationStatus.APPROVED,
        },
        OR: [{ deadline: null }, { deadline: { gte: todayVnDate } }],
      },
      select: PUBLIC_JOB_DETAIL_SELECT,
    });

    if (!job) {
      throw new NotFoundException(
        'Không tìm thấy tin tuyển dụng hoặc tin không còn mở tuyển.',
      );
    }

    const logoUrl = await this.companyService.resolveLogoUrl(
      job.company.logoFile?.storageKey,
    );

    return this.mapPublicJobDetail(job, logoUrl);
  }

  // =====================================================================
  // 3. PRIVATE HELPERS
  // =====================================================================

  /**
   * Thoát các ký tự đại diện đặc biệt của SQL LIKE (\, %, _)
   * để người dùng tìm "100%" hay "a_b" không vô tình mở rộng mẫu quét.
   */
  private escapeLikePattern(raw: string): string {
    return raw.replace(/[\\%_]/g, '\\$&');
  }

  // Chuyển Prisma.Decimal | null thành number | null để trả về JSON
  private decimalToNumber(value: Prisma.Decimal | null): number | null {
    return value === null ? null : Number(value);
  }

  // Lấy danh sách Presigned URL cho các storageKey khác nhau trong trang hiện tại
  private async resolveUniqueLogoUrls(
    storageKeys: Array<string | null | undefined>,
  ) {
    const uniqueKeys = Array.from(
      new Set(storageKeys.filter((key): key is string => Boolean(key))),
    );

    const entries = await Promise.all(
      uniqueKeys.map(
        async (key) =>
          [key, await this.companyService.resolveLogoUrl(key)] as const,
      ),
    );

    return new Map(entries);
  }

  // Hàm map dữ liệu từ PublicJobListRecord sang PublicJobListItemDto, đồng thời gắn logoUrl từ map đã gom
  private mapPublicJobListItem(
    job: PublicJobListRecord,
    logoUrlMap: Map<string, string | null>,
  ) {
    const storageKey = job.company.logoFile?.storageKey ?? null;
    const { logoFile: _ignoredLogoFile, ...companyPublicFields } = job.company;

    return {
      id: job.id,
      title: job.title,
      location: job.location,
      employmentType: job.employmentType,
      workMode: job.workMode,
      salaryMin: this.decimalToNumber(job.salaryMin),
      salaryMax: this.decimalToNumber(job.salaryMax),
      deadline: formatDateOnly(job.deadline),
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
      skills: job.skills,
      company: {
        ...companyPublicFields,
        logoUrl: storageKey ? (logoUrlMap.get(storageKey) ?? null) : null,
      },
    };
  }

  // Hàm map dữ liệu từ PublicJobDetailRecord sang PublicJobDetailDto, đồng thời gắn logoUrl đã resolve
  private mapPublicJobDetail(
    job: PublicJobDetailRecord,
    logoUrl: string | null,
  ) {
    const { logoFile: _ignoredLogoFile, ...companyPublicFields } = job.company;

    return {
      id: job.id,
      title: job.title,
      description: job.description,
      location: job.location,
      employmentType: job.employmentType,
      workMode: job.workMode,
      salaryMin: this.decimalToNumber(job.salaryMin),
      salaryMax: this.decimalToNumber(job.salaryMax),
      deadline: formatDateOnly(job.deadline),
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
      skills: job.skills,
      company: {
        ...companyPublicFields,
        logoUrl,
      },
    };
  }
}
