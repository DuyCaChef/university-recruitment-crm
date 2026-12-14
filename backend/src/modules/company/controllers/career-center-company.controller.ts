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
import { QueryCompanyContactsDto } from '../dto/query-company-contacts.dto';
import { QueryCrmCompaniesDto } from '../dto/query-crm-companies.dto';
import { UpdateCompanyRelationshipDto } from '../dto/update-company-relationship.dto';

@ApiTags('Career Center - Company Verification & CRM')
@ApiBearerAuth('JWT-auth')
@Controller('career-center')
export class CareerCenterCompanyController {
  constructor(private readonly companyService: CompanyService) { }

  // ===========================================================================
  // 1. XÉT DUYỆT HỒ SƠ ĐĂNG KÝ DOANH NGHIỆP (CAREER CENTER)
  // ===========================================================================

  // Endpoint lấy danh sách hàng đợi yêu cầu xét duyệt doanh nghiệp (phân trang, lọc & tìm kiếm)
  @Get('company-verifications')
  @HttpCode(HttpStatus.OK)
  @Roles('CAREER_CENTER')
  @RequirePermissions('COMPANY_VERIFY_REVIEW')
  @ApiOperation({
    summary: 'Danh sách hàng đợi yêu cầu xét duyệt doanh nghiệp',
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

  // Endpoint xem chi tiết yêu cầu xét duyệt doanh nghiệp theo mã request (requestId)
  @Get('company-verifications/:requestId')
  @HttpCode(HttpStatus.OK)
  @Roles('CAREER_CENTER')
  @RequirePermissions('COMPANY_VERIFY_REVIEW')
  @ApiOperation({
    summary: 'Xem chi tiết yêu cầu xét duyệt doanh nghiệp theo mã request',
  })
  @ApiParam({
    name: 'requestId',
    description: 'Mã định danh UUID của bản ghi yêu cầu xét duyệt',
  })
  @ApiResponse({
    status: 200,
    description: 'Lấy chi tiết yêu cầu xét duyệt doanh nghiệp thành công.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy yêu cầu xét duyệt.',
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

  // Endpoint xem chi tiết hồ sơ xét duyệt và lịch sử thẩm định theo mã doanh nghiệp (companyId)
  @Get('companies/:id/verification-detail')
  @HttpCode(HttpStatus.OK)
  @Roles('CAREER_CENTER')
  @RequirePermissions('COMPANY_VERIFY_REVIEW')
  @ApiOperation({
    summary:
      'Xem chi tiết hồ sơ xét duyệt và lịch sử thẩm định theo mã doanh nghiệp',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh UUID của doanh nghiệp',
  })
  @ApiResponse({
    status: 200,
    description: 'Lấy chi tiết hồ sơ xét duyệt doanh nghiệp thành công.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy doanh nghiệp.',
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

  // Endpoint phê duyệt (APPROVED) hoặc từ chối (REJECTED) hồ sơ đăng ký doanh nghiệp
  @Patch('companies/:id/verify')
  @HttpCode(HttpStatus.OK)
  @Roles('CAREER_CENTER')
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

  // ===========================================================================
  // 2. XEM DANH BẠ NGƯỜI LIÊN HỆ DOANH NGHIỆP (CHỈ ĐỌC - COMPANY 360°)
  // ===========================================================================

  // Endpoint xem danh sách người liên hệ của một doanh nghiệp (chỉ đọc)
  @Get('companies/:id/contacts')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('COMPANY_CRM_MANAGE')
  @ApiOperation({
    summary: 'Career Center xem danh sách người liên hệ của doanh nghiệp',
    description:
      'Chỉ đọc (read-only) phục vụ màn hình hồ sơ đối tác Company 360°.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh UUID của doanh nghiệp',
  })
  @ApiResponse({
    status: 200,
    description: 'Lấy danh sách người liên hệ doanh nghiệp thành công.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy doanh nghiệp.',
  })
  async getCompanyContactsForCareerCenter(
    @Param('id', new ParseUUIDPipe({ version: '4' })) companyId: string,
    @Query() query: QueryCompanyContactsDto,
  ) {
    const data = await this.companyService.getCompanyContactsForCareerCenter(
      companyId,
      query,
    );

    return {
      statusCode: HttpStatus.OK,
      message: 'Lấy danh sách người liên hệ doanh nghiệp thành công.',
      data,
    };
  }

  // Endpoint xem chi tiết một người liên hệ của doanh nghiệp (chỉ đọc)
  @Get('companies/:id/contacts/:contactId')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('COMPANY_CRM_MANAGE')
  @ApiOperation({
    summary: 'Career Center xem chi tiết một người liên hệ của doanh nghiệp',
    description:
      'Chỉ đọc (read-only) phục vụ màn hình hồ sơ đối tác Company 360°.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh UUID của doanh nghiệp',
  })
  @ApiParam({
    name: 'contactId',
    description: 'Mã định danh UUID của người liên hệ',
  })
  @ApiResponse({
    status: 200,
    description: 'Lấy thông tin chi tiết người liên hệ thành công.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy người liên hệ thuộc doanh nghiệp này.',
  })
  async getCompanyContactDetailForCareerCenter(
    @Param('id', new ParseUUIDPipe({ version: '4' })) companyId: string,
    @Param('contactId', new ParseUUIDPipe({ version: '4' })) contactId: string,
  ) {
    const data =
      await this.companyService.getCompanyContactDetailForCareerCenter(
        companyId,
        contactId,
      );

    return {
      statusCode: HttpStatus.OK,
      message: 'Lấy thông tin chi tiết người liên hệ thành công.',
      data,
    };
  }

  // ===========================================================================
  // 3. CẬP NHẬT QUAN HỆ HỢP TÁC DOANH NGHIỆP (CRM)
  // ===========================================================================

  // Endpoint cập nhật trạng thái quan hệ hợp tác doanh nghiệp (relationship_status)
  @Patch('companies/:id/relationship')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('COMPANY_CRM_MANAGE')
  @ApiOperation({
    summary: 'Cập nhật trạng thái quan hệ hợp tác doanh nghiệp',
    description:
      'Chỉ tài khoản có quyền COMPANY_CRM_MANAGE (mặc định là CAREER_CENTER) được phép thực hiện. Trạng thái quan hệ đối tác (relationship_status) độc lập hoàn toàn với trạng thái thẩm định pháp nhân (verification_status).',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh UUID của doanh nghiệp',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiResponse({
    status: 200,
    description: 'Cập nhật trạng thái quan hệ hợp tác doanh nghiệp thành công.',
  })
  @ApiResponse({
    status: 400,
    description:
      'Dữ liệu đầu vào không hợp lệ (sai định dạng UUID hoặc giá trị relationshipStatus ngoài danh mục cho phép).',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa đăng nhập hoặc JWT Access Token không hợp lệ/hết hạn.',
  })
  @ApiResponse({
    status: 403,
    description:
      'Truy cập bị từ chối (Employer, Student hoặc tài khoản không có quyền COMPANY_CRM_MANAGE).',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy doanh nghiệp với mã định danh đã cung cấp.',
  })
  async updateCompanyRelationship(
    @Param('id', new ParseUUIDPipe({ version: '4' })) companyId: string,
    @Body() dto: UpdateCompanyRelationshipDto,
    @CurrentUser('id') actorUserId: string,
    @Ip() ipAddress?: string,
  ) {
    const data = await this.companyService.updateCompanyRelationship(
      {
        companyId,
        actorUserId,
        ipAddress,
      },
      dto,
    );

    return {
      statusCode: HttpStatus.OK,
      message: data.isChanged
        ? 'Cập nhật trạng thái quan hệ hợp tác doanh nghiệp thành công.'
        : 'Trạng thái quan hệ hợp tác của doanh nghiệp không thay đổi.',
      data,
    };
  }

  // ===========================================================================
  // 4. TRA CỨU DANH SÁCH & CHI TIẾT DOANH NGHIỆP CRM (CHỈ ĐỌC)
  // ===========================================================================

  // Endpoint lấy danh sách doanh nghiệp CRM có phân trang, tìm kiếm, lọc và sắp xếp
  @Get('companies')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('COMPANY_CRM_MANAGE')
  @ApiOperation({
    summary: 'Career Center lấy danh sách doanh nghiệp CRM (FR-CRM-COMP-01)',
    description:
      'Hỗ trợ phân trang (page, limit), tìm kiếm theo tên/mã số thuế/email (search), lọc theo verificationStatus, relationshipStatus, industry và sắp xếp theo allowlist (createdAt, updatedAt, name).',
  })
  @ApiResponse({
    status: 200,
    description: 'Lấy danh sách doanh nghiệp CRM thành công.',
  })
  @ApiResponse({
    status: 400,
    description: 'Tham số truy vấn hoặc trường sắp xếp không hợp lệ.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa đăng nhập hoặc JWT Access Token không hợp lệ/hết hạn.',
  })
  @ApiResponse({
    status: 403,
    description:
      'Truy cập bị từ chối (Employer, Student hoặc tài khoản thiếu quyền COMPANY_CRM_MANAGE).',
  })
  async getCompaniesForCareerCenter(@Query() query: QueryCrmCompaniesDto) {
    const data = await this.companyService.getCompaniesForCareerCenter(query);

    return {
      statusCode: HttpStatus.OK,
      message: 'Lấy danh sách doanh nghiệp CRM thành công.',
      data,
    };
  }

  // Endpoint xem tổng hợp hồ sơ toàn diện Company 360° (Phần 1 — Dữ liệu Mod 04 & 05)
  @Get('companies/:id/360')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('COMPANY_CRM_MANAGE')
  @ApiOperation({
    summary:
      'Career Center xem tổng hợp toàn diện Company 360° (FR-CRM-COMP-10 — Phần 1)',
    description:
      'Tổng hợp 4 khối dữ liệu thật của Module 04 & 05 (companySummary, verification, contacts, relationship) trong 1 lần gọi tối ưu, kèm cấu trúc khung section status chuẩn hóa cho Module 06 (Sprint 3), Module 08–10 (Sprint 4) và Module 11 (Sprint 5).',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh UUID của doanh nghiệp',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiResponse({
    status: 200,
    description: 'Lấy dữ liệu tổng hợp Company 360° thành công.',
  })
  @ApiResponse({
    status: 400,
    description: 'Mã định danh doanh nghiệp không đúng định dạng UUID v4.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa đăng nhập hoặc JWT Access Token không hợp lệ/hết hạn.',
  })
  @ApiResponse({
    status: 403,
    description:
      'Truy cập bị từ chối (Employer, Student hoặc tài khoản thiếu quyền COMPANY_CRM_MANAGE).',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy doanh nghiệp với mã định danh đã cung cấp.',
  })
  async getCompany360ForCareerCenter(
    @Param('id', new ParseUUIDPipe({ version: '4' })) companyId: string,
  ) {
    const data =
      await this.companyService.getCompany360ForCareerCenter(companyId);

    return {
      statusCode: HttpStatus.OK,
      message: 'Lấy dữ liệu tổng hợp Company 360° thành công.',
      data,
    };
  }

  // Endpoint xem chi tiết hồ sơ CRM của một doanh nghiệp
  @Get('companies/:id')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('COMPANY_CRM_MANAGE')
  @ApiOperation({
    summary: 'Career Center xem chi tiết hồ sơ CRM của doanh nghiệp (FR-CRM-COMP-01)',
    description:
      'Trả về thông tin hồ sơ CRM, presigned logoUrl, verificationStatus, relationshipStatus và thông tin primaryContact (chỉ đọc).',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh UUID của doanh nghiệp',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiResponse({
    status: 200,
    description: 'Lấy thông tin chi tiết doanh nghiệp CRM thành công.',
  })
  @ApiResponse({
    status: 400,
    description: 'Mã định danh doanh nghiệp không đúng định dạng UUID v4.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa đăng nhập hoặc JWT Access Token không hợp lệ/hết hạn.',
  })
  @ApiResponse({
    status: 403,
    description:
      'Truy cập bị từ chối (Employer, Student hoặc tài khoản thiếu quyền COMPANY_CRM_MANAGE).',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy doanh nghiệp với mã định danh đã cung cấp.',
  })
  async getCompanyDetailForCareerCenter(
    @Param('id', new ParseUUIDPipe({ version: '4' })) companyId: string,
  ) {
    const data =
      await this.companyService.getCompanyDetailForCareerCenter(companyId);

    return {
      statusCode: HttpStatus.OK,
      message: 'Lấy thông tin chi tiết doanh nghiệp CRM thành công.',
      data,
    };
  }
}