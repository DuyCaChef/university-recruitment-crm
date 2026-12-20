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
  Post,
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
import { JobService } from '../services/job.service';
import { CreateJobDto } from '../dto/create-job.dto';
import { UpdateJobDto } from '../dto/update-job.dto';
import { QueryEmployerJobsDto } from '../dto/query-employer-jobs.dto';
import { EmptyBodyPipe } from '../../../common/pipes/empty-body.pipe';

@ApiTags('Employer - Job Management')
@ApiBearerAuth('JWT-auth')
@Controller('employer/jobs')
@Roles('EMPLOYER')
export class EmployerJobController {
  constructor(private readonly jobService: JobService) {}

  // ===========================================================================
  // 1. QUẢN LÝ TIN TUYỂN DỤNG CỦA DOANH NGHIỆP (EMPLOYER)
  // ===========================================================================

  // Endpoint tạo mới tin tuyển dụng nháp (mặc định trạng thái DRAFT, chỉ cho phép doanh nghiệp đã APPROVED;
  // companyId và createdBy tự động suy ra từ user đăng nhập, kèm IP phục vụ ghi nhật ký kiểm toán)
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('JOB_CREATE')
  @ApiOperation({
    summary: 'Tạo mới tin tuyển dụng (mặc định trạng thái DRAFT)',
    description:
      'Chỉ doanh nghiệp đã được xác minh pháp nhân (verification_status = APPROVED) mới được tạo tin. Backend tự xác định companyId và createdBy từ người dùng đã xác thực.',
  })
  @ApiResponse({
    status: 201,
    description: 'Tạo tin tuyển dụng nháp thành công.',
  })
  @ApiResponse({
    status: 400,
    description:
      'Dữ liệu đầu vào không hợp lệ, gửi trường hệ thống ngoài whitelist, mức lương sai, kỹ năng trùng hoặc deadline quá hạn.',
  })
  @ApiResponse({
    status: 403,
    description:
      'Không có quyền hoặc doanh nghiệp chưa được duyệt (APPROVED) / đang tạm ngưng.',
  })
  async createJob(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateJobDto,
    @Ip() ipAddress?: string,
  ) {
    const data = await this.jobService.createJob({ userId, ipAddress }, dto);

    return {
      statusCode: HttpStatus.CREATED,
      message: 'Tạo tin tuyển dụng nháp thành công.',
      data,
    };
  }

  // Endpoint xem danh sách tin tuyển dụng thuộc doanh nghiệp hiện tại
  // (hỗ trợ phân trang, lọc theo status/employmentType/workMode, tìm kiếm theo title và sắp xếp theo allowlist)
  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Danh sách tin tuyển dụng của doanh nghiệp hiện tại',
    description:
      'Hỗ trợ phân trang, lọc theo status/employmentType/workMode, tìm kiếm theo title và sắp xếp theo allowlist.',
  })
  @ApiResponse({
    status: 200,
    description: 'Lấy danh sách tin tuyển dụng thành công.',
  })
  async getMyJobs(
    @CurrentUser('id') userId: string,
    @Query() query: QueryEmployerJobsDto,
  ) {
    const data = await this.jobService.getMyJobs(userId, query);

    return {
      statusCode: HttpStatus.OK,
      message: 'Lấy danh sách tin tuyển dụng thành công.',
      data,
    };
  }

  // Endpoint xem chi tiết một tin tuyển dụng thuộc doanh nghiệp hiện tại
  // (chặn UUID sai định dạng qua ParseUUIDPipe v4; chống IDOR trả 404 nếu tin thuộc doanh nghiệp khác)
  @Get(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Xem chi tiết một tin tuyển dụng thuộc doanh nghiệp của mình',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh UUID v4 của tin tuyển dụng',
  })
  @ApiResponse({
    status: 200,
    description: 'Lấy chi tiết tin tuyển dụng thành công.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy tin tuyển dụng thuộc quyền quản lý.',
  })
  async getMyJobDetail(
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ) {
    const data = await this.jobService.getMyJobDetail(userId, id);

    return {
      statusCode: HttpStatus.OK,
      message: 'Lấy chi tiết tin tuyển dụng thành công.',
      data,
    };
  }

  // Endpoint cập nhật tin tuyển dụng theo quy tắc vòng đời (kiểm tra doanh nghiệp APPROVED và khóa dòng ở service):
  // - DRAFT / REJECTED: sửa các trường whitelist và skills (giữ nguyên status và rejectionReason cũ).
  // - PUBLISHED: chỉ cho sửa duy nhất trường description; gửi kèm trường khác sẽ từ chối toàn bộ (400).
  // - PENDING_APPROVAL / CLOSED: khóa chỉnh sửa (400).
  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('JOB_UPDATE')
  @ApiOperation({
    summary: 'Cập nhật tin tuyển dụng theo quy tắc vòng đời',
    description:
      'DRAFT/REJECTED: cho sửa các trường whitelist và skills (giữ nguyên status và rejectionReason cũ). PUBLISHED: chỉ cho sửa duy nhất trường description; gửi field khác trả 400. PENDING_APPROVAL/CLOSED: chặn sửa 400.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh UUID v4 của tin tuyển dụng',
  })
  @ApiResponse({
    status: 200,
    description: 'Cập nhật tin tuyển dụng thành công.',
  })
  @ApiResponse({
    status: 400,
    description:
      'Payload rỗng/không hợp lệ, sửa field ngoài description khi PUBLISHED, hoặc sửa tin PENDING_APPROVAL/CLOSED.',
  })
  @ApiResponse({
    status: 403,
    description:
      'Không có quyền hoặc doanh nghiệp chưa được duyệt (APPROVED) / đang tạm ngưng.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy tin tuyển dụng thuộc quyền quản lý.',
  })
  async updateJob(
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: UpdateJobDto,
    @Ip() ipAddress?: string,
  ) {
    const data = await this.jobService.updateJob(
      { userId, ipAddress },
      id,
      dto,
    );

    return {
      statusCode: HttpStatus.OK,
      message: 'Cập nhật tin tuyển dụng thành công.',
      data,
    };
  }

  // Endpoint gửi duyệt hoặc gửi duyệt lại tin tuyển dụng (DRAFT/REJECTED -> PENDING_APPROVAL);
  // EmptyBodyPipe chặn payload thừa (400) nếu client cố tình gửi kèm dữ liệu trong request body
  @Post(':id/submit')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('JOB_UPDATE')
  @ApiOperation({
    summary: 'Gửi duyệt hoặc gửi duyệt lại tin tuyển dụng',
    description:
      'Chuyển trạng thái DRAFT -> PENDING_APPROVAL (SUBMIT_JOB) hoặc REJECTED -> PENDING_APPROVAL (RESUBMIT_JOB, giữ tạm rejectionReason cũ để Career Center đối chiếu). Không nhận payload body.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh UUID v4 của tin tuyển dụng',
  })
  @ApiResponse({
    status: 200,
    description: 'Gửi duyệt tin tuyển dụng thành công.',
  })
  @ApiResponse({
    status: 400,
    description:
      'Client gửi kèm dữ liệu trong body hoặc dữ liệu tin không hợp lệ (ví dụ: deadline đã quá hạn, lương sai).',
  })
  @ApiResponse({
    status: 403,
    description:
      'Không có quyền hoặc doanh nghiệp chưa được duyệt (APPROVED) / đang tạm ngưng.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy tin tuyển dụng thuộc quyền quản lý.',
  })
  @ApiResponse({
    status: 409,
    description:
      'Tin không ở trạng thái DRAFT/REJECTED hoặc bị gửi trùng đồng thời.',
  })
  async submitJob(
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body(EmptyBodyPipe) _body?: unknown,
    @Ip() ipAddress?: string,
  ) {
    void _body;
    const data = await this.jobService.submitJob({ userId, ipAddress }, id);

    return {
      statusCode: HttpStatus.OK,
      message: 'Gửi duyệt tin tuyển dụng thành công.',
      data,
    };
  }

  // Endpoint chủ động đóng tin tuyển dụng đang PUBLISHED -> CLOSED (UC-JOB-08):
  // - EmptyBodyPipe chặn payload thừa / cố truyền status (400).
  // - Không chặn theo canCompanyRecruit ở service để công ty đang SUSPENDED vẫn tự đóng tin được.
  @Post(':id/close')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('JOB_UPDATE')
  @ApiOperation({
    summary: 'Đóng tin tuyển dụng thủ công (PUBLISHED -> CLOSED)',
    description:
      'Chỉ cho phép đóng tin đang ở trạng thái PUBLISHED thuộc doanh nghiệp của mình. Không hỗ trợ mở lại tin CLOSED trong P0. Không nhận payload body.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh UUID v4 của tin tuyển dụng',
  })
  @ApiResponse({
    status: 200,
    description: 'Đóng tin tuyển dụng thành công.',
  })
  @ApiResponse({
    status: 400,
    description: 'Client gửi kèm dữ liệu trong body hoặc UUID không hợp lệ.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực người dùng.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền đóng tin tuyển dụng.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy tin tuyển dụng thuộc quyền quản lý.',
  })
  @ApiResponse({
    status: 409,
    description:
      'Tin không ở trạng thái PUBLISHED hoặc vừa thay đổi trạng thái đồng thời.',
  })
  async closeJob(
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body(EmptyBodyPipe) _body?: unknown,
    @Ip() ipAddress?: string,
  ) {
    void _body;
    const data = await this.jobService.closeJobByEmployer(
      { userId, ipAddress },
      id,
    );

    return {
      statusCode: HttpStatus.OK,
      message: 'Đóng tin tuyển dụng thành công.',
      data,
    };
  }
}
