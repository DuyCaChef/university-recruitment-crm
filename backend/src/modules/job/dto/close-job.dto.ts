import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { getRawValue, normalizeNullableString } from './create-job.dto';

interface RawTransformParams {
  obj: unknown;
  key: string;
  value: unknown;
}

/**
 * DTO nhận body tùy chọn cho API POST /api/v1/career-center/jobs/:id/close.
 * - Kết hợp ValidationPipe (whitelist + forbidNonWhitelisted) để chặn mọi field lạ (status, companyId...).
 * - Dùng getRawValue để ngăn enableImplicitConversion tự ép 123 -> "123" hoặc true -> "true".
 */
export class CloseJobDto {
  @ApiPropertyOptional({
    example:
      'Đóng tin do doanh nghiệp đang tạm ngưng hoạt động hoặc nội dung vi phạm quy định.',
    description:
      'Lý do đóng tin thủ công (tùy chọn, tối đa 500 ký tự). Bỏ qua hoặc gửi null nếu không ghi lý do.',
    maxLength: 500,
    nullable: true,
  })
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeNullableString(getRawValue(obj, key, value)),
  )
  @IsOptional()
  @IsString({ message: 'Lý do đóng tin phải là chuỗi ký tự.' })
  @MaxLength(500, {
    message: 'Lý do đóng tin không được vượt quá 500 ký tự.',
  })
  reason?: string | null;
}
