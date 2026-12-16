import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  VN_PHONE_MESSAGE,
  VN_PHONE_REGEX,
} from '../../../common/constants/validation.constants';

const trimToUndefined = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

const trimToNullIfEmpty = ({ value }: { value: unknown }) => {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
};

export class TransferCompanyOwnershipDto {
  @ApiProperty({
    example: 'hr.new@techagu.vn',
    description:
      'Email đăng nhập mới cho đại diện doanh nghiệp tiếp nhận quyền quản lý',
    maxLength: 255,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'Email đại diện mới không đúng định dạng.' })
  @IsNotEmpty({ message: 'Email đại diện mới không được để trống.' })
  @MaxLength(255, {
    message: 'Email đại diện mới không được vượt quá 255 ký tự.',
  })
  newOwnerEmail!: string;

  @ApiProperty({
    example: 'Transfer@2026',
    description:
      'Mật khẩu khởi tạo tạm thời cho tài khoản mới (bắt buộc đổi mật khẩu khi đăng nhập lần đầu)',
  })
  @IsString({ message: 'Mật khẩu tạm thời phải là chuỗi ký tự.' })
  @IsNotEmpty({ message: 'Mật khẩu tạm thời không được để trống.' })
  @MinLength(6, { message: 'Mật khẩu tạm thời phải có tối thiểu 6 ký tự.' })
  @MaxLength(100, { message: 'Mật khẩu tạm thời không được vượt quá 100 ký tự.' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).+$/, {
    message:
      'Mật khẩu tạm thời phải bao gồm chữ hoa, chữ thường, chữ số và ký tự đặc biệt.',
  })
  temporaryPassword!: string;

  @ApiProperty({
    example: 'Trần Minh Khôi',
    description: 'Họ và tên người đại diện tiếp nhận quyền quản lý doanh nghiệp',
    maxLength: 150,
  })
  @Transform(trimToUndefined)
  @IsString({ message: 'Họ và tên người đại diện mới phải là chuỗi ký tự.' })
  @IsNotEmpty({ message: 'Họ và tên người đại diện mới không được để trống.' })
  @MinLength(2, {
    message: 'Họ và tên người đại diện mới phải có ít nhất 2 ký tự.',
  })
  @MaxLength(150, {
    message: 'Họ và tên người đại diện mới không được vượt quá 150 ký tự.',
  })
  fullName!: string;

  @ApiPropertyOptional({
    example: '0918777888',
    description: 'Số điện thoại liên hệ của người đại diện mới',
    nullable: true,
    maxLength: 30,
  })
  @Transform(trimToNullIfEmpty)
  @IsOptional()
  @IsString({ message: 'Số điện thoại phải là chuỗi ký tự.' })
  @Matches(VN_PHONE_REGEX, { message: VN_PHONE_MESSAGE })
  @MaxLength(30, { message: 'Số điện thoại không được vượt quá 30 ký tự.' })
  phone?: string | null;

  @ApiPropertyOptional({
    example: 'Giám đốc Nhân sự',
    description: 'Chức vụ của người đại diện mới tại doanh nghiệp',
    nullable: true,
    maxLength: 100,
  })
  @Transform(trimToNullIfEmpty)
  @IsOptional()
  @IsString({ message: 'Chức vụ phải là chuỗi ký tự.' })
  @MaxLength(100, { message: 'Chức vụ không được vượt quá 100 ký tự.' })
  position?: string | null;

  @ApiProperty({
    example:
      'Nhân sự HR cũ đã nghỉ việc không bàn giao tài khoản; doanh nghiệp gửi công văn xác nhận chuyển giao quyền quản trị ngày 16/12/2026.',
    description: 'Lý do thực hiện chuyển giao quyền sở hữu tài khoản doanh nghiệp',
    maxLength: 500,
  })
  @Transform(trimToUndefined)
  @IsString({ message: 'Lý do chuyển giao phải là chuỗi ký tự.' })
  @IsNotEmpty({ message: 'Bắt buộc nhập lý do chuyển giao quyền sở hữu.' })
  @MinLength(5, { message: 'Lý do chuyển giao phải có ít nhất 5 ký tự.' })
  @MaxLength(500, {
    message: 'Lý do chuyển giao không được vượt quá 500 ký tự.',
  })
  reason!: string;

  @ApiPropertyOptional({
    example: true,
    default: true,
    description:
      'Khóa các tài khoản đăng nhập cũ đang gắn với doanh nghiệp này (mặc định: true)',
  })
  @IsOptional()
  @IsBoolean({ message: 'Trường lockPreviousUsers phải là boolean.' })
  lockPreviousUsers?: boolean = true;
}