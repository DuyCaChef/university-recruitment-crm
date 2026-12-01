import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
    IsEmail,
    IsOptional,
    IsString,
    IsUrl,
    IsUUID,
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
    if (value === null) return null;
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
};

export class UpdateCompanyProfileDto {
    @ApiPropertyOptional({
        example: 'Công ty TNHH Công nghệ Phần mềm An Giang',
        description: 'Tên pháp nhân đầy đủ của doanh nghiệp',
        maxLength: 200,
    })
    @Transform(trimToUndefined)
    @IsOptional()
    @IsString({ message: 'Tên doanh nghiệp phải là chuỗi ký tự.' })
    @MinLength(2, { message: 'Tên doanh nghiệp phải có ít nhất 2 ký tự.' })
    @MaxLength(200, { message: 'Tên doanh nghiệp không được vượt quá 200 ký tự.' })
    name?: string;

    @ApiPropertyOptional({
        example: '1602026001',
        description:
            'Mã số thuế doanh nghiệp (10 hoặc 13 chữ số, duy nhất nếu cung cấp)',
        maxLength: 50,
    })
    @Transform(trimToNullIfEmpty)
    @IsOptional()
    @IsString({ message: 'Mã số thuế phải là chuỗi ký tự.' })
    @Matches(/^(?:\d{10}(?:-\d{3})?|\d{13})$/, {
        message: 'Mã số thuế không hợp lệ (gồm 10 hoặc 13 chữ số).',
    })
    @MaxLength(50, { message: 'Mã số thuế không được vượt quá 50 ký tự.' })
    taxCode?: string | null;

    @ApiPropertyOptional({
        example: 'hr@doanhnghiep-agu.vn',
        description: 'Email liên hệ chính thức của doanh nghiệp',
        maxLength: 255,
    })
    @Transform(trimToUndefined)
    @IsOptional()
    @IsEmail({}, { message: 'Email doanh nghiệp không đúng định dạng.' })
    @MaxLength(255, {
        message: 'Email doanh nghiệp không được vượt quá 255 ký tự.',
    })
    email?: string;

    @ApiPropertyOptional({
        example: '02963850001',
        description:
            'Số điện thoại liên hệ của doanh nghiệp (10 số di động hoặc 11 số cố định)',
        maxLength: 30,
    })
    @Transform(trimToNullIfEmpty)
    @IsOptional()
    @IsString({ message: 'Số điện thoại phải là chuỗi ký tự.' })
    @Matches(VN_PHONE_REGEX, { message: VN_PHONE_MESSAGE })
    @MaxLength(30, { message: 'Số điện thoại không được vượt quá 30 ký tự.' })
    phone?: string | null;

    @ApiPropertyOptional({
        example: 'https://doanhnghiep-agu.vn',
        description: 'Website chính thức của doanh nghiệp (bao gồm http:// hoặc https://)',
        maxLength: 500,
    })
    @Transform(trimToNullIfEmpty)
    @IsOptional()
    @IsUrl(
        { require_protocol: true },
        { message: 'Website phải là URL hợp lệ (bao gồm http:// hoặc https://).' },
    )
    @MaxLength(500, { message: 'Website không được vượt quá 500 ký tự.' })
    website?: string | null;

    @ApiPropertyOptional({
        example: 'Số 18 Ung Văn Khiêm, Phường Đông Xuyên, TP. Long Xuyên, An Giang',
        description: 'Địa chỉ trụ sở doanh nghiệp',
    })
    @Transform(trimToNullIfEmpty)
    @IsOptional()
    @IsString({ message: 'Địa chỉ phải là chuỗi ký tự.' })
    address?: string | null;

    @ApiPropertyOptional({
        example: 'Công nghệ thông tin',
        description: 'Lĩnh vực hoạt động',
        maxLength: 100,
    })
    @Transform(trimToNullIfEmpty)
    @IsOptional()
    @IsString({ message: 'Lĩnh vực hoạt động phải là chuỗi ký tự.' })
    @MaxLength(100, {
        message: 'Lĩnh vực hoạt động không được vượt quá 100 ký tự.',
    })
    industry?: string | null;

    @ApiPropertyOptional({
        example: '51-200',
        description: 'Quy mô nhân sự',
        maxLength: 50,
    })
    @Transform(trimToNullIfEmpty)
    @IsOptional()
    @IsString({ message: 'Quy mô nhân sự phải là chuỗi ký tự.' })
    @MaxLength(50, { message: 'Quy mô nhân sự không được vượt quá 50 ký tự.' })
    companySize?: string | null;

    @ApiPropertyOptional({
        example:
            'Doanh nghiệp chuyên phát triển giải pháp phần mềm và chuyển đổi số.',
        description: 'Giới thiệu doanh nghiệp (tối đa 1000 ký tự)',
        maxLength: 1000,
    })
    @Transform(trimToNullIfEmpty)
    @IsOptional()
    @IsString({ message: 'Mô tả doanh nghiệp phải là chuỗi ký tự.' })
    @MaxLength(1000, {
        message: 'Mô tả doanh nghiệp không được vượt quá 1000 ký tự.',
    })
    description?: string | null;

    @ApiPropertyOptional({
        example: '550e8400-e29b-41d4-a716-446655440000',
        description: 'Mã định danh UUID tệp logo thuộc quyền sở hữu của người dùng',
    })
    @IsOptional()
    @IsUUID('4', { message: 'Mã tệp logo (logoFileId) phải là UUID v4 hợp lệ.' })
    logoFileId?: string | null;
}