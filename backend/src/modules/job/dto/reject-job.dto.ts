import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class RejectJobDto {
  @ApiProperty({
    example:
      'Mô tả công việc còn thiếu yêu cầu kỹ năng chuyên môn và hạn nộp hồ sơ đã qua. Vui lòng bổ sung rồi gửi duyệt lại.',
    description:
      'Lý do từ chối tin tuyển dụng. Bắt buộc nhập và không được chỉ chứa khoảng trắng.',
    maxLength: 2000,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({
    message: 'Lý do từ chối (rejectionReason) phải là chuỗi ký tự.',
  })
  @IsNotEmpty({
    message:
      'Bắt buộc nhập lý do từ chối (rejectionReason) và không được để trống.',
  })
  @MaxLength(2000, {
    message: 'Lý do từ chối (rejectionReason) không được vượt quá 2000 ký tự.',
  })
  rejectionReason: string;
}
