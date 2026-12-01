import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export const COMPANY_VERIFY_DECISIONS = ['APPROVED', 'REJECTED'] as const;
export type CompanyVerifyDecision = (typeof COMPANY_VERIFY_DECISIONS)[number];

export class VerifyCompanyDto {
  @ApiProperty({
    enum: COMPANY_VERIFY_DECISIONS,
    example: 'APPROVED',
    description:
      'Quyết định xét duyệt doanh nghiệp: APPROVED (Phê duyệt) hoặc REJECTED (Từ chối)',
  })
  @IsIn(COMPANY_VERIFY_DECISIONS, {
    message: 'Trạng thái xét duyệt chỉ chấp nhận APPROVED hoặc REJECTED.',
  })
  status: CompanyVerifyDecision;

  // Lý do từ chối hồ sơ xét duyệt doanh nghiệp (chỉ bắt buộc khi status là REJECTED)
  @ApiPropertyOptional({
    example:
      'Mã số thuế chưa trùng khớp với thông tin đăng ký doanh nghiệp trên Cổng thông tin quốc gia.',
    description:
      'Lý do từ chối hồ sơ. Bắt buộc nhập và không được để trống khi status là REJECTED.',
    maxLength: 2000,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @ValidateIf((o: VerifyCompanyDto) => o.status === 'REJECTED')
  @IsString({
    message: 'Lý do từ chối (rejection_reason) phải là chuỗi ký tự.',
  })
  @IsNotEmpty({
    message:
      'Bắt buộc nhập lý do từ chối (rejection_reason) khi từ chối xét duyệt doanh nghiệp.',
  })
  @MaxLength(2000, {
    message: 'Lý do từ chối không được vượt quá 2000 ký tự.',
  })
  @ValidateIf(
    (o: VerifyCompanyDto) =>
      o.status !== 'REJECTED' &&
      o.rejection_reason !== undefined &&
      o.rejection_reason !== null,
  )
  @IsOptional()
  @IsString({
    message: 'Lý do từ chối (rejection_reason) phải là chuỗi ký tự.',
  })
  @MaxLength(2000, {
    message: 'Lý do từ chối không được vượt quá 2000 ký tự.',
  })
  rejection_reason?: string;
}
