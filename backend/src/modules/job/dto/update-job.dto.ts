import { ApiPropertyOptional } from '@nestjs/swagger';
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
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  getRawValue,
  IsDateOnlyString,
  JobSkillItemDto,
  MAX_JOB_SALARY,
  MAX_JOB_SKILLS,
  normalizeNullableDateOnly,
  normalizeNullableNumber,
  normalizeNullableString,
  normalizeRequiredString,
} from './create-job.dto';

interface RawTransformParams {
  obj: unknown;
  key: string;
  value: unknown;
}

export class UpdateJobDto {
  @ApiPropertyOptional({
    example: 'Backend Engineer (NestJS / PostgreSQL)',
    maxLength: 200,
    description: 'Không cho phép gửi null hoặc chuỗi rỗng',
  })
  @ValidateIf((_obj, value) => value !== undefined)
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeRequiredString(obj, key, value),
  )
  @IsString({ message: 'Tiêu đề tin tuyển dụng phải là chuỗi ký tự.' })
  @IsNotEmpty({ message: 'Tiêu đề tin tuyển dụng không được để trống.' })
  @MaxLength(200, {
    message: 'Tiêu đề tin tuyển dụng không được vượt quá 200 ký tự.',
  })
  title?: string;

  @ApiPropertyOptional({
    example: 'Cập nhật mô tả chi tiết công việc và quyền lợi.',
    description:
      'Đây là trường duy nhất được phép chỉnh sửa trực tiếp khi tin đang PUBLISHED và chưa quá hạn (UTC+7)',
  })
  @ValidateIf((_obj, value) => value !== undefined)
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeRequiredString(obj, key, value),
  )
  @IsString({ message: 'Mô tả công việc phải là chuỗi ký tự.' })
  @IsNotEmpty({ message: 'Mô tả công việc không được để trống.' })
  description?: string;

  @ApiPropertyOptional({
    example: 'Cần Thơ / Remote',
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

  @ApiPropertyOptional({
    enum: EmploymentType,
    example: EmploymentType.FULL_TIME,
    description: 'Không cho phép gửi null',
  })
  @ValidateIf((_obj, value) => value !== undefined)
  @IsEnum(EmploymentType, {
    message:
      'Loại hình tuyển dụng (employmentType) không hợp lệ. Chỉ chấp nhận: FULL_TIME, PART_TIME, INTERNSHIP, CONTRACT.',
  })
  employmentType?: EmploymentType;

  @ApiPropertyOptional({
    enum: WorkMode,
    example: WorkMode.REMOTE,
    nullable: true,
  })
  @IsOptional()
  @IsEnum(WorkMode, {
    message:
      'Hình thức làm việc (workMode) không hợp lệ. Chỉ chấp nhận: ONSITE, REMOTE, HYBRID.',
  })
  workMode?: WorkMode | null;

  @ApiPropertyOptional({ example: 6000000, nullable: true })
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

  @ApiPropertyOptional({ example: 10000000, nullable: true })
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
    description: 'Định dạng YYYY-MM-DD (gửi null để gỡ hạn nộp hồ sơ)',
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
    description:
      'Nếu truyền sẽ thay thế toàn bộ danh sách kỹ năng hiện có (truyền [] để xóa hết; bỏ qua field này để giữ nguyên)',
  })
  @ValidateIf((_obj, value) => value !== undefined)
  @IsArray({ message: 'Danh sách kỹ năng (skills) phải là một mảng.' })
  @ArrayMaxSize(MAX_JOB_SKILLS, {
    message: `Chỉ được khai báo tối đa ${MAX_JOB_SKILLS} kỹ năng cho một tin tuyển dụng.`,
  })
  @ValidateNested({ each: true })
  @Type(() => JobSkillItemDto)
  skills?: JobSkillItemDto[];
}
