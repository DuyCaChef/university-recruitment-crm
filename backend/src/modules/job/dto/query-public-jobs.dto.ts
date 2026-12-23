import { ApiPropertyOptional } from '@nestjs/swagger';
import { EmploymentType, WorkMode } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  IsNumber,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { getRawValue, IsDateOnlyString } from './create-job.dto';

export const MAX_PUBLIC_JOB_PAGE = 100000;
export const MAX_PUBLIC_JOB_LIMIT = 100;
export const MAX_PUBLIC_JOB_SKILL_FILTERS = 20;
export const MAX_PUBLIC_JOB_SALARY = 9_999_999_999_999;

export interface RawTransformParams {
  obj: unknown;
  key: string;
  value: unknown;
}

/**
 * Chuẩn hóa chuỗi lọc tùy chọn: cắt khoảng trắng đầu/cuối;
 * chuỗi rỗng chuyển thành undefined để bỏ qua bộ lọc.
 * Giá trị không phải string (ví dụ object/array lồng nhau) giữ nguyên để validator trả 400.
 */
export function normalizeOptionalText(raw: unknown): unknown {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw !== 'string') return raw;
  const trimmed = raw.trim();
  return trimmed === '' ? undefined : trimmed;
}

/**
 * Chuẩn hóa tham số enum trên query string (không phân biệt hoa/thường khi nhập).
 */
function normalizeOptionalEnum(raw: unknown): unknown {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw !== 'string') return raw;
  const trimmed = raw.trim().toUpperCase();
  return trimmed === '' ? undefined : trimmed;
}

/**
 * Chuyển chuỗi số trên query string thành number; không truyền thì giữ undefined (nhận default).
 * Chuỗi rỗng hoặc chữ cái sẽ thành NaN/0 để validator chặn với lỗi 400 thay vì âm thầm bỏ qua.
 */
export function normalizePaginationNumber(raw: unknown): unknown {
  if (raw === undefined) return undefined;
  if (raw === null) return Number.NaN;
  if (typeof raw === 'number') return raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed === '') return Number.NaN;
    return Number(trimmed);
  }
  return Number.NaN;
}

/**
 * Chuẩn hóa bộ lọc skills hỗ trợ cả 2 cách truyền trên URL:
 * - ?skills=Java,Python
 * - ?skills=Java&skills=Python
 * Tự động trim, chuyển chữ thường và loại trùng lặp để khớp Expression Index idx_job_skills_lower_skill_name.
 */
function normalizeSkillsQuery(raw: unknown): unknown {
  if (raw === undefined || raw === null) return undefined;

  const rawItems = Array.isArray(raw)
    ? raw
    : typeof raw === 'string'
      ? [raw]
      : null;

  if (!rawItems) return raw;
  if (rawItems.some((item) => typeof item !== 'string')) return raw;

  const normalized = Array.from(
    new Set(
      (rawItems as string[])
        .flatMap((item) => item.split(','))
        .map((item) => item.trim().toLowerCase())
        .filter((item) => item.length > 0),
    ),
  );

  return normalized.length === 0 ? undefined : normalized;
}

export class QueryPublicJobsDto {
  @ApiPropertyOptional({
    description: 'Số trang hiện tại (bắt đầu từ 1)',
    default: 1,
    minimum: 1,
    maximum: MAX_PUBLIC_JOB_PAGE,
    example: 1,
  })
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizePaginationNumber(getRawValue(obj, key, value)),
  )
  @IsOptional()
  @IsInt({ message: 'Số trang (page) phải là số nguyên.' })
  @Min(1, { message: 'Số trang (page) tối thiểu là 1.' })
  @Max(MAX_PUBLIC_JOB_PAGE, {
    message: `Số trang (page) không được vượt quá ${MAX_PUBLIC_JOB_PAGE}.`,
  })
  page?: number = 1;

  @ApiPropertyOptional({
    description: `Số tin tuyển dụng mỗi trang (tối đa ${MAX_PUBLIC_JOB_LIMIT})`,
    default: 10,
    minimum: 1,
    maximum: MAX_PUBLIC_JOB_LIMIT,
    example: 10,
  })
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizePaginationNumber(getRawValue(obj, key, value)),
  )
  @IsOptional()
  @IsInt({ message: 'Số bản ghi mỗi trang (limit) phải là số nguyên.' })
  @Min(1, { message: 'Số bản ghi mỗi trang (limit) tối thiểu là 1.' })
  @Max(MAX_PUBLIC_JOB_LIMIT, {
    message: `Số bản ghi mỗi trang (limit) tối đa là ${MAX_PUBLIC_JOB_LIMIT}.`,
  })
  limit?: number = 10;

  @ApiPropertyOptional({
    description:
      'Từ khóa tìm không phân biệt dấu tiếng Việt trong tiêu đề (title), mô tả (description) và tên doanh nghiệp (companies.name)',
    example: 'cong nghe',
    maxLength: 200,
  })
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeOptionalText(getRawValue(obj, key, value)),
  )
  @IsOptional()
  @IsString({ message: 'Từ khóa tìm kiếm (keyword) phải là chuỗi ký tự.' })
  @MaxLength(200, {
    message: 'Từ khóa tìm kiếm (keyword) không được vượt quá 200 ký tự.',
  })
  keyword?: string;

  @ApiPropertyOptional({
    description:
      'Lọc theo lĩnh vực hoạt động của doanh nghiệp (companies.industry), hỗ trợ tiếng Việt không dấu',
    example: 'phan mem',
    maxLength: 100,
  })
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeOptionalText(getRawValue(obj, key, value)),
  )
  @IsOptional()
  @IsString({ message: 'Ngành nghề (industry) phải là chuỗi ký tự.' })
  @MaxLength(100, {
    message: 'Ngành nghề (industry) không được vượt quá 100 ký tự.',
  })
  industry?: string;

  @ApiPropertyOptional({
    description:
      'Lọc theo địa điểm làm việc (jobs.location), hỗ trợ tiếng Việt không dấu',
    example: 'an giang',
    maxLength: 255,
  })
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeOptionalText(getRawValue(obj, key, value)),
  )
  @IsOptional()
  @IsString({ message: 'Địa điểm (location) phải là chuỗi ký tự.' })
  @MaxLength(255, {
    message: 'Địa điểm (location) không được vượt quá 255 ký tự.',
  })
  location?: string;

  @ApiPropertyOptional({
    description:
      'Lọc theo loại hình công việc (FULL_TIME, PART_TIME, INTERNSHIP, CONTRACT)',
    enum: EmploymentType,
    example: EmploymentType.INTERNSHIP,
  })
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeOptionalEnum(getRawValue(obj, key, value)),
  )
  @IsOptional()
  @IsEnum(EmploymentType, {
    message: `Loại hình công việc (employmentType) không hợp lệ. Chỉ chấp nhận: ${Object.values(EmploymentType).join(', ')}.`,
  })
  employmentType?: EmploymentType;

  @ApiPropertyOptional({
    description:
      'Lọc theo hình thức làm việc (ONSITE, REMOTE, HYBRID). Tin có workMode = null sẽ không khớp bộ lọc này.',
    enum: WorkMode,
    example: WorkMode.REMOTE,
  })
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeOptionalEnum(getRawValue(obj, key, value)),
  )
  @IsOptional()
  @IsEnum(WorkMode, {
    message: `Hình thức làm việc (workMode) không hợp lệ. Chỉ chấp nhận: ${Object.values(WorkMode).join(', ')}.`,
  })
  workMode?: WorkMode;

  @ApiPropertyOptional({
    description:
      'Lọc theo kỹ năng yêu cầu (logic OR — khớp ít nhất 1 kỹ năng). Chấp nhận ?skills=Java,Python hoặc ?skills=Java&skills=Python.',
    type: [String],
    example: ['Java', 'Python'],
  })
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeSkillsQuery(getRawValue(obj, key, value)),
  )
  @IsOptional()
  @IsArray({ message: 'Danh sách kỹ năng (skills) không hợp lệ.' })
  @ArrayMaxSize(MAX_PUBLIC_JOB_SKILL_FILTERS, {
    message: `Chỉ được lọc tối đa ${MAX_PUBLIC_JOB_SKILL_FILTERS} kỹ năng trong một lần tìm kiếm.`,
  })
  @IsString({ each: true, message: 'Mỗi kỹ năng lọc phải là chuỗi ký tự.' })
  @MaxLength(100, {
    each: true,
    message: 'Tên mỗi kỹ năng lọc không được vượt quá 100 ký tự.',
  })
  skills?: string[];

  @ApiPropertyOptional({
    description:
      'Lọc các tin tuyển dụng công khai thuộc một doanh nghiệp cụ thể (UUID v4)',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeOptionalText(getRawValue(obj, key, value)),
  )
  @IsOptional()
  @IsUUID('4', {
    message: 'Mã doanh nghiệp (companyId) không đúng định dạng UUID v4.',
  })
  companyId?: string;

  @ApiPropertyOptional({
    description: 'Lọc tin có hạn nộp từ ngày này trở về sau (YYYY-MM-DD)',
    example: '2026-12-22',
  })
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeOptionalText(getRawValue(obj, key, value)),
  )
  @IsOptional()
  @IsString({ message: 'deadlineFrom phải là chuỗi ngày YYYY-MM-DD.' })
  @IsDateOnlyString({
    message:
      'deadlineFrom không đúng định dạng YYYY-MM-DD hoặc ngày không tồn tại trên lịch.',
  })
  deadlineFrom?: string;

  @ApiPropertyOptional({
    description: 'Lọc tin có hạn nộp đến hết ngày này (YYYY-MM-DD)',
    example: '2027-01-31',
  })
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeOptionalText(getRawValue(obj, key, value)),
  )
  @IsOptional()
  @IsString({ message: 'deadlineTo phải là chuỗi ngày YYYY-MM-DD.' })
  @IsDateOnlyString({
    message:
      'deadlineTo không đúng định dạng YYYY-MM-DD hoặc ngày không tồn tại trên lịch.',
  })
  deadlineTo?: string;

  @ApiPropertyOptional({
    description:
      'Lọc tin có mức lương tối thiểu đáp ứng ngưỡng này (VNĐ). Tin lương thỏa thuận (cả min và max đều null) sẽ không khớp.',
    minimum: 0,
    maximum: MAX_PUBLIC_JOB_SALARY,
    example: 10000000,
  })
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizePaginationNumber(getRawValue(obj, key, value)),
  )
  @IsOptional()
  @IsNumber(
    { allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 },
    {
      message:
        'Mức lương tối thiểu (salaryMin) phải là số hợp lệ (tối đa 2 chữ số thập phân).',
    },
  )
  @Min(0, { message: 'Mức lương tối thiểu (salaryMin) không được âm.' })
  @Max(MAX_PUBLIC_JOB_SALARY, {
    message: `Mức lương tối thiểu (salaryMin) không được vượt quá ${MAX_PUBLIC_JOB_SALARY}.`,
  })
  salaryMin?: number;

  @ApiPropertyOptional({
    description:
      'Lọc tin có mức lương giao với ngưỡng tối đa này (VNĐ). Tin lương thỏa thuận (cả min và max đều null) sẽ không khớp.',
    minimum: 0,
    maximum: MAX_PUBLIC_JOB_SALARY,
    example: 20000000,
  })
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizePaginationNumber(getRawValue(obj, key, value)),
  )
  @IsOptional()
  @IsNumber(
    { allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 },
    {
      message:
        'Mức lương tối đa (salaryMax) phải là số hợp lệ (tối đa 2 chữ số thập phân).',
    },
  )
  @Min(0, { message: 'Mức lương tối đa (salaryMax) không được âm.' })
  @Max(MAX_PUBLIC_JOB_SALARY, {
    message: `Mức lương tối đa (salaryMax) không được vượt quá ${MAX_PUBLIC_JOB_SALARY}.`,
  })
  salaryMax?: number;
}
