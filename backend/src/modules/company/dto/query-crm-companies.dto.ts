import { ApiPropertyOptional } from '@nestjs/swagger';
import {
    CompanyRelationshipStatus,
    CompanyVerificationStatus,
} from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
    IsEnum,
    IsIn,
    IsInt,
    IsOptional,
    IsString,
    Max,
    MaxLength,
    Min,
} from 'class-validator';

export const CRM_COMPANY_SORT_FIELDS = [
    'createdAt',
    'updatedAt',
    'name',
] as const;

export type CrmCompanySortField = (typeof CRM_COMPANY_SORT_FIELDS)[number];

export class QueryCrmCompaniesDto {
    @ApiPropertyOptional({
        description: 'Số trang hiện tại (bắt đầu từ 1)',
        default: 1,
        minimum: 1,
        example: 1,
    })
    @Type(() => Number)
    @IsOptional()
    @IsInt({ message: 'Số trang (page) phải là số nguyên.' })
    @Min(1, { message: 'Số trang (page) tối thiểu là 1.' })
    page?: number = 1;

    @ApiPropertyOptional({
        description: 'Số lượng bản ghi trên mỗi trang (tối đa 100)',
        default: 10,
        minimum: 1,
        maximum: 100,
        example: 10,
    })
    @Type(() => Number)
    @IsOptional()
    @IsInt({ message: 'Số bản ghi mỗi trang (limit) phải là số nguyên.' })
    @Min(1, { message: 'Số bản ghi mỗi trang (limit) tối thiểu là 1.' })
    @Max(100, { message: 'Số bản ghi mỗi trang (limit) tối đa là 100.' })
    limit?: number = 10;

    @ApiPropertyOptional({
        description:
            'Từ khóa tìm kiếm theo tên doanh nghiệp (name), mã số thuế (taxCode) hoặc email liên hệ',
        example: 'Phần mềm',
        maxLength: 100,
    })
    @Transform(({ value }: { value: unknown }) => {
        if (typeof value !== 'string') return value;
        const trimmed = value.trim();
        return trimmed === '' ? undefined : trimmed;
    })
    @IsOptional()
    @IsString({ message: 'Từ khóa tìm kiếm (search) phải là chuỗi ký tự.' })
    @MaxLength(100, {
        message: 'Từ khóa tìm kiếm (search) không được vượt quá 100 ký tự.',
    })
    search?: string;

    @ApiPropertyOptional({
        description: 'Lọc theo trạng thái thẩm định pháp nhân',
        enum: CompanyVerificationStatus,
        example: CompanyVerificationStatus.APPROVED,
    })
    @Transform(({ value }: { value: unknown }) => {
        if (typeof value !== 'string') return value;
        const trimmed = value.trim().toUpperCase();
        return trimmed === '' ? undefined : trimmed;
    })
    @IsOptional()
    @IsEnum(CompanyVerificationStatus, {
        message: `Trạng thái thẩm định (verificationStatus) không hợp lệ. Giá trị chấp nhận: ${Object.values(CompanyVerificationStatus).join(', ')}.`,
    })
    verificationStatus?: CompanyVerificationStatus;

    @ApiPropertyOptional({
        description: 'Lọc theo trạng thái quan hệ hợp tác CRM',
        enum: CompanyRelationshipStatus,
        example: CompanyRelationshipStatus.PARTNER,
    })
    @Transform(({ value }: { value: unknown }) => {
        if (typeof value !== 'string') return value;
        const trimmed = value.trim().toUpperCase();
        return trimmed === '' ? undefined : trimmed;
    })
    @IsOptional()
    @IsEnum(CompanyRelationshipStatus, {
        message: `Trạng thái quan hệ hợp tác (relationshipStatus) không hợp lệ. Giá trị chấp nhận: ${Object.values(CompanyRelationshipStatus).join(', ')}.`,
    })
    relationshipStatus?: CompanyRelationshipStatus;

    @ApiPropertyOptional({
        description: 'Lọc theo ngành nghề / lĩnh vực hoạt động (industry)',
        example: 'Công nghệ thông tin',
        maxLength: 100,
    })
    @Transform(({ value }: { value: unknown }) => {
        if (typeof value !== 'string') return value;
        const trimmed = value.trim();
        return trimmed === '' ? undefined : trimmed;
    })
    @IsOptional()
    @IsString({ message: 'Ngành nghề (industry) phải là chuỗi ký tự.' })
    @MaxLength(100, {
        message: 'Ngành nghề (industry) không được vượt quá 100 ký tự.',
    })
    industry?: string;

    @ApiPropertyOptional({
        description: 'Trường sắp xếp thuộc allowlist (createdAt, updatedAt, name)',
        enum: CRM_COMPANY_SORT_FIELDS,
        default: 'createdAt',
        example: 'createdAt',
    })
    @Transform(({ value }: { value: unknown }) => {
        if (typeof value !== 'string') return value;
        const trimmed = value.trim();
        return trimmed === '' ? undefined : trimmed;
    })
    @IsOptional()
    @IsIn(CRM_COMPANY_SORT_FIELDS, {
        message: `Trường sắp xếp (sortBy) không hợp lệ. Giá trị chấp nhận: ${CRM_COMPANY_SORT_FIELDS.join(', ')}.`,
    })
    sortBy?: CrmCompanySortField = 'createdAt';

    @ApiPropertyOptional({
        description: 'Thứ tự sắp xếp (asc hoặc desc)',
        enum: ['asc', 'desc'],
        default: 'desc',
        example: 'desc',
    })
    @Transform(({ value }: { value: unknown }) => {
        if (typeof value !== 'string') return value;
        const trimmed = value.trim().toLowerCase();
        return trimmed === '' ? undefined : trimmed;
    })
    @IsOptional()
    @IsIn(['asc', 'desc'], {
        message: 'Thứ tự sắp xếp (sortOrder) chỉ chấp nhận asc hoặc desc.',
    })
    sortOrder?: 'asc' | 'desc' = 'desc';
}