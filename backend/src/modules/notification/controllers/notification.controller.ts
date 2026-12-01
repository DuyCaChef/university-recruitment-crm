import {
    Controller,
    Get,
    HttpCode,
    HttpStatus,
    Param,
    ParseUUIDPipe,
    Patch,
    Query,
} from '@nestjs/common';
import {
    ApiBearerAuth,
    ApiOperation,
    ApiParam,
    ApiResponse,
    ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { NotificationService } from '../services/notification.service';
import { QueryNotificationsDto } from '../dto/query-notifications.dto';

@ApiTags('Notifications (Thông báo hệ thống)')
@ApiBearerAuth('JWT-auth')
@Controller('notifications')
export class NotificationController {
    constructor(private readonly notificationService: NotificationService) { }

    @Get()
    @HttpCode(HttpStatus.OK)
    @ApiOperation({
        summary: 'Lấy danh sách thông báo của người dùng hiện tại (phân trang)',
    })
    @ApiResponse({
        status: 200,
        description: 'Lấy danh sách thông báo thành công.',
    })
    async getMyNotifications(
        @CurrentUser('id') userId: string,
        @Query() query: QueryNotificationsDto,
    ) {
        const data = await this.notificationService.getMyNotifications(
            userId,
            query,
        );

        return {
            statusCode: HttpStatus.OK,
            message: 'Lấy danh sách thông báo thành công.',
            data,
        };
    }

    @Get('unread-count')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({
        summary: 'Lấy số lượng thông báo chưa đọc',
    })
    async getUnreadCount(@CurrentUser('id') userId: string) {
        const data = await this.notificationService.getUnreadCount(userId);

        return {
            statusCode: HttpStatus.OK,
            message: 'Lấy số lượng thông báo chưa đọc thành công.',
            data,
        };
    }

    @Patch('read-all')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({
        summary: 'Đánh dấu tất cả thông báo là đã đọc',
    })
    async markAllAsRead(@CurrentUser('id') userId: string) {
        const data = await this.notificationService.markAllAsRead(userId);

        return {
            statusCode: HttpStatus.OK,
            message: 'Đã đánh dấu tất cả thông báo là đã đọc.',
            data,
        };
    }

    @Patch(':id/read')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({
        summary: 'Đánh dấu một thông báo là đã đọc',
    })
    @ApiParam({
        name: 'id',
        description: 'Mã định danh UUID của thông báo',
    })
    @ApiResponse({
        status: 200,
        description: 'Đánh dấu đã đọc thành công.',
    })
    @ApiResponse({
        status: 404,
        description: 'Không tìm thấy thông báo thuộc quyền sở hữu của người dùng.',
    })
    async markAsRead(
        @CurrentUser('id') userId: string,
        @Param('id', new ParseUUIDPipe({ version: '4' })) notificationId: string,
    ) {
        const data = await this.notificationService.markAsRead(
            userId,
            notificationId,
        );

        return {
            statusCode: HttpStatus.OK,
            message: 'Đánh dấu thông báo đã đọc thành công.',
            data,
        };
    }
}