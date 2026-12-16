import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  VN_PHONE_MESSAGE,
  VN_PHONE_REGEX,
} from '../../../common/constants/validation.constants';

const trimOrUndefined = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

export class RegisterCompanyDto {
  // =========================================================================
  // 1. THÔNG TIN TÀI KHOẢN ĐĂNG NHẬP (MODULE 01 - USER EMPLOYER)
  // =========================================================================
  @ApiProperty({
    example: 'hr@techcorp.vn',
    description: 'Email đăng nhập của tài khoản đại diện doanh nghiệp',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'Email đăng nhập không đúng định dạng.' })
  @IsNotEmpty({ message: 'Email đăng nhập không được để trống.' })
  @MaxLength(255, { message: 'Email đăng nhập không được vượt quá 255 ký tự.' })
  email: string;

  @ApiProperty({
    example: 'Employer@2026',
    description:
      'Mật khẩu tài khoản (tối thiểu 6 ký tự, gồm chữ hoa, chữ thường, chữ số và ký tự đặc biệt)',
  })
  @IsString({ message: 'Mật khẩu phải là chuỗi ký tự.' })
  @IsNotEmpty({ message: 'Mật khẩu không được để trống.' })
  @MinLength(6, { message: 'Mật khẩu phải có độ dài tối thiểu 6 ký tự.' })
  @MaxLength(100, { message: 'Mật khẩu không được vượt quá 100 ký tự.' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).+$/, {
    message:
      'Mật khẩu phải bao gồm chữ hoa, chữ thường, chữ số và ký tự đặc biệt.',
  })
  password: string;

  @ApiProperty({
    example: 'Employer@2026',
    description: 'Xác nhận lại mật khẩu',
  })
  @IsString({ message: 'Mật khẩu xác nhận phải là chuỗi ký tự.' })
  @IsNotEmpty({ message: 'Vui lòng xác nhận mật khẩu.' })
  confirmPassword: string;

  // =========================================================================
  // 2. THÔNG TIN PHÁP NHÂN DOANH NGHIỆP (MODULE 04 - COMPANY)
  // =========================================================================
  @ApiProperty({
    example: 'Công ty Cổ phần Công nghệ ABC An Giang',
    description: 'Tên đầy đủ của doanh nghiệp',
  })
  @Transform(trimOrUndefined)
  @IsString({ message: 'Tên doanh nghiệp phải là chuỗi ký tự.' })
  @IsNotEmpty({ message: 'Tên doanh nghiệp không được để trống.' })
  @MaxLength(200, {
    message: 'Tên doanh nghiệp không được vượt quá 200 ký tự.',
  })
  name: string;

  @ApiProperty({
    example: 'contact@abc-tech.com',
    description: 'Email liên hệ chính thức của doanh nghiệp',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'Email doanh nghiệp không đúng định dạng.' })
  @IsNotEmpty({ message: 'Email doanh nghiệp không được để trống.' })
  @MaxLength(255, {
    message: 'Email doanh nghiệp không được vượt quá 255 ký tự.',
  })
  companyEmail: string;

  @ApiProperty({
    example: '1601234567',
    description: 'Mã số thuế doanh nghiệp (bắt buộc, 10 hoặc 13 chữ số, duy nhất)',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.replace(/\s+/g, '').trim() : value,
  )
  @IsString({ message: 'Mã số thuế phải là chuỗi ký tự.' })
  @IsNotEmpty({ message: 'Mã số thuế doanh nghiệp không được để trống.' })
  @Matches(/^(?:\d{10}(?:-\d{3})?|\d{13})$/, {
    message: 'Mã số thuế không hợp lệ (gồm 10 hoặc 13 chữ số).',
  })
  @MaxLength(50, { message: 'Mã số thuế không được vượt quá 50 ký tự.' })
  taxCode: string;

  @ApiPropertyOptional({
    example: '02963841123',
    description: 'Số điện thoại tổng đài / văn phòng doanh nghiệp',
  })
  @Transform(trimOrUndefined)
  @IsOptional()
  @IsString({ message: 'Số điện thoại doanh nghiệp phải là chuỗi ký tự.' })
  @Matches(VN_PHONE_REGEX, { message: VN_PHONE_MESSAGE })
  companyPhone?: string;

  @ApiPropertyOptional({
    example: 'https://congty.com',
    description: 'Địa chỉ website chính thức của doanh nghiệp',
  })
  @Transform(trimOrUndefined)
  @IsOptional()
  @IsUrl(
    { require_protocol: true },
    { message: 'Website phải là URL hợp lệ (bao gồm http:// hoặc https://).' },
  )
  @MaxLength(500, { message: 'Website không được vượt quá 500 ký tự.' })
  website?: string;

  @ApiPropertyOptional({
    example: 'Số 18 Ung Văn Khiêm, Phường Đông Xuyên, TP. Long Xuyên, An Giang',
    description: 'Địa chỉ trụ sở doanh nghiệp',
  })
  @Transform(trimOrUndefined)
  @IsOptional()
  @IsString({ message: 'Địa chỉ phải là chuỗi ký tự.' })
  @MaxLength(500, { message: 'Địa chỉ không được vượt quá 500 ký tự.' })
  address?: string;

  @ApiPropertyOptional({
    example:
      'Doanh nghiệp chuyên phát triển phần mềm chuyển đổi số khu vực ĐBSCL.',
    description: 'Giới thiệu ngắn gọn về doanh nghiệp',
  })
  @Transform(trimOrUndefined)
  @IsOptional()
  @IsString({ message: 'Mô tả doanh nghiệp phải là chuỗi ký tự.' })
  @MaxLength(1000, {
    message: 'Mô tả doanh nghiệp không được vượt quá 1000 ký tự.',
  })
  description?: string;

  // =========================================================================
  // 3. THÔNG TIN NGƯỜI ĐẠI DIỆN LIÊN HỆ BAN ĐẦU (INITIAL CONTACT)
  // =========================================================================
  @ApiProperty({
    example: 'Nguyễn Văn An',
    description: 'Họ và tên người đại diện doanh nghiệp đăng ký tài khoản',
  })
  @Transform(trimOrUndefined)
  @IsString({ message: 'Họ và tên người đại diện phải là chuỗi ký tự.' })
  @IsNotEmpty({ message: 'Họ và tên người đại diện không được để trống.' })
  @MaxLength(150, {
    message: 'Họ và tên người đại diện không được vượt quá 150 ký tự.',
  })
  fullName: string;

  @ApiPropertyOptional({
    example: '0912345678',
    description: 'Số điện thoại liên hệ trực tiếp của người đại diện',
  })
  @Transform(trimOrUndefined)
  @IsOptional()
  @IsString({ message: 'Số điện thoại người đại diện phải là chuỗi ký tự.' })
  @Matches(VN_PHONE_REGEX, { message: VN_PHONE_MESSAGE })
  representativePhone?: string;

  @ApiPropertyOptional({
    example: 'Trưởng phòng Nhân sự (HR Manager)',
    description: 'Chức vụ của người đại diện tại doanh nghiệp',
  })
  @Transform(trimOrUndefined)
  @IsOptional()
  @IsString({ message: 'Chức vụ phải là chuỗi ký tự.' })
  @MaxLength(100, { message: 'Chức vụ không được vượt quá 100 ký tự.' })
  position?: string;
}