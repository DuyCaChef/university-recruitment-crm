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
  registerDecorator,
  ValidateNested,
  type ValidationOptions,
} from 'class-validator';
import { isValidDateOnlyString } from '../../../common/utils/job-date.util';

// Giới hạn khớp DECIMAL(15, 2) trong PostgreSQL
export const MAX_JOB_SALARY = 9_999_999_999_999.99;
export const MAX_JOB_SKILLS = 30;

interface RawTransformParams {
  obj: unknown;
  key: string;
  value: unknown;
}

/**
 * Đọc giá trị JSON thô trên object nguồn để vô hiệu hóa việc enableImplicitConversion
 * tự ép kiểu (ví dụ: 123 -> "123", true -> "true", null -> 0) trước khi validate.
 */
export function getRawValue(
  obj: unknown,
  key: string,
  fallback: unknown,
): unknown {
  if (obj && typeof obj === 'object' && key in obj) {
    return (obj as Record<string, unknown>)[key];
  }
  return fallback;
}

/**
 * Chuẩn hóa chuỗi bắt buộc: chỉ trim khi đúng kiểu string, giữ nguyên kiểu sai để @IsString() chặn 400.
 */
export function normalizeRequiredString(
  obj: unknown,
  key: string,
  fallback: unknown,
): unknown {
  const raw = getRawValue(obj, key, fallback);
  return typeof raw === 'string' ? raw.trim() : raw;
}

/**
 * Chuẩn hóa giá trị chuỗi văn bản tùy chọn (location, requiredLevel):
 * trim khoảng trắng đầu/cuối và quy đổi chuỗi rỗng về null.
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
 * Chuẩn hóa chuỗi ngày tùy chọn (deadline):
 * bảo toàn undefined/null để xóa hạn nộp; trim chuỗi nhưng KHÔNG đổi "" / "   " thành null
 * để @IsDateOnlyString() trả 400 cho chuỗi toàn khoảng trắng.
 */
export function normalizeNullableDateOnly(value: unknown): unknown {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value === 'string') {
    return value.trim();
  }
  return value;
}

/**
 * Chuẩn hóa giá trị số tùy chọn (salaryMin, salaryMax):
 * - undefined / null giữ nguyên để không làm mất thao tác xóa lương về SQL NULL.
 * - Chuỗi rỗng hoặc toàn khoảng trắng trả NaN để bị @IsNumber chặn 400.
 * - Không chấp nhận boolean, ký hiệu mũ (1e5) hoặc chuỗi chứa ký tự lạ.
 */
export function normalizeNullableNumber(value: unknown): unknown {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed === '') return Number.NaN;
    if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
      return Number(trimmed);
    }
    return Number.NaN;
  }
  return Number.NaN;
}

/**
 * Custom validator tái sử dụng isValidDateOnlyString():
 * kiểm tra đúng định dạng YYYY-MM-DD và ngày tồn tại thực tế trên lịch (chặn 2026-02-30).
 */
export function IsDateOnlyString(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string): void {
    registerDecorator({
      name: 'isDateOnlyString',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown): boolean {
          return typeof value === 'string' && isValidDateOnlyString(value);
        },
        defaultMessage(): string {
          return 'Hạn nộp hồ sơ (deadline) phải đúng định dạng YYYY-MM-DD và là ngày tồn tại trên lịch.';
        },
      },
    });
  };
}

export class JobSkillItemDto {
  @ApiProperty({
    example: 'TypeScript',
    description: 'Tên kỹ năng yêu cầu (không rỗng, tối đa 100 ký tự)',
    maxLength: 100,
  })
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeRequiredString(obj, key, value),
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
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeNullableString(getRawValue(obj, key, value)),
  )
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
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeRequiredString(obj, key, value),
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
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeRequiredString(obj, key, value),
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
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeNullableString(getRawValue(obj, key, value)),
  )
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
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeNullableNumber(getRawValue(obj, key, value)),
  )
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
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeNullableNumber(getRawValue(obj, key, value)),
  )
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
      'Hạn nộp hồ sơ định dạng YYYY-MM-DD (hết hạn cuối ngày 23:59:59 UTC+7; bỏ qua hoặc gửi null nếu không giới hạn hạn nộp)',
    nullable: true,
  })
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeNullableDateOnly(getRawValue(obj, key, value)),
  )
  @IsOptional()
  @IsString({
    message: 'Hạn nộp hồ sơ (deadline) phải là chuỗi ngày YYYY-MM-DD.',
  })
  @IsDateOnlyString({
    message:
      'Hạn nộp hồ sơ (deadline) không đúng định dạng YYYY-MM-DD hoặc ngày không tồn tại trên lịch.',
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