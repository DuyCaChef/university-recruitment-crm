import { ApiPropertyOptional } from '@nestjs/swagger';
import { EmploymentType, JobStatus, WorkMode } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const EMPLOYER_JOB_SORT_FIELDS = [
  'createdAt',
  'updatedAt',
  'deadline',
  'title',
] as const;

export type EmployerJobSortBy = (typeof EMPLOYER_JOB_SORT_FIELDS)[number];

export class QueryEmployerJobsDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @Type(() => Number)
  @IsOptional()
  @IsInt({ message: 'Tham số page phải là số nguyên.' })
  @Min(1, { message: 'Tham số page tối thiểu là 1.' })
  page?: number = 1;

  @ApiPropertyOptional({ default: 10, minimum: 1, maximum: 50 })
  @Type(() => Number)
  @IsOptional()
  @IsInt({ message: 'Tham số limit phải là số nguyên.' })
  @Min(1, { message: 'Tham số limit tối thiểu là 1.' })
  @Max(50, { message: 'Tham số limit tối đa là 50.' })
  limit?: number = 10;

  @ApiPropertyOptional({ enum: JobStatus })
  @IsOptional()
  @IsEnum(JobStatus, { message: 'Trạng thái status không hợp lệ.' })
  status?: JobStatus;

  @ApiPropertyOptional({ enum: EmploymentType })
  @IsOptional()
  @IsEnum(EmploymentType, {
    message: 'Loại hình tuyển dụng employmentType không hợp lệ.',
  })
  employmentType?: EmploymentType;

  @ApiPropertyOptional({ enum: WorkMode })
  @IsOptional()
  @IsEnum(WorkMode, {
    message: 'Hình thức làm việc workMode không hợp lệ.',
  })
  workMode?: WorkMode;

  @ApiPropertyOptional({
    example: 'Backend',
    description: 'Tìm kiếm theo tiêu đề tin tuyển dụng',
    maxLength: 100,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsOptional()
  @IsString({ message: 'Từ khóa tìm kiếm phải là chuỗi ký tự.' })
  @MaxLength(100, { message: 'Từ khóa tìm kiếm tối đa 100 ký tự.' })
  search?: string;

  @ApiPropertyOptional({
    enum: EMPLOYER_JOB_SORT_FIELDS,
    default: 'createdAt',
  })
  @IsOptional()
  @IsIn(EMPLOYER_JOB_SORT_FIELDS, {
    message: `Trường sắp xếp sortBy chỉ chấp nhận: ${EMPLOYER_JOB_SORT_FIELDS.join(', ')}.`,
  })
  sortBy?: EmployerJobSortBy = 'createdAt';

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'desc' })
  @IsOptional()
  @IsIn(['asc', 'desc'], {
    message: 'Thứ tự sắp xếp sortOrder chỉ chấp nhận: asc hoặc desc.',
  })
  sortOrder?: 'asc' | 'desc' = 'desc';
}