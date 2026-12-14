import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CompanyRelationshipStatus } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
    IsEnum,
    IsNotEmpty,
    IsOptional,
    IsString,
    MaxLength,
} from 'class-validator';

const ALLOWED_RELATIONSHIP_STATUSES = Object.values(
    CompanyRelationshipStatus,
).join(', ');

export class UpdateCompanyRelationshipDto {
    @ApiProperty({
        description: 'Trạng thái quan hệ hợp tác CRM mới của doanh nghiệp',
        enum: CompanyRelationshipStatus,
        example: CompanyRelationshipStatus.ACTIVE_PARTNER,
    })
    @Transform(({ value }: { value: unknown }) =>
        typeof value == 'string' ? value.trim().toUpperCase() : value,
    )
    @IsNotEmpty({
        message: 'Trạng thái quan hệ hợp tác (relationshipStatus) không được để trống.',
    })
    @IsEnum(CompanyRelationshipStatus, {
        message: `Trạng thái quan hệ hợp tác không hợp lệ. Giá trị chấp nhận: ${ALLOWED_RELATIONSHIP_STATUSES}.`,
    })
    relationshipStatus: CompanyRelationshipStatus;

    @ApiPropertyOptional({
        description: 'Ghi chú hoặc lý do điều chỉnh phân loại quan hệ đối tác (lưu vào nhật ký kiểm toán)',
        example: 'Doanh nghiệp ký kết MOU hợp tác tiếp nhận sinh viên thực tập năm học 2026.',
        maxLength: 500,
    })
    @Transform(({ value }: { value: unknown }) => {
        if (typeof value !== 'string')
            return value;
        const trimmed = value.trim();
        return trimmed === '' ? undefined : trimmed;
    })
    @IsOptional()
    @IsString({ message: 'Lý do cập nhật phải là chuỗi ký tự.' })
    @MaxLength(500, {
        message: 'Lý do cập nhật không được vượt quá 500 ký tự.',
    })
    reason?: string;
}