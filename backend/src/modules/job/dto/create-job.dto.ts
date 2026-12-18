import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EmploymentType, WorkMode } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

// Giới hạn khớp DECIMAL(15, 2) trong PostgreSQL
export const MAX_JOB_SALARY = 9_999_999_999_999.99;
export const MAX_JOB_SKILLS = 30;

/**
 * Chuẩn hóa giá trị chuỗi tùy chọn: cắt khoảng trắng đầu/cuối và quy đổi chuỗi rỗng về null.
 */
export function normalizeNullableString(value: unknown): unknown {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  }
  return value;
}

/**
 * Chuẩn hóa giá trị số tùy chọn (phòng tránh enableImplicitConversion ép "" -> 0 hoặc true -> 1).
 */
export function normalizeNullableNumber(value: unknown): unknown {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed === '') return null;
    if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
      return Number(trimmed);
    }
    return Number.NaN; // Không hợp lệ, sẽ bị class-validator chặn
  }
  return Number.NaN;
}

export class JobSkillItemDto {
  @ApiProperty({
    example: 'TypeScript',
    description: 'Tên kỹ năng yêu cầu (không rỗng, tối đa 100 ký tự)',
    maxLength: 100,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'Tên kỹ năng phải là chuỗi ký tự.' })
  @IsNotEmpty({ message: 'Tên kỹ năng không được để trống.' })
  @MaxLength(100, { message: 'Tên kỹ năng không được vượt quá 100 ký tự.' })
  skillName!: string;

  @ApiPropertyOptional({
    example: 'Cơ bản',
    description: 'Mức độ yêu cầu (tùy chọn, tối đa 30 ký tự)',
    maxLength: 30,
    nullable: true,
  })
  @Transform(({ value }: { value: unknown }) => normalizeNullableString(value))
  @IsOptional()
  @IsString({ message: 'Mức độ yêu cầu phải là chuỗi ký tự.' })
  @MaxLength(30, { message: 'Mức độ yêu cầu không được vượt quá 30 ký tự.' })
  requiredLevel?: string | null;
}

export class CreateJobDto {
  @ApiProperty({
    example: 'Thực tập sinh Backend NestJS',
    description: 'Tiêu đề tin tuyển dụng (bắt buộc, tối đa 200 ký tự)',
    maxLength: 200,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'Tiêu đề tin tuyển dụng phải là chuỗi ký tự.' })
  @IsNotEmpty({ message: 'Tiêu đề tin tuyển dụng không được để trống.' })
  @MaxLength(200, {
    message: 'Tiêu đề tin tuyển dụng không được vượt quá 200 ký tự.',
  })
  title!: string;

  @ApiProperty({
    example:
      'Tham gia phát triển API RESTful với NestJS, PostgreSQL và Prisma ORM.',
    description: 'Mô tả chi tiết công việc (bắt buộc)',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'Mô tả công việc phải là chuỗi ký tự.' })
  @IsNotEmpty({ message: 'Mô tả công việc không được để trống.' })
  description!: string;

  @ApiPropertyOptional({
    example: 'Long Xuyên, An Giang',
    description: 'Địa điểm làm việc (tùy chọn, tối đa 255 ký tự)',
    maxLength: 255,
    nullable: true,
  })
  @Transform(({ value }: { value: unknown }) => normalizeNullableString(value))
  @IsOptional()
  @IsString({ message: 'Địa điểm làm việc phải là chuỗi ký tự.' })
  @MaxLength(255, {
    message: 'Địa điểm làm việc không được vượt quá 255 ký tự.',
  })
  location?: string | null;

  @ApiProperty({
    enum: EmploymentType,
    example: EmploymentType.INTERNSHIP,
    description: 'Loại hình tuyển dụng (bắt buộc)',
  })
  @IsEnum(EmploymentType, {
    message:
      'Loại hình tuyển dụng (employmentType) không hợp lệ. Chỉ chấp nhận: FULL_TIME, PART_TIME, INTERNSHIP, CONTRACT.',
  })
  employmentType!: EmploymentType;

  @ApiPropertyOptional({
    enum: WorkMode,
    example: WorkMode.HYBRID,
    description: 'Hình thức làm việc (tùy chọn, không đặt mặc định)',
    nullable: true,
  })
  @IsOptional()
  @IsEnum(WorkMode, {
    message:
      'Hình thức làm việc (workMode) không hợp lệ. Chỉ chấp nhận: ONSITE, REMOTE, HYBRID.',
  })
  workMode?: WorkMode | null;

  @ApiPropertyOptional({
    example: 5000000,
    description: 'Mức lương tối thiểu (VNĐ, >= 0, tối đa 2 chữ số thập phân)',
    nullable: true,
  })
  @Transform(({ value }: { value: unknown }) => normalizeNullableNumber(value))
  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2, allowInfinity: false, allowNaN: false },
    {
      message:
        'Mức lương tối thiểu (salaryMin) phải là số hợp lệ (tối đa 2 chữ số thập phân).',
    },
  )
  @Min(0, { message: 'Mức lương tối thiểu (salaryMin) không được âm.' })
  @Max(MAX_JOB_SALARY, {
    message: 'Mức lương tối thiểu (salaryMin) vượt quá giới hạn cho phép.',
  })
  salaryMin?: number | null;

  @ApiPropertyOptional({
    example: 8000000,
    description:
      'Mức lương tối đa (VNĐ, >= 0, >= salaryMin nếu cả hai đều có giá trị)',
    nullable: true,
  })
  @Transform(({ value }: { value: unknown }) => normalizeNullableNumber(value))
  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2, allowInfinity: false, allowNaN: false },
    {
      message:
        'Mức lương tối đa (salaryMax) phải là số hợp lệ (tối đa 2 chữ số thập phân).',
    },
  )
  @Min(0, { message: 'Mức lương tối đa (salaryMax) không được âm.' })
  @Max(MAX_JOB_SALARY, {
    message: 'Mức lương tối đa (salaryMax) vượt quá giới hạn cho phép.',
  })
  salaryMax?: number | null;

  @ApiPropertyOptional({
    example: '2026-12-31',
    description:
      'Hạn nộp hồ sơ định dạng YYYY-MM-DD (hết hạn cuối ngày 23:59:59 UTC+7; để trống/null nếu không giới hạn hạn nộp)',
    nullable: true,
  })
  @Transform(({ value }: { value: unknown }) => normalizeNullableString(value))
  @IsOptional()
  @IsString({
    message: 'Hạn nộp hồ sơ (deadline) phải là chuỗi ngày YYYY-MM-DD.',
  })
  deadline?: string | null;

  @ApiPropertyOptional({
    type: [JobSkillItemDto],
    description: `Danh sách kỹ năng yêu cầu (tối đa ${MAX_JOB_SKILLS} kỹ năng, không trùng lặp không phân biệt hoa/thường)`,
  })
  @IsOptional()
  @IsArray({ message: 'Danh sách kỹ năng (skills) phải là một mảng.' })
  @ArrayMaxSize(MAX_JOB_SKILLS, {
    message: `Chỉ được khai báo tối đa ${MAX_JOB_SKILLS} kỹ năng cho một tin tuyển dụng.`,
  })
  @ValidateNested({ each: true })
  @Type(() => JobSkillItemDto)
  skills?: JobSkillItemDto[];
}
