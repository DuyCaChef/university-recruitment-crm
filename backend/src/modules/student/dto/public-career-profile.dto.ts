import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const MAX_PUBLIC_STUDENT_PAGE = 100000;
export const MAX_PUBLIC_STUDENT_LIMIT = 100;
export const MAX_PUBLIC_STUDENT_SKILL_FILTERS = 20;

export const PUBLIC_CAREER_PROFILE_SORT_FIELDS = [
  'updatedAt',
  'fullName',
  'academicYear',
];

export type PublicCareerProfileSortBy =
  (typeof PUBLIC_CAREER_PROFILE_SORT_FIELDS)[number];

interface RawTransformParams {
  obj: unknown;
  key: string;
  value: unknown;
}

/**
 * Lấy giá trị gốc từ query string trước khi class-transformer tự ép kiểu ngầm.
 * Tránh lỗi biến chuỗi rỗng "" thành 0 hoặc "abc" bị chuyển sai.
 */
function getRawQueryValue(
  obj: unknown,
  key: string,
  fallback: unknown,
): unknown {
  if (obj && typeof obj === 'object' && key in obj) {
    return (obj as Record<string, unknown>)[key];
  }
  return fallback;
}

function normalizeOptionalText(raw: unknown): unknown {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw !== 'string') return raw;
  const trimmed = raw.trim();
  return trimmed === '' ? undefined : trimmed;
}

function normalizeOptionalInt(raw: unknown): unknown {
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

function normalizeStrictBoolean(raw: unknown): unknown {
  if (raw === undefined) return undefined;
  if (raw === null) return '__INVALID_BOOLEAN__';
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'string') {
    const normalized = raw.trim().toLowerCase();
    if (normalized === 'true') return true;
    if (normalized === 'false') return false;
  }
  return '__INVALID_BOOLEAN__';
}

/**
 * Hỗ trợ truyền skills theo cả 2 dạng:
 * - ?skills=React,NestJS
 * - ?skills=React&skills=NestJS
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

export class PublicCareerProfileQueryDto {
  @ApiPropertyOptional({
    description: 'Số trang hiện tại (bắt đầu từ 1)',
    default: 1,
    minimum: 1,
    maximum: MAX_PUBLIC_STUDENT_PAGE,
    example: 1,
  })
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeOptionalInt(getRawQueryValue(obj, key, value)),
  )
  @IsOptional()
  @IsInt({ message: 'Số trang (page) phải là số nguyên.' })
  @Min(1, { message: 'Số trang (page) tối thiểu là 1.' })
  @Max(MAX_PUBLIC_STUDENT_PAGE, {
    message: `Số trang (page) không được vượt quá ${MAX_PUBLIC_STUDENT_PAGE}.`,
  })
  page?: number = 1;

  @ApiPropertyOptional({
    description: `Số hồ sơ mỗi trang (tối đa ${MAX_PUBLIC_STUDENT_LIMIT})`,
    default: 10,
    minimum: 1,
    maximum: MAX_PUBLIC_STUDENT_LIMIT,
    example: 10,
  })
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeOptionalInt(getRawQueryValue(obj, key, value)),
  )
  @IsOptional()
  @IsInt({ message: 'Số bản ghi mỗi trang (limit) phải là số nguyên.' })
  @Min(1, { message: 'Số bản ghi mỗi trang (limit) tối thiểu là 1.' })
  @Max(MAX_PUBLIC_STUDENT_LIMIT, {
    message: `Số bản ghi mỗi trang (limit) tối đa là ${MAX_PUBLIC_STUDENT_LIMIT}.`,
  })
  limit?: number = 10;

  @ApiPropertyOptional({
    description:
      'Từ khóa tìm không phân biệt dấu tiếng Việt trên họ tên, ngành, khoa, tên kỹ năng, công ty/vị trí kinh nghiệm và tên/vai trò/công nghệ dự án. Không quét trên văn bản tự do (bio, mô tả) để tránh dò ngược PII.',
    example: 'cong nghe thong tin',
    maxLength: 200,
  })
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeOptionalText(getRawQueryValue(obj, key, value)),
  )
  @IsOptional()
  @IsString({ message: 'Từ khóa tìm kiếm (keyword) phải là chuỗi ký tự.' })
  @MaxLength(200, {
    message: 'Từ khóa tìm kiếm (keyword) không được vượt quá 200 ký tự.',
  })
  keyword?: string;

  @ApiPropertyOptional({
    description: 'Lọc theo ngành đào tạo (hỗ trợ tiếng Việt không dấu)',
    example: 'cong nghe thong tin',
    maxLength: 150,
  })
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeOptionalText(getRawQueryValue(obj, key, value)),
  )
  @IsOptional()
  @IsString({ message: 'Ngành đào tạo (major) phải là chuỗi ký tự.' })
  @MaxLength(150, {
    message: 'Ngành đào tạo (major) không được vượt quá 150 ký tự.',
  })
  major?: string;

  @ApiPropertyOptional({
    description: 'Lọc theo khoa (hỗ trợ tiếng Việt không dấu)',
    example: 'khoa cong nghe thong tin',
    maxLength: 150,
  })
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeOptionalText(getRawQueryValue(obj, key, value)),
  )
  @IsOptional()
  @IsString({ message: 'Khoa (faculty) phải là chuỗi ký tự.' })
  @MaxLength(150, {
    message: 'Khoa (faculty) không được vượt quá 150 ký tự.',
  })
  faculty?: string;

  @ApiPropertyOptional({
    description: 'Lọc theo khóa tuyển sinh (ví dụ: 23 hoặc 2023)',
    example: 23,
  })
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeOptionalInt(getRawQueryValue(obj, key, value)),
  )
  @IsOptional()
  @IsInt({ message: 'Khóa tuyển sinh (academicYear) phải là số nguyên.' })
  @Min(1, { message: 'Khóa tuyển sinh (academicYear) phải lớn hơn 0.' })
  @Max(9999, { message: 'Khóa tuyển sinh (academicYear) không hợp lệ.' })
  academicYear?: number;

  @ApiPropertyOptional({
    description:
      'Lọc theo kỹ năng (logic OR — khớp chính xác tên kỹ năng không phân biệt hoa/thường, không nhầm Java với JavaScript). Chấp nhận ?skills=React,NestJS hoặc ?skills=React&skills=NestJS.',
    type: [String],
    example: ['ReactJS', 'NestJS'],
  })
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeSkillsQuery(getRawQueryValue(obj, key, value)),
  )
  @IsOptional()
  @IsArray({ message: 'Danh sách kỹ năng (skills) không hợp lệ.' })
  @ArrayMaxSize(MAX_PUBLIC_STUDENT_SKILL_FILTERS, {
    message: `Chỉ được lọc tối đa ${MAX_PUBLIC_STUDENT_SKILL_FILTERS} kỹ năng trong một lần tra cứu.`,
  })
  @IsString({ each: true, message: 'Mỗi kỹ năng lọc phải là chuỗi ký tự.' })
  @MaxLength(100, {
    each: true,
    message: 'Tên mỗi kỹ năng lọc không được vượt quá 100 ký tự.',
  })
  skills?: string[];

  @ApiPropertyOptional({
    description:
      'Alias tương thích ngược cho tham số skill đơn của API /api/v1/career-profiles cũ (sẽ được gộp chung vào bộ lọc skills).',
    example: 'NestJS',
    maxLength: 100,
  })
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeOptionalText(getRawQueryValue(obj, key, value)),
  )
  @IsOptional()
  @IsString({ message: 'Kỹ năng (skill) phải là chuỗi ký tự.' })
  @MaxLength(100, {
    message: 'Kỹ năng (skill) không được vượt quá 100 ký tự.',
  })
  skill?: string;

  @ApiPropertyOptional({
    description: 'Lọc sinh viên có/chưa có kinh nghiệm làm việc (true/false)',
    example: true,
  })
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeStrictBoolean(getRawQueryValue(obj, key, value)),
  )
  @IsOptional()
  @IsBoolean({
    message: 'hasExperience phải là giá trị boolean (true hoặc false).',
  })
  hasExperience?: boolean;

  @ApiPropertyOptional({
    description:
      'Lọc theo từ khóa kinh nghiệm (tên công ty hoặc vị trí, hỗ trợ tiếng Việt không dấu)',
    example: 'backend intern',
    maxLength: 150,
  })
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeOptionalText(getRawQueryValue(obj, key, value)),
  )
  @IsOptional()
  @IsString({
    message: 'Từ khóa kinh nghiệm (experienceKeyword) phải là chuỗi ký tự.',
  })
  @MaxLength(150, {
    message:
      'Từ khóa kinh nghiệm (experienceKeyword) không được vượt quá 150 ký tự.',
  })
  experienceKeyword?: string;

  @ApiPropertyOptional({
    description: 'Lọc sinh viên có/chưa có dự án cá nhân (true/false)',
    example: true,
  })
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeStrictBoolean(getRawQueryValue(obj, key, value)),
  )
  @IsOptional()
  @IsBoolean({
    message: 'hasProject phải là giá trị boolean (true hoặc false).',
  })
  hasProject?: boolean;

  @ApiPropertyOptional({
    description:
      'Lọc theo từ khóa dự án (tên dự án, vai trò hoặc công nghệ, hỗ trợ tiếng Việt không dấu)',
    example: 'nestjs',
    maxLength: 150,
  })
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeOptionalText(getRawQueryValue(obj, key, value)),
  )
  @IsOptional()
  @IsString({
    message: 'Từ khóa dự án (projectKeyword) phải là chuỗi ký tự.',
  })
  @MaxLength(150, {
    message: 'Từ khóa dự án (projectKeyword) không được vượt quá 150 ký tự.',
  })
  projectKeyword?: string;

  @ApiPropertyOptional({
    description: 'Trường sắp xếp được phép (whitelist)',
    enum: PUBLIC_CAREER_PROFILE_SORT_FIELDS,
    default: 'updatedAt',
  })
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeOptionalText(getRawQueryValue(obj, key, value)),
  )
  @IsOptional()
  @IsIn(PUBLIC_CAREER_PROFILE_SORT_FIELDS, {
    message: `Trường sắp xếp (sortBy) chỉ chấp nhận: ${PUBLIC_CAREER_PROFILE_SORT_FIELDS.join(', ')}.`,
  })
  sortBy?: PublicCareerProfileSortBy = 'updatedAt';

  @ApiPropertyOptional({
    description: 'Thứ tự sắp xếp (asc hoặc desc)',
    enum: ['asc', 'desc'],
    default: 'desc',
  })
  @Transform(({ obj, key, value }: RawTransformParams) => {
    const text = normalizeOptionalText(getRawQueryValue(obj, key, value));
    return typeof text === 'string' ? text.toLowerCase() : text;
  })
  @IsOptional()
  @IsIn(['asc', 'desc'], {
    message: 'Thứ tự sắp xếp (sortOrder) chỉ chấp nhận: asc hoặc desc.',
  })
  sortOrder?: 'asc' | 'desc' = 'desc';
}
