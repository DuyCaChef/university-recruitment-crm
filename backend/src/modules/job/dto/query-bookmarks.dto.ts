import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { getRawValue } from './create-job.dto';
import {
  MAX_PUBLIC_JOB_LIMIT,
  MAX_PUBLIC_JOB_PAGE,
  normalizePaginationNumber,
  RawTransformParams,
} from './query-public-jobs.dto';

export class QueryBookmarksDto {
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
    description: `Số tin đã lưu mỗi trang (tối đa ${MAX_PUBLIC_JOB_LIMIT})`,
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
}
