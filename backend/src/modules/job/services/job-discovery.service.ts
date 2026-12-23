import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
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
import { QueryBookmarksDto } from '../dto/query-bookmarks.dto';
import { QueryPublicCompaniesDto } from '../dto/query-public-companies.dto';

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

const SAVED_JOB_LIST_SELECT = {
  id: true,
  jobId: true,
  createdAt: true,
  job: {
    select: {
      ...PUBLIC_JOB_LIST_SELECT,
      status: true,
      company: {
        select: {
          ...PUBLIC_COMPANY_BASE_SELECT,
          verificationStatus: true,
        },
      },
    },
  },
} satisfies Prisma.SavedJobSelect;

export type JobAvailabilityStatus =
  'AVAILABLE' | 'CLOSED' | 'EXPIRED' | 'UNAVAILABLE';

type PublicJobListRecord = Prisma.JobGetPayload<{
  select: typeof PUBLIC_JOB_LIST_SELECT;
}>;

type PublicJobDetailRecord = Prisma.JobGetPayload<{
  select: typeof PUBLIC_JOB_DETAIL_SELECT;
}>;

type SavedJobListRecord = Prisma.SavedJobGetPayload<{
  select: typeof SAVED_JOB_LIST_SELECT;
}>;

type PublicCompanyDirectoryRecord = Prisma.CompanyGetPayload<{
  select: typeof PUBLIC_COMPANY_BASE_SELECT;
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
  async searchPublicJobs(query: QueryPublicJobsDto, userId?: string) {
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

    // Kiểm tra tính hợp lệ của khoảng mức lương nếu cả 2 đầu mút đều được gửi
    if (
      query.salaryMin !== undefined &&
      query.salaryMax !== undefined &&
      query.salaryMin > query.salaryMax
    ) {
      throw new BadRequestException(
        'Khoảng mức lương không hợp lệ: salaryMin không được lớn hơn salaryMax.',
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

    // Lọc khoảng lương giao nhau (overlap). Tin lương thỏa thuận (NULL, NULL) tự động bị loại.
    if (query.salaryMin !== undefined) {
      conditions.push(
        Prisma.sql`COALESCE(j.salary_max, j.salary_min) >= ${query.salaryMin}::numeric`,
      );
    }
    if (query.salaryMax !== undefined) {
      conditions.push(
        Prisma.sql`COALESCE(j.salary_min, j.salary_max) <= ${query.salaryMax}::numeric`,
      );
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
    // Chạy song song: gom Presigned URL logo + 1 câu query lấy tập jobId đã bookmark (tránh N+1)
    const [logoUrlMap, bookmarkedJobIds] = await Promise.all([
      this.resolveUniqueLogoUrls(
        orderedJobs.map((job) => job.company.logoFile?.storageKey),
      ),
      this.resolveBookmarkedJobIds(
        userId,
        orderedJobs.map((job) => job.id),
      ),
    ]);

    const items = orderedJobs.map((job) =>
      this.mapPublicJobListItem(job, logoUrlMap, bookmarkedJobIds.has(job.id)),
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
  async getPublicJobDetail(jobId: string, userId?: string) {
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

    const [logoUrl, isBookmarked] = await Promise.all([
      this.companyService.resolveLogoUrl(job.company.logoFile?.storageKey),
      this.isJobBookmarkedByUser(userId, job.id),
    ]);

    return this.mapPublicJobDetail(job, logoUrl, isBookmarked);
  }

  // =====================================================================
  // 3. QUẢN LÝ BOOKMARK JOB CHO SINH VIÊN (TASK-S3-09 - P1)
  // =====================================================================
  /**
   * Lưu một tin tuyển dụng vào danh sách yêu thích (POST /api/v1/jobs/:jobId/bookmark).
   * Quy tắc:
   * - studentId luôn lấy từ JWT (userId) -> không tin client gửi (Anti-IDOR).
   * - Chỉ cho lưu tin đang công khai (PUBLISHED, còn hạn UTC+7, công ty APPROVED) -> sai trả 404.
   * - Chặn lưu trùng bằng UNIQUE(student_id, job_id) trong DB -> bắt P2002 trả 409 Conflict.
   */
  async createBookmark(userId: string, jobId: string) {
    const studentId = await this.resolveRequiredStudentId(userId);
    const todayVn = getTodayInVietnam();
    const todayVnDate = parseDateOnlyToUtc(todayVn);

    try {
      const saved = await this.prisma.$transaction(async (tx) => {
        const eligibleJob = await tx.job.findFirst({
          where: {
            id: jobId,
            status: JobStatus.PUBLISHED,
            company: {
              verificationStatus: CompanyVerificationStatus.APPROVED,
            },
            OR: [{ deadline: null }, { deadline: { gte: todayVnDate } }],
          },
          select: { id: true },
        });

        if (!eligibleJob) {
          throw new NotFoundException(
            'Không tìm thấy tin tuyển dụng hoặc tin không còn mở tuyển.',
          );
        }

        return tx.savedJob.create({
          data: {
            studentId,
            jobId: eligibleJob.id,
          },
          select: {
            id: true,
            jobId: true,
            createdAt: true,
          },
        });
      });

      return {
        id: saved.id,
        jobId: saved.jobId,
        isBookmarked: true,
        savedAt: saved.createdAt,
      };
    } catch (error) {
      // Bắt lỗi P2002 bên NGOÀI $transaction để PostgreSQL rollback sạch trước khi trả 409
      if (this.isPrismaUniqueConstraintError(error)) {
        throw new ConflictException(
          'Bạn đã lưu tin tuyển dụng này trong danh sách yêu thích rồi.',
        );
      }
      throw error;
    }
  }

  /**
   * Bỏ lưu một tin tuyển dụng (DELETE /api/v1/jobs/:jobId/bookmark).
   * - Luôn cho phép bỏ lưu dù tin đã đóng/hết hạn/công ty tạm ngưng (BR-JDISC-18).
   * - Không xóa Job khỏi bảng jobs.
   * - Dùng deleteMany kèm điều kiện kép (studentId AND jobId) để chống xóa chéo (Anti-IDOR).
   */
  async removeBookmark(userId: string, jobId: string) {
    const studentId = await this.resolveRequiredStudentId(userId);

    const result = await this.prisma.savedJob.deleteMany({
      where: {
        studentId,
        jobId,
      },
    });

    if (result.count === 0) {
      throw new NotFoundException(
        'Không tìm thấy tin tuyển dụng trong danh sách đã lưu của bạn.',
      );
    }

    return {
      jobId,
      isBookmarked: false,
    };
  }

  /**
   * Xem danh sách tin tuyển dụng đã lưu của sinh viên đang đăng nhập (GET /api/v1/jobs/bookmarks).
   * - Vẫn giữ lại tin đã CLOSED / EXPIRED / công ty không APPROVED (BR-JDISC-19, BR-JDISC-21).
   * - Trả isAvailable + availabilityStatus ('AVAILABLE' | 'CLOSED' | 'EXPIRED' | 'UNAVAILABLE')
   *   mà KHÔNG làm lộ trạng thái nội bộ (job.status, company.verificationStatus).
   * - Sắp xếp mặc định: mới lưu trước (created_at DESC, id DESC).
   */
  async getMyBookmarks(userId: string, query: QueryBookmarksDto) {
    const studentId = await this.resolveRequiredStudentId(userId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;
    const todayVn = getTodayInVietnam();

    const [total, records] = await this.prisma.$transaction([
      this.prisma.savedJob.count({
        where: { studentId },
      }),
      this.prisma.savedJob.findMany({
        where: { studentId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip,
        take: limit,
        select: SAVED_JOB_LIST_SELECT,
      }),
    ]);

    if (records.length === 0) {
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

    const logoUrlMap = await this.resolveUniqueLogoUrls(
      records.map((record) => record.job.company.logoFile?.storageKey),
    );

    const items = records.map((record) =>
      this.mapBookmarkItem(record, logoUrlMap, todayVn),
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

  /**
   * Lấy danh sách doanh nghiệp đã APPROVED (GET /api/v1/jobs/companies).
   * Phục vụ dropdown lọc theo công ty và trang khám phá doanh nghiệp cho sinh viên.
   * Chỉ trả dữ liệu công khai + activeJobCount; không trả dữ liệu nội bộ CRM.
   */
  async searchPublicCompanies(query: QueryPublicCompaniesDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const offset = (page - 1) * limit;
    const todayVn = getTodayInVietnam();
    const conditions: Prisma.Sql[] = [
      Prisma.sql`c.verification_status = ${CompanyVerificationStatus.APPROVED}::company_verification_status`,
    ];

    if (query.keyword) {
      const escapedKeyword = this.escapeLikePattern(query.keyword);
      conditions.push(Prisma.sql`(
    LOWER(unaccent(c.name)) LIKE '%' || LOWER(unaccent(${escapedKeyword})) || '%' ESCAPE '\\'
    OR (c.industry IS NOT NULL AND LOWER(unaccent(c.industry)) LIKE '%' || LOWER(unaccent(${escapedKeyword})) || '%' ESCAPE '\\')
  )`);
    }

    if (query.industry) {
      const escapedIndustry = this.escapeLikePattern(query.industry);
      conditions.push(Prisma.sql`(
    c.industry IS NOT NULL
    AND LOWER(unaccent(c.industry)) LIKE '%' || LOWER(unaccent(${escapedIndustry})) || '%' ESCAPE '\\'
  )`);
    }

    if (query.hasActiveJobs) {
      conditions.push(Prisma.sql`
    EXISTS (
      SELECT 1
      FROM public.jobs j
      WHERE j.company_id = c.id
        AND j.status = ${JobStatus.PUBLISHED}::job_status
        AND (j.deadline IS NULL OR j.deadline >= ${todayVn}::date)
    )
  `);
    }

    const whereClause = Prisma.join(conditions, ' AND ');

    // Bước 1: Đếm tổng doanh nghiệp khớp + lấy id kèm activeJobCount của trang hiện tại
    const [countRows, idRows] = await this.prisma.$transaction([
      this.prisma.$queryRaw<Array<{ total: number }>>`
    SELECT COUNT(*)::int AS total
    FROM public.companies c
    WHERE ${whereClause}
  `,
      this.prisma.$queryRaw<Array<{ id: string; activeJobCount: number }>>`
    SELECT
      c.id,
      (
        SELECT COUNT(*)::int
        FROM public.jobs j
        WHERE j.company_id = c.id
          AND j.status = ${JobStatus.PUBLISHED}::job_status
          AND (j.deadline IS NULL OR j.deadline >= ${todayVn}::date)
      ) AS "activeJobCount"
    FROM public.companies c
    WHERE ${whereClause}
    ORDER BY LOWER(c.name) ASC, c.id ASC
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

    const activeJobCountMap = new Map(
      idRows.map((row) => [row.id, Number(row.activeJobCount ?? 0)]),
    );

    // Bước 2: Tải trường công khai bằng allowlist và tái khẳng định APPROVED
    const records = await this.prisma.company.findMany({
      where: {
        id: { in: ids },
        verificationStatus: CompanyVerificationStatus.APPROVED,
      },
      select: PUBLIC_COMPANY_BASE_SELECT,
    });

    const recordMap = new Map(records.map((company) => [company.id, company]));
    const orderedCompanies = ids
      .map((id) => recordMap.get(id))
      .filter((company): company is PublicCompanyDirectoryRecord =>
        Boolean(company),
      );

    const logoUrlMap = await this.resolveUniqueLogoUrls(
      orderedCompanies.map((company) => company.logoFile?.storageKey),
    );

    const items = orderedCompanies.map((company) => {
      const storageKey = company.logoFile?.storageKey ?? null;
      const { logoFile: _ignoredLogoFile, ...companyPublicFields } = company;

      return {
        ...companyPublicFields,
        logoUrl: storageKey ? (logoUrlMap.get(storageKey) ?? null) : null,
        activeJobCount: activeJobCountMap.get(company.id) ?? 0,
      };
    });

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
  // 4. PRIVATE HELPERS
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

  /**
   * Tra student.id từ userId (bắt buộc cho các API Bookmark).
   * Ném 403 nếu tài khoản chưa có hồ sơ trong bảng students.
   */
  private async resolveRequiredStudentId(userId: string): Promise<string> {
    const student = await this.prisma.student.findUnique({
      where: { userId },
      select: { id: true },
    });

    if (!student) {
      throw new ForbiddenException(
        'Không tìm thấy hồ sơ sinh viên gắn với tài khoản đang đăng nhập.',
      );
    }

    return student.id;
  }

  /**
   * Tra student.id chỉ khi tài khoản thực sự mang vai trò STUDENT.
   * Giúp tính isBookmarked an toàn mà không cần giả định cấu trúc req.user.roles.
   */
  private async resolveStudentIdIfStudent(
    userId: string,
  ): Promise<string | null> {
    const student = await this.prisma.student.findFirst({
      where: {
        userId,
        user: {
          userRoles: {
            some: {
              role: { code: 'STUDENT' },
            },
          },
        },
      },
      select: { id: true },
    });

    return student?.id ?? null;
  }

  /**
   * Tải một lần duy nhất toàn bộ jobId mà sinh viên đã bookmark trong trang hiện tại (tránh N+1).
   */
  private async resolveBookmarkedJobIds(
    userId: string | undefined,
    jobIds: string[],
  ): Promise<Set<string>> {
    if (!userId || jobIds.length === 0) {
      return new Set<string>();
    }

    const studentId = await this.resolveStudentIdIfStudent(userId);
    if (!studentId) {
      return new Set<string>();
    }

    const savedRows = await this.prisma.savedJob.findMany({
      where: {
        studentId,
        jobId: { in: jobIds },
      },
      select: { jobId: true },
    });

    return new Set(savedRows.map((row) => row.jobId));
  }

  /**
   * Kiểm tra 01 jobId cụ thể đã được sinh viên hiện tại bookmark hay chưa.
   */
  private async isJobBookmarkedByUser(
    userId: string | undefined,
    jobId: string,
  ): Promise<boolean> {
    if (!userId) {
      return false;
    }

    const studentId = await this.resolveStudentIdIfStudent(userId);
    if (!studentId) {
      return false;
    }

    const existing = await this.prisma.savedJob.findUnique({
      where: {
        studentId_jobId: {
          studentId,
          jobId,
        },
      },
      select: { id: true },
    });

    return Boolean(existing);
  }

  /**
   * Quy đổi trạng thái nội bộ thành nhãn hiển thị công khai (Cách B).
   * Thứ tự ưu tiên đảm bảo không làm lộ trạng thái nội bộ như SUSPENDED, DRAFT hay REJECTED.
   */
  private resolveJobAvailability(
    job: {
      status: JobStatus;
      deadline: Date | null;
      company: { verificationStatus: CompanyVerificationStatus };
    },
    todayVn: string,
  ): { isAvailable: boolean; availabilityStatus: JobAvailabilityStatus } {
    if (job.company.verificationStatus !== CompanyVerificationStatus.APPROVED) {
      return { isAvailable: false, availabilityStatus: 'UNAVAILABLE' };
    }

    if (job.status === JobStatus.CLOSED) {
      return { isAvailable: false, availabilityStatus: 'CLOSED' };
    }

    if (job.status !== JobStatus.PUBLISHED) {
      return { isAvailable: false, availabilityStatus: 'UNAVAILABLE' };
    }

    if (job.deadline !== null) {
      const deadlineStr = formatDateOnly(job.deadline);
      if (deadlineStr && deadlineStr < todayVn) {
        return { isAvailable: false, availabilityStatus: 'EXPIRED' };
      }
    }

    return { isAvailable: true, availabilityStatus: 'AVAILABLE' };
  }

  private isPrismaUniqueConstraintError(error: unknown): boolean {
    return (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    );
  }

  // Hàm map dữ liệu từ PublicJobListRecord sang PublicJobListItemDto, đồng thời gắn logoUrl từ map đã gom
  private mapPublicJobListItem(
    job: PublicJobListRecord,
    logoUrlMap: Map<string, string | null>,
    isBookmarked: boolean,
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
      isBookmarked,
    };
  }

  // Hàm map dữ liệu từ PublicJobDetailRecord sang PublicJobDetailDto, đồng thời gắn logoUrl đã resolve
  private mapPublicJobDetail(
    job: PublicJobDetailRecord,
    logoUrl: string | null,
    isBookmarked: boolean,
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
      isBookmarked,
    };
  }

  private mapBookmarkItem(
    record: SavedJobListRecord,
    logoUrlMap: Map<string, string | null>,
    todayVn: string,
  ) {
    const availability = this.resolveJobAvailability(record.job, todayVn);

    // Tách bỏ 2 trường nội bộ trước khi tái sử dụng mapPublicJobListItem
    const { status: _ignoredJobStatus, company, ...jobPublicBase } = record.job;
    const {
      verificationStatus: _ignoredVerificationStatus,
      ...companyPublicBase
    } = company;

    return {
      id: record.id,
      jobId: record.jobId,
      savedAt: record.createdAt,
      isAvailable: availability.isAvailable,
      availabilityStatus: availability.availabilityStatus,
      job: this.mapPublicJobListItem(
        {
          ...jobPublicBase,
          company: companyPublicBase,
        },
        logoUrlMap,
        true,
      ),
    };
  }
}
