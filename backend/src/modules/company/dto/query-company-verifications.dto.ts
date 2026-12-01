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

export const VERIFICATION_QUEUE_STATUS_FILTER = [
    'PENDING',
    'APPROVED',
    'REJECTED',
    'ALL',
] as const;
export type VerificationQueueStatusFilter =
    (typeof VERIFICATION_QUEUE_STATUS_FILTER)[number];

export const VERIFICATION_QUEUE_SORT_FIELDS = [
    'createdAt',
    'reviewedAt',
] as const;
export type VerificationQueueSortField =
    (typeof VERIFICATION_QUEUE_SORT_FIELDS)[number];

export const SORT_DIRECTIONS = ['asc', 'desc'] as const;
export type SortDirection = (typeof SORT_DIRECTIONS)[number];

export class QueryCompanyVerificationsDto {
    @ApiPropertyOptional({
        example: 1,
        default: 1,
        description: 'Số trang hiện tại (bắt đầu từ 1)',
    })
    @IsOptional()
    @Type(() => Number)
    @IsInt({ message: 'Số trang (page) phải là số nguyên.' })
    @Min(1, { message: 'Số trang (page) phải lớn hơn hoặc bằng 1.' })
    page?: number = 1;

    @ApiPropertyOptional({
        example: 10,
        default: 10,
        description: 'Số bản ghi mỗi trang (tối đa 100)',
    })
    @IsOptional()
    @Type(() => Number)
    @IsInt({ message: 'Số lượng mỗi trang (limit) phải là số nguyên.' })
    @Min(1, { message: 'Số lượng mỗi trang (limit) phải lớn hơn hoặc bằng 1.' })
    @Max(100, { message: 'Số lượng mỗi trang (limit) không được vượt quá 100.' })
    limit?: number = 10;

    @ApiPropertyOptional({
        enum: VERIFICATION_QUEUE_STATUS_FILTER,
        default: 'PENDING',
        description:
            'Lọc theo trạng thái yêu cầu xét duyệt: PENDING (mặc định), APPROVED, REJECTED hoặc ALL',
    })
    @IsOptional()
    @IsIn(VERIFICATION_QUEUE_STATUS_FILTER, {
        message:
            'Trạng thái lọc chỉ chấp nhận PENDING, APPROVED, REJECTED hoặc ALL.',
    })
    status?: VerificationQueueStatusFilter = 'PENDING';

    @ApiPropertyOptional({
        example: 'An Giang',
        description: 'Từ khóa tìm kiếm theo tên doanh nghiệp, mã số thuế hoặc email',
    })
    @Transform(({ value }: { value: unknown }) =>
        typeof value === 'string' ? value.trim() : value,
    )
    @IsOptional()
    @IsString({ message: 'Từ khóa tìm kiếm phải là chuỗi ký tự.' })
    @MaxLength(100, { message: 'Từ khóa tìm kiếm không được vượt quá 100 ký tự.' })
    search?: string;

    @ApiPropertyOptional({
        enum: VERIFICATION_QUEUE_SORT_FIELDS,
        default: 'createdAt',
        description: 'Trường sắp xếp hợp lệ: createdAt hoặc reviewedAt',
    })
    @IsOptional()
    @IsIn(VERIFICATION_QUEUE_SORT_FIELDS, {
        message: 'Trường sắp xếp (sortBy) chỉ chấp nhận createdAt hoặc reviewedAt.',
    })
    sortBy?: VerificationQueueSortField = 'createdAt';

    @ApiPropertyOptional({
        enum: SORT_DIRECTIONS,
        default: 'asc',
        description:
            'Thứ tự sắp xếp: asc (mặc định — ưu tiên hồ sơ gửi trước) hoặc desc',
    })
    @IsOptional()
    @IsIn(SORT_DIRECTIONS, {
        message: 'Thứ tự sắp xếp (sortOrder) chỉ chấp nhận asc hoặc desc.',
    })
    sortOrder?: SortDirection = 'asc';
}