import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { normalizeRequiredString } from './create-job.dto';

interface RawTransformParams {
  obj: unknown;
  key: string;
  value: unknown;
}

export class RejectJobDto {
  @ApiProperty({
    type: String,
    description: 'Lý do từ chối tin tuyển dụng',
    maxLength: 2000,
    example: 'Thiếu yêu cầu kỹ năng và hạn nộp đã qua.',
  })
  @Transform(({ obj, key, value }: RawTransformParams) =>
    normalizeRequiredString(obj, key, value),
  )
  @IsString({ message: 'Lý do từ chối phải là chuỗi ký tự.' })
  @IsNotEmpty({ message: 'Lý do từ chối không được để trống.' })
  @MaxLength(2000, { message: 'Lý do từ chối không được vượt quá 2000 ký tự.' })
  rejectionReason!: string;
}
