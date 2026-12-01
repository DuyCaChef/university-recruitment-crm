import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, Max, Min } from 'class-validator';

export class QueryNotificationsDto {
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
        description: 'Số thông báo mỗi trang (tối đa 50)',
    })
    @IsOptional()
    @Type(() => Number)
    @IsInt({ message: 'Số lượng mỗi trang (limit) phải là số nguyên.' })
    @Min(1, { message: 'Số lượng mỗi trang (limit) phải lớn hơn hoặc bằng 1.' })
    @Max(50, { message: 'Số lượng mỗi trang (limit) không được vượt quá 50.' })
    limit?: number = 10;

    @ApiPropertyOptional({
        example: false,
        description: 'Lọc theo trạng thái đã đọc (true = đã đọc, false = chưa đọc)',
    })
    @Transform(({ value }: { value: unknown }) => {
        if (value === 'true' || value === true) return true;
        if (value === 'false' || value === false) return false;
        return value;
    })
    @IsOptional()
    @IsBoolean({ message: 'Trường isRead phải là giá trị boolean (true/false).' })
    isRead?: boolean;
}