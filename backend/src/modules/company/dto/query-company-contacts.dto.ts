import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
    IsIn,
    IsInt,
    IsOptional,
    IsString,
    Max,
    MaxLength,
    Min,
} from 'class-validator';

export const CONTACT_STATUS_FILTERS = ['ACTIVE', 'INACTIVE', 'ALL'] as const;
export type ContactStatusFilter = (typeof CONTACT_STATUS_FILTERS)[number];

export class QueryCompanyContactsDto {
    @ApiPropertyOptional({
        description: 'Số trang hiện tại (bắt đầu từ 1)',
        default: 1,
        minimum: 1,
    })
    @Type(() => Number)
    @IsOptional()
    @IsInt({ message: 'Tham số page phải là số nguyên.' })
    @Min(1, { message: 'Tham số page phải lớn hơn hoặc bằng 1.' })
    page?: number = 1;

    @ApiPropertyOptional({
        description: 'Số bản ghi trên mỗi trang (tối đa 100)',
        default: 20,
        minimum: 1,
        maximum: 100,
    })
    @Type(() => Number)
    @IsOptional()
    @IsInt({ message: 'Tham số limit phải là số nguyên.' })
    @Min(1, { message: 'Tham số limit phải lớn hơn hoặc bằng 1.' })
    @Max(100, { message: 'Tham số limit không được vượt quá 100.' })
    limit?: number = 20;

    @ApiPropertyOptional({
        description: 'Từ khóa tìm kiếm theo họ tên, email, số điện thoại hoặc chức vụ',
        maxLength: 100,
    })
    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
    @IsOptional()
    @IsString({ message: 'Từ khóa tìm kiếm phải là chuỗi ký tự.' })
    @MaxLength(100, {
        message: 'Từ khóa tìm kiếm không được vượt quá 100 ký tự.',
    })
    search?: string;

    @ApiPropertyOptional({
        description: 'Lọc theo trạng thái hoạt động của người liên hệ (mặc định: ACTIVE)',
        enum: CONTACT_STATUS_FILTERS,
        default: 'ACTIVE',
    })
    @Transform(({ value }) =>
        typeof value === 'string' ? value.trim().toUpperCase() : value,
    )
    @IsOptional()
    @IsIn(CONTACT_STATUS_FILTERS, {
        message: 'Trạng thái lọc chỉ chấp nhận một trong các giá trị: ACTIVE, INACTIVE, ALL.',
    })
    status?: ContactStatusFilter = 'ACTIVE';
}