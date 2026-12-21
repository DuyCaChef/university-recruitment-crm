import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../../../common/decorators/roles.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { EmptyBodyPipe } from '../../../common/pipes/empty-body.pipe';
import { JobService } from '../services/job.service';
import { QueryCareerCenterJobsDto } from '../dto/query-career-center-jobs.dto';
import { RejectJobDto } from '../dto/reject-job.dto';
import { CloseJobDto } from '../dto/close-job.dto';

// Khóa toàn bộ route xét duyệt tin tuyển dụng cho vai trò CAREER_CENTER có quyền JOB_APPROVE
// (đảm bảo tách bạch với EMPLOYER, STUDENT và tài khoản ADMIN thuần kỹ thuật)
@ApiTags('Career Center - Job Review')
@ApiBearerAuth('JWT-auth')
@Controller('career-center/jobs')
@Roles('CAREER_CENTER')
@RequirePermissions('JOB_APPROVE')
export class CareerCenterJobController {
  constructor(private readonly jobService: JobService) {}

  // ===========================================================================
  // 1. TRA CỨU HÀNG ĐỢI & CHI TIẾT TIN TUYỂN DỤNG (CAREER CENTER)
  // ===========================================================================

  // Endpoint lấy danh sách hàng đợi xét duyệt tin tuyển dụng (phân trang, lọc, tìm kiếm & sắp xếp allowlist):
  // - Mặc định lọc status = PENDING_APPROVAL (truyền ALL để xem toàn bộ trạng thái).
  // - Mặc định sắp xếp updatedAt DESC để cả tin mới gửi và tin vừa gửi duyệt lại (resubmit) nổi lên đầu.
  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Hàng đợi xét duyệt tin tuyển dụng cho Career Center',
    description:
      'Mặc định lọc status = PENDING_APPROVAL, sắp xếp updatedAt DESC (tin mới gửi và mới gửi lại lên đầu). Hỗ trợ lọc theo companyId, status (kể cả ALL), employmentType, workMode và tìm kiếm theo tiêu đề/tên công ty/MST.',
  })
  @ApiResponse({
    status: 200,
    description: 'Lấy danh sách hàng đợi xét duyệt tin tuyển dụng thành công.',
  })
  @ApiResponse({
    status: 400,
    description:
      'Tham số truy vấn, UUID companyId hoặc trường sắp xếp không hợp lệ.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực người dùng.',
  })
  @ApiResponse({
    status: 403,
    description:
      'Chỉ tài khoản CAREER_CENTER có quyền JOB_APPROVE được truy cập.',
  })
  async getReviewQueue(@Query() query: QueryCareerCenterJobsDto) {
    const data = await this.jobService.getReviewQueue(query);

    return {
      statusCode: HttpStatus.OK,
      message: 'Lấy hàng đợi xét duyệt tin tuyển dụng thành công.',
      data,
    };
  }

  // Endpoint xem chi tiết một tin tuyển dụng bất kỳ phục vụ kiểm duyệt
  // (chặn UUID sai định dạng qua ParseUUIDPipe v4; kèm thông tin doanh nghiệp, người tạo,
  // lý do từ chối cũ nếu là tin resubmit và 2 cờ canApprove / approveBlockReasons cho UI)
  @Get(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Xem chi tiết một tin tuyển dụng phục vụ xét duyệt',
    description:
      'Trả đầy đủ thông tin tin tuyển dụng, kỹ năng, doanh nghiệp, người tạo, cán bộ duyệt gần nhất, lý do từ chối cũ (nếu có) và cờ canApprove/approveBlockReasons.',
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
    status: 400,
    description: 'Mã định danh tin tuyển dụng không đúng định dạng UUID v4.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy tin tuyển dụng.',
  })
  async getJobDetail(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ) {
    const data = await this.jobService.getJobDetailForCareerCenter(id);

    return {
      statusCode: HttpStatus.OK,
      message: 'Lấy chi tiết tin tuyển dụng thành công.',
      data,
    };
  }

  // ===========================================================================
  // 2. PHÊ DUYỆT & TỪ CHỐI TIN TUYỂN DỤNG (STATE MACHINE)
  // ===========================================================================

  // Endpoint phê duyệt trực tiếp tin tuyển dụng (PENDING_APPROVAL -> PUBLISHED, không qua APPROVED trung gian):
  // - EmptyBodyPipe chặn payload thừa (400) nếu client gửi dữ liệu trong request body.
  // - Ở service: khóa dòng FOR UPDATE + conditional updateMany chống 2 cán bộ duyệt trùng;
  //   chặn 409 nếu công ty không còn APPROVED, deadline đã quá hạn (UTC+7) hoặc nội dung lõi không hợp lệ.
  // - Kèm @Ip() phục vụ ghi nhật ký kiểm toán (APPROVE_JOB) và gửi thông báo in-app sau commit.
  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Phê duyệt tin tuyển dụng (PENDING_APPROVAL -> PUBLISHED)',
    description:
      'Chuyển thẳng sang PUBLISHED (không có trạng thái APPROVED), xóa rejectionReason = NULL, cập nhật reviewedBy/reviewedAt. Chặn 409 nếu công ty không còn APPROVED, deadline đã quá hạn hoặc nội dung lõi không hợp lệ.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh UUID v4 của tin tuyển dụng',
  })
  @ApiResponse({
    status: 200,
    description: 'Phê duyệt tin tuyển dụng thành công.',
  })
  @ApiResponse({
    status: 400,
    description: 'Client gửi kèm dữ liệu trong body hoặc UUID không hợp lệ.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền phê duyệt tin tuyển dụng.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy tin tuyển dụng.',
  })
  @ApiResponse({
    status: 409,
    description:
      'Tin không ở PENDING_APPROVAL, công ty không đủ điều kiện APPROVED, deadline quá hạn, hoặc bị xử lý đồng thời bởi cán bộ khác.',
  })
  async approveJob(
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body(EmptyBodyPipe) _body?: unknown,
    @Ip() ipAddress?: string,
  ) {
    void _body;
    const data = await this.jobService.approveJob({ userId, ipAddress }, id);

    return {
      statusCode: HttpStatus.OK,
      message: 'Phê duyệt tin tuyển dụng thành công.',
      data,
    };
  }

  // Endpoint từ chối tin tuyển dụng kèm lý do bắt buộc (PENDING_APPROVAL -> REJECTED):
  // - RejectJobDto trim và chặn chuỗi rỗng / toàn khoảng trắng (400).
  // - Chủ động KHÔNG chặn theo trạng thái công ty hay deadline quá hạn để tránh kẹt tin trong hàng đợi.
  // - Kèm @Ip() phục vụ ghi nhật ký kiểm toán (REJECT_JOB) và gửi thông báo in-app sau commit.
  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Từ chối tin tuyển dụng kèm lý do (PENDING_APPROVAL -> REJECTED)',
    description:
      'Bắt buộc cung cấp rejectionReason không rỗng. Vẫn cho phép từ chối ngay cả khi công ty tạm ngưng hoặc tin quá hạn để tránh kẹt hàng đợi.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh UUID v4 của tin tuyển dụng',
  })
  @ApiResponse({
    status: 200,
    description: 'Từ chối tin tuyển dụng thành công.',
  })
  @ApiResponse({
    status: 400,
    description:
      'Thiếu rejectionReason, lý do rỗng/chỉ có khoảng trắng, hoặc gửi trường ngoài whitelist.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền từ chối tin tuyển dụng.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy tin tuyển dụng.',
  })
  @ApiResponse({
    status: 409,
    description:
      'Tin không ở PENDING_APPROVAL hoặc bị xử lý đồng thời bởi cán bộ khác.',
  })
  async rejectJob(
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: RejectJobDto,
    @Ip() ipAddress?: string,
  ) {
    const data = await this.jobService.rejectJob(
      { userId, ipAddress },
      id,
      dto,
    );

    return {
      statusCode: HttpStatus.OK,
      message: 'Từ chối tin tuyển dụng thành công.',
      data,
    };
  }

  // Endpoint đóng tin tuyển dụng thủ công (PUBLISHED -> CLOSED)
  @Post(':id/close')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Đóng tin tuyển dụng thủ công (PUBLISHED -> CLOSED)',
    description:
      'Đóng tin đang PUBLISHED bất kể công ty SUSPENDED, tin quá hạn hay tài khoản HR bị khóa. Cho phép truyền reason tùy chọn; chặn mở lại tin CLOSED (409) và chặn mọi trường ngoài whitelist (400).',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh UUID v4 của tin tuyển dụng',
  })
  @ApiBody({ type: CloseJobDto, required: false })
  @ApiResponse({
    status: 200,
    description: 'Đóng tin tuyển dụng thành công.',
  })
  @ApiResponse({
    status: 400,
    description:
      'UUID không hợp lệ, reason sai kiểu/vượt quá 500 ký tự, hoặc gửi trường ngoài whitelist.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực người dùng.',
  })
  @ApiResponse({
    status: 403,
    description:
      'Chỉ tài khoản CAREER_CENTER có quyền JOB_APPROVE được phép đóng tin.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy tin tuyển dụng.',
  })
  @ApiResponse({
    status: 409,
    description:
      'Tin không ở trạng thái PUBLISHED (kể cả đã CLOSED) hoặc vừa bị đóng đồng thời bởi tác nhân khác.',
  })
  async closeJob(
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto?: CloseJobDto,
    @Ip() ipAddress?: string,
  ) {
    const data = await this.jobService.closeJobByCareerCenter(
      { userId, ipAddress },
      id,
      dto,
    );

    return {
      statusCode: HttpStatus.OK,
      message: 'Đóng tin tuyển dụng thành công.',
      data,
    };
  }
}
