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
import { VN_PHONE_MESSAGE, VN_PHONE_REGEX } from '../../../common/constants/validation.constants';


// Xử lý chuỗi trắng thành undefined
const trimToUndefined = ({ value }: { value: unknown }) => {
    if (typeof value != 'string')
        return value;
    const trimmed = value.trim();
    return trimmed === '' ? undefined : trimmed;
}

//  Xử lý chuỗi trắng thành null
const trimToNullIfEmpty = ({ value }: { value: unknown }) => {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
};

export class CreateCompanyContactDto {
    @ApiProperty({
        description: 'Họ và tên người liên hệ của doanh nghiệp',
        example: 'Nguyễn Thị Minh Thư',
        maxLength: 150,
    })
    @Transform(trimToUndefined)
    @IsString({ message: 'Họ và tên người liên hệ phải là chuỗi ký tự.' })
    @IsNotEmpty({ message: 'Họ và tên người liên hệ không được để trống.' })
    @MinLength(2, {
        message: 'Họ và tên người liên hệ phải có ít nhất 2 ký tự.',
    })
    @MaxLength(150, {
        message: 'Họ và tên người liên hệ không được vượt quá 150 ký tự.',
    })
    fullName!: string;

    @ApiProperty({
        description: 'Email làm việc của người liên hệ',
        example: 'thu.nguyen@company.vn',
        maxLength: 255,
    })
    @Transform(({ value }: { value: unknown }) =>
        typeof value === 'string' ? value.trim().toLowerCase() : value,
    )
    @IsEmail({}, { message: 'Địa chỉ email người liên hệ không đúng định dạng.' })
    @IsNotEmpty({ message: 'Email người liên hệ không được để trống.' })
    @MaxLength(255, {
        message: 'Email người liên hệ không được vượt quá 255 ký tự.',
    })
    email!: string;

    @ApiPropertyOptional({
        description:
            'Số điện thoại liên hệ trực tiếp (10 số di động hoặc 11 số cố định)',
        example: '0912345678',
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
        description: 'Chức vụ / vai trò tuyển dụng tại doanh nghiệp',
        example: 'Trưởng phòng Nhân sự (HR Manager)',
        nullable: true,
        maxLength: 100,
    })
    @Transform(trimToNullIfEmpty)
    @IsOptional()
    @IsString({ message: 'Chức vụ phải là chuỗi ký tự.' })
    @MaxLength(100, { message: 'Chức vụ không được vượt quá 100 ký tự.' })
    position?: string | null;

    @ApiPropertyOptional({
        description:
            'Đặt làm người liên hệ chính (Primary Contact). Nếu true, người liên hệ chính cũ tự động chuyển thành false.',
        example: false,
        default: false,
    })
    @Transform(({ value }: { value: unknown }) => {
        if (value === undefined || value === null) return undefined;
        if (typeof value === 'boolean') return value;
        if (value === 'true' || value === 1 || value === '1') return true;
        if (value === 'false' || value === 0 || value === '0') return false;
        return value;
    })
    @IsOptional()
    @IsBoolean({ message: 'Trường isPrimary phải là giá trị boolean (true/false).' })
    isPrimary?: boolean;
}