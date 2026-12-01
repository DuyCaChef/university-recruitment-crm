import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  ParseUUIDPipe,
  Patch,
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
import { VerifyCompanyDto } from '../dto/verify-company.dto';

@ApiTags('Career Center - Company Verification')
@ApiBearerAuth('JWT-auth')
@Controller('career-center/companies')
@Roles('CAREER_CENTER')
export class CareerCenterCompanyController {
  constructor(private readonly companyService: CompanyService) {}

  //========================================================================
  // Xét duyệt hồ sơ đăng ký doanh nghiệp (Approve / Reject)
  //========================================================================
  @Patch(':id/verify')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('COMPANY_VERIFY_REVIEW')
  @ApiOperation({
    summary: 'Xét duyệt hồ sơ đăng ký doanh nghiệp (Approve / Reject)',
    description:
      'Chỉ cán bộ Trung tâm Hướng nghiệp (CAREER_CENTER) có quyền COMPANY_VERIFY_REVIEW được phép gọi. Bắt buộc nhập rejection_reason khi từ chối (REJECTED).',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh UUID của doanh nghiệp cần xét duyệt',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiResponse({
    status: 200,
    description: 'Cập nhật trạng thái xét duyệt doanh nghiệp thành công.',
  })
  @ApiResponse({
    status: 400,
    description:
      'Dữ liệu đầu vào không hợp lệ (sai định dạng UUID, sai giá trị status, hoặc từ chối REJECTED nhưng thiếu rejection_reason).',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa đăng nhập hoặc JWT Access Token không hợp lệ/hết hạn.',
  })
  @ApiResponse({
    status: 403,
    description:
      'Không có quyền truy cập (không phải vai trò CAREER_CENTER hoặc thiếu quyền COMPANY_VERIFY_REVIEW).',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy doanh nghiệp với ID đã cung cấp.',
  })
  @ApiResponse({
    status: 409,
    description:
      'Doanh nghiệp không ở trạng thái PENDING hoặc vừa được cán bộ khác xử lý.',
  })
  async verifyCompany(
    @Param('id', new ParseUUIDPipe({ version: '4' })) companyId: string,
    @Body() dto: VerifyCompanyDto,
    @CurrentUser('id') reviewerId: string,
    @Ip() ipAddress?: string,
  ) {
    const data = await this.companyService.verifyCompany(
      {
        companyId,
        reviewerId,
        ipAddress,
      },
      dto,
    );

    return {
      statusCode: HttpStatus.OK,
      message:
        dto.status === 'APPROVED'
          ? 'Phê duyệt hồ sơ doanh nghiệp thành công.'
          : 'Từ chối hồ sơ doanh nghiệp thành công.',
      data,
    };
  }
}
