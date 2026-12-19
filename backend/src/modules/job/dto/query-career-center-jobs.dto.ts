import { ApiPropertyOptional } from '@nestjs/swagger';
import { EmploymentType, JobStatus, WorkMode } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const CAREER_CENTER_JOB_STATUS_FILTER = [
  JobStatus.PENDING_APPROVAL,
  JobStatus.DRAFT,
  JobStatus.PUBLISHED,
  JobStatus.REJECTED,
  JobStatus.CLOSED,
  'ALL',
] as const;

export type CareerCenterJobStatusFilter =
  (typeof CAREER_CENTER_JOB_STATUS_FILTER)[number];

export const CAREER_CENTER_JOB_SORT_FIELDS = [
  'updatedAt',
  'createdAt',
  'deadline',
  'reviewedAt',
  'title',
] as const;

export type CareerCenterJobSortBy =
  (typeof CAREER_CENTER_JOB_SORT_FIELDS)[number];

const emptyToUndefined = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

export class QueryCareerCenterJobsDto {
  @ApiPropertyOptional({
    example: 1,
    default: 1,
    minimum: 1,
    description: 'Số trang hiện tại (bắt đầu từ 1)',
  })
  @Transform(emptyToUndefined)
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Tham số page phải là số nguyên.' })
  @Min(1, { message: 'Tham số page tối thiểu là 1.' })
  page?: number = 1;

  @ApiPropertyOptional({
    example: 10,
    default: 10,
    minimum: 1,
    maximum: 100,
    description: 'Số tin tuyển dụng mỗi trang (tối đa 100)',
  })
  @Transform(emptyToUndefined)
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Tham số limit phải là số nguyên.' })
  @Min(1, { message: 'Tham số limit tối thiểu là 1.' })
  @Max(100, { message: 'Tham số limit tối đa là 100.' })
  limit?: number = 10;

  @ApiPropertyOptional({
    enum: CAREER_CENTER_JOB_STATUS_FILTER,
    default: JobStatus.PENDING_APPROVAL,
    description:
      'Lọc theo trạng thái tin tuyển dụng. Mặc định PENDING_APPROVAL; truyền ALL để xem toàn bộ.',
  })
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsIn(CAREER_CENTER_JOB_STATUS_FILTER, {
    message: `Trạng thái lọc (status) chỉ chấp nhận: ${CAREER_CENTER_JOB_STATUS_FILTER.join(', ')}.`,
  })
  status?: CareerCenterJobStatusFilter = JobStatus.PENDING_APPROVAL;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Lọc tin tuyển dụng theo doanh nghiệp (hỗ trợ điều hướng từ Company 360°)',
  })
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsUUID('4', {
    message: 'Mã doanh nghiệp (companyId) phải là UUID v4 hợp lệ.',
  })
  companyId?: string;

  @ApiPropertyOptional({ enum: EmploymentType })
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsEnum(EmploymentType, {
    message: 'Loại hình tuyển dụng (employmentType) không hợp lệ.',
  })
  employmentType?: EmploymentType;

  @ApiPropertyOptional({ enum: WorkMode })
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsEnum(WorkMode, {
    message: 'Hình thức làm việc (workMode) không hợp lệ.',
  })
  workMode?: WorkMode;

  @ApiPropertyOptional({
    example: 'Backend',
    description: 'Tìm kiếm theo tiêu đề tin, tên doanh nghiệp hoặc mã số thuế',
    maxLength: 100,
  })
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString({ message: 'Từ khóa tìm kiếm (search) phải là chuỗi ký tự.' })
  @MaxLength(100, {
    message: 'Từ khóa tìm kiếm (search) tối đa 100 ký tự.',
  })
  search?: string;

  @ApiPropertyOptional({
    enum: CAREER_CENTER_JOB_SORT_FIELDS,
    default: 'updatedAt',
    description:
      'Trường sắp xếp theo allowlist. Mặc định updatedAt (giúp cả tin mới gửi và tin vừa gửi lại nổi lên trước).',
  })
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsIn(CAREER_CENTER_JOB_SORT_FIELDS, {
    message: `Trường sắp xếp (sortBy) chỉ chấp nhận: ${CAREER_CENTER_JOB_SORT_FIELDS.join(', ')}.`,
  })
  sortBy?: CareerCenterJobSortBy = 'updatedAt';

  @ApiPropertyOptional({
    enum: ['asc', 'desc'],
    default: 'desc',
    description: 'Thứ tự sắp xếp: desc (mới nhất lên trước) hoặc asc',
  })
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsIn(['asc', 'desc'], {
    message: 'Thứ tự sắp xếp (sortOrder) chỉ chấp nhận: asc hoặc desc.',
  })
  sortOrder?: 'asc' | 'desc' = 'desc';
}
