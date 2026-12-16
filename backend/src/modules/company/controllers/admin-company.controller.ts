import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../../../common/decorators/roles.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { CompanyService } from '../services/company.service';
import { TransferCompanyOwnershipDto } from '../dto/transfer-company-ownership.dto';

@ApiTags('Admin - Company Ownership Management')
@ApiBearerAuth('JWT-auth')
@Controller('admin/companies')
@Roles('ADMIN')
export class AdminCompanyController {
  constructor(private readonly companyService: CompanyService) {}

  // ===========================================================================
  // 1. CHUYỂN GIAO QUYỀN SỞ HỮU DOANH NGHIỆP (ADMIN)
  // ===========================================================================

  // Endpoint cho phép ADMIN chuyển giao quyền sở hữu tài khoản doanh nghiệp cho đại diện mới.
  @Post(':id/transfer-ownership')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('COMPANY_OWNERSHIP_TRANSFER')
  @ApiOperation({
    summary: 'Chuyển giao quyền sở hữu tài khoản doanh nghiệp cho đại diện mới',
    description:
      'Khóa tài khoản HR cũ (users.status = LOCKED), vô hiệu hóa mềm liên hệ cũ, tạo tài khoản EMPLOYER mới (ép đổi mật khẩu lần đầu) và gắn vào doanh nghiệp hiện tại mà không làm mất lịch sử xét duyệt hay tin tuyển dụng.',
  })
  @ApiParam({
    name: 'id',
    description:
      'Mã định danh UUID của doanh nghiệp cần chuyển giao quyền sở hữu',
    example: '4419a77a-8ddd-4471-9f24-2dc9dcabbeee',
  })
  @ApiResponse({
    status: 200,
    description: 'Chuyển giao quyền sở hữu doanh nghiệp thành công.',
  })
  @ApiResponse({
    status: 400,
    description: 'Dữ liệu đầu vào không hợp lệ.',
  })
  @ApiResponse({
    status: 403,
    description:
      'Truy cập bị từ chối (chỉ ADMIN có quyền COMPANY_OWNERSHIP_TRANSFER được phép gọi).',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy doanh nghiệp với mã định danh đã cung cấp.',
  })
  @ApiResponse({
    status: 409,
    description: 'Email đăng nhập mới đã tồn tại trong hệ thống.',
  })
  async transferCompanyOwnership(
    @Param('id', new ParseUUIDPipe({ version: '4' })) companyId: string,
    @Body() dto: TransferCompanyOwnershipDto,
    @CurrentUser('id') adminUserId: string,
    @Ip() ipAddress?: string,
  ) {
    const data = await this.companyService.transferCompanyOwnership(
      {
        companyId,
        actorUserId: adminUserId,
        ipAddress,
      },
      dto,
    );

    return {
      statusCode: HttpStatus.OK,
      message: 'Chuyển giao quyền sở hữu tài khoản doanh nghiệp thành công.',
      data,
    };
  }
}
