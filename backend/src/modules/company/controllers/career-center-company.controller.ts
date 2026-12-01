import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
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
import { Roles } from '../../../common/decorators/roles.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { CompanyService } from '../services/company.service';
import { VerifyCompanyDto } from '../dto/verify-company.dto';
import { QueryCompanyVerificationsDto } from '../dto/query-company-verifications.dto';

@ApiTags('Career Center - Company Verification')
@ApiBearerAuth('JWT-auth')
@Controller('career-center')
@Roles('CAREER_CENTER')
export class CareerCenterCompanyController {
  constructor(private readonly companyService: CompanyService) { }

  //=====================================================================
  // XÉT DUYỆT HỒ SƠ ĐĂNG KÝ DOANH NGHIỆP
  //=====================================================================
  @Get('company-verifications')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('COMPANY_VERIFY_REVIEW')
  @ApiOperation({
    summary:
      'Danh sách hàng đợi yêu cầu xét duyệt doanh nghiệp (FR-CVR-05)',
    description:
      'Hỗ trợ phân trang, lọc theo trạng thái (mặc định PENDING), tìm kiếm theo tên/MST/email và sắp xếp theo createdAt hoặc reviewedAt.',
  })
  @ApiResponse({
    status: 200,
    description: 'Lấy danh sách hàng đợi xét duyệt doanh nghiệp thành công.',
  })
  async getVerificationQueue(@Query() query: QueryCompanyVerificationsDto) {
    const data = await this.companyService.getVerificationQueue(query);

    return {
      statusCode: HttpStatus.OK,
      message: 'Lấy danh sách hàng đợi xét duyệt doanh nghiệp thành công.',
      data,
    };
  }

  @Get('company-verifications/:requestId')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('COMPANY_VERIFY_REVIEW')
  @ApiOperation({
    summary:
      'Xem chi tiết yêu cầu xét duyệt doanh nghiệp theo mã request (FR-CVR-05)',
  })
  @ApiParam({
    name: 'requestId',
    description: 'Mã định danh UUID của bản ghi yêu cầu xét duyệt',
  })
  async getVerificationDetailByRequest(
    @Param('requestId', new ParseUUIDPipe({ version: '4' })) requestId: string,
  ) {
    const data =
      await this.companyService.getVerificationDetailByRequestId(requestId);

    return {
      statusCode: HttpStatus.OK,
      message: 'Lấy chi tiết yêu cầu xét duyệt doanh nghiệp thành công.',
      data,
    };
  }

  @Get('companies/:id/verification-detail')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('COMPANY_VERIFY_REVIEW')
  @ApiOperation({
    summary:
      'Xem chi tiết hồ sơ xét duyệt và lịch sử thẩm định theo mã doanh nghiệp (FR-CVR-05)',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh UUID của doanh nghiệp',
  })
  async getVerificationDetailByCompany(
    @Param('id', new ParseUUIDPipe({ version: '4' })) companyId: string,
  ) {
    const data =
      await this.companyService.getVerificationDetailByCompanyId(companyId);

    return {
      statusCode: HttpStatus.OK,
      message: 'Lấy chi tiết hồ sơ xét duyệt doanh nghiệp thành công.',
      data,
    };
  }

  @Patch('companies/:id/verify')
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
    status: 409,
    description:
      'Doanh nghiệp chưa gửi yêu cầu xét duyệt, không ở trạng thái PENDING hoặc vừa được cán bộ khác xử lý.',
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