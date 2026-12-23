import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { getRawValue } from './create-job.dto';
import {
  MAX_PUBLIC_JOB_LIMIT,
  MAX_PUBLIC_JOB_PAGE,
  normalizeOptionalText,
  normalizePaginationNumber,
  RawTransformParams,
} from './query-public-jobs.dto';

/**
 * Chuẩn hóa query param boolean nghiêm ngặt:
 * chỉ chấp nhận true/false hoặc chuỗi "true"/"false" (không phân biệt hoa/thường).
 * null hoặc chuỗi rác (ví dụ "yes", "1", "") trả chuỗi rỗng/giá trị gốc để @IsBoolean() chặn 400.
 */
function normalizeOptionalBoolean(raw: unknown): unknown {
  if (raw === undefined) return undefined;
  if (raw === null) return '';
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'string') {
    const normalized = raw.trim().toLowerCase();
    if (normalized === 'true') return true;
    if (normalized === 'false') return false;
    return raw;
  }
  return raw;
}

export class QueryPublicCompaniesDto {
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
    description: `Số doanh nghiệp mỗi trang (tối đa ${MAX_PUBLIC_JOB_LIMIT})`,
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
      'Tìm doanh nghiệp không dấu theo tên (name) hoặc lĩnh vực (industry)',
    example: 'phan mem',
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
    description: 'Lọc theo lĩnh vực hoạt động (industry), hỗ trợ không dấu',
    example: 'cong nghe',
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
      'Đặt true nếu chỉ muốn lấy doanh nghiệp đang có ít nhất 1 tin tuyển dụng công khai còn hạn nộp',
    default: false,
    example: true,
  })
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeOptionalBoolean(getRawValue(obj, key, value)),
  )
  @IsOptional()
  @IsBoolean({
    message: 'Tham số hasActiveJobs chỉ chấp nhận true hoặc false.',
  })
  hasActiveJobs?: boolean = false;
}
