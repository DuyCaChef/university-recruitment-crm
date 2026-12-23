import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Param,
  ParseUUIDPipe,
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
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import { QueryBookmarksDto } from '../dto/query-bookmarks.dto';
import { QueryPublicJobsDto } from '../dto/query-public-jobs.dto';
import { QueryPublicCompaniesDto } from '../dto/query-public-companies.dto';
import { JobDiscoveryService } from '../services/job-discovery.service';

@ApiTags('Jobs — Public Discovery (Module 07)')
@ApiBearerAuth('JWT-auth')
@Controller('jobs')
export class JobDiscoveryController {
  constructor(private readonly jobDiscoveryService: JobDiscoveryService) {}

  // Endpoint tìm kiếm và lọc danh sách tin tuyển dụng công khai (PUBLISHED, còn hạn nộp, thuộc công ty APPROVED)
  @Get()
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('JOB_SEARCH')
  @ApiOperation({
    summary: 'Tìm kiếm và lọc danh sách việc làm công khai',
    description:
      'Chỉ trả về tin tuyển dụng PUBLISHED, còn hạn nộp theo múi giờ Asia/Ho_Chi_Minh (hoặc không có deadline) và thuộc doanh nghiệp đã APPROVED. Hỗ trợ tìm kiếm tiếng Việt không dấu (unaccent) trên title/description/company name, location và industry; lọc skills theo logic OR; sắp xếp mặc định created_at DESC, id DESC.',
  })
  @ApiResponse({
    status: 200,
    description: 'Lấy danh sách việc làm công khai thành công.',
  })
  @ApiResponse({
    status: 400,
    description: 'Tham số tìm kiếm, lọc hoặc phân trang không hợp lệ.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa đăng nhập hoặc JWT Access Token không hợp lệ/hết hạn.',
  })
  @ApiResponse({
    status: 403,
    description: 'Tài khoản thiếu quyền JOB_SEARCH.',
  })
  async searchPublicJobs(
    @Query() query: QueryPublicJobsDto,
    @CurrentUser('id') userId: string,
  ) {
    const data = await this.jobDiscoveryService.searchPublicJobs(query, userId);

    return {
      statusCode: HttpStatus.OK,
      message: 'Lấy danh sách việc làm công khai thành công.',
      data,
    };
  }

  // =====================================================================
  // BOOKMARK ROUTES (TASK-S3-09 - P1)
  // Bắt buộc đặt @Get('bookmarks') PHÍA TRÊN @Get(':id') để NestJS không
  // hiểu nhầm chuỗi "bookmarks" là tham số UUID :id.
  // =====================================================================

  // Endpoint xem danh sách việc làm đã lưu (Bookmark) của sinh viên
  @Get('bookmarks')
  @HttpCode(HttpStatus.OK)
  @Roles('STUDENT')
  @RequirePermissions('JOB_BOOKMARK')
  @ApiOperation({
    summary: 'Xem danh sách việc làm đã lưu (Bookmark) của sinh viên',
    description:
      'Chỉ trả danh sách của chính sinh viên đang đăng nhập, sắp xếp mới lưu trước (created_at DESC, id DESC). Tin đã đóng/hết hạn hoặc công ty không còn APPROVED vẫn được giữ kèm isAvailable=false và availabilityStatus (CLOSED | EXPIRED | UNAVAILABLE).',
  })
  @ApiResponse({
    status: 200,
    description: 'Lấy danh sách việc làm đã lưu thành công.',
  })
  @ApiResponse({
    status: 400,
    description: 'Tham số phân trang page hoặc limit không hợp lệ.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa đăng nhập hoặc JWT Access Token không hợp lệ/hết hạn.',
  })
  @ApiResponse({
    status: 403,
    description: 'Chỉ sinh viên (có quyền JOB_BOOKMARK) mới được truy cập.',
  })
  async getMyBookmarks(
    @CurrentUser('id') userId: string,
    @Query() query: QueryBookmarksDto,
  ) {
    const data = await this.jobDiscoveryService.getMyBookmarks(userId, query);

    return {
      statusCode: HttpStatus.OK,
      message: 'Lấy danh sách việc làm đã lưu thành công.',
      data,
    };
  }

  // Endpoint lưu tin tuyển dụng vào danh sách yêu thích (Bookmark)
  @Post(':jobId/bookmark')
  @HttpCode(HttpStatus.CREATED)
  @Roles('STUDENT')
  @RequirePermissions('JOB_BOOKMARK')
  @ApiOperation({
    summary: 'Lưu tin tuyển dụng vào danh sách yêu thích (Bookmark)',
    description:
      'Chỉ cho phép sinh viên lưu tin đang mở công khai (PUBLISHED, còn hạn UTC+7, công ty APPROVED). Chặn lưu trùng với mã 409 Conflict.',
  })
  @ApiParam({
    name: 'jobId',
    description: 'Mã định danh UUID v4 của tin tuyển dụng',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiResponse({
    status: 201,
    description: 'Lưu tin tuyển dụng thành công.',
  })
  @ApiResponse({
    status: 400,
    description: 'Mã định danh tin tuyển dụng không đúng định dạng UUID v4.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa đăng nhập hoặc JWT Access Token không hợp lệ/hết hạn.',
  })
  @ApiResponse({
    status: 403,
    description: 'Chỉ sinh viên (có quyền JOB_BOOKMARK) mới được lưu tin.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy tin tuyển dụng hoặc tin không còn mở tuyển.',
  })
  @ApiResponse({
    status: 409,
    description: 'Bạn đã lưu tin tuyển dụng này rồi.',
  })
  async createBookmark(
    @CurrentUser('id') userId: string,
    @Param('jobId', new ParseUUIDPipe({ version: '4' })) jobId: string,
  ) {
    const data = await this.jobDiscoveryService.createBookmark(userId, jobId);

    return {
      statusCode: HttpStatus.CREATED,
      message: 'Lưu tin tuyển dụng thành công.',
      data,
    };
  }

  // Endpoint bỏ lưu tin tuyển dụng khỏi danh sách yêu thích (Bookmark)
  @Delete(':jobId/bookmark')
  @HttpCode(HttpStatus.OK)
  @Roles('STUDENT')
  @RequirePermissions('JOB_BOOKMARK')
  @ApiOperation({
    summary: 'Bỏ lưu tin tuyển dụng khỏi danh sách yêu thích',
    description:
      'Luôn cho phép bỏ lưu kể cả khi tin đã đóng hoặc hết hạn. Không làm ảnh hưởng tới bản ghi tin tuyển dụng trong hệ thống.',
  })
  @ApiParam({
    name: 'jobId',
    description: 'Mã định danh UUID v4 của tin tuyển dụng',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiResponse({
    status: 200,
    description: 'Bỏ lưu tin tuyển dụng thành công.',
  })
  @ApiResponse({
    status: 400,
    description: 'Mã định danh tin tuyển dụng không đúng định dạng UUID v4.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa đăng nhập hoặc JWT Access Token không hợp lệ/hết hạn.',
  })
  @ApiResponse({
    status: 403,
    description: 'Chỉ sinh viên (có quyền JOB_BOOKMARK) mới được bỏ lưu tin.',
  })
  @ApiResponse({
    status: 404,
    description:
      'Không tìm thấy tin tuyển dụng trong danh sách đã lưu của bạn.',
  })
  async removeBookmark(
    @CurrentUser('id') userId: string,
    @Param('jobId', new ParseUUIDPipe({ version: '4' })) jobId: string,
  ) {
    const data = await this.jobDiscoveryService.removeBookmark(userId, jobId);

    return {
      statusCode: HttpStatus.OK,
      message: 'Bỏ lưu tin tuyển dụng thành công.',
      data,
    };
  }

  // Endpoint lấy danh sách doanh nghiệp đã APPROVED (dùng cho dropdown lọc companyId & trang khám phá DN)
  @Get('companies')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('JOB_SEARCH')
  @ApiOperation({
    summary: 'Lấy danh sách doanh nghiệp đã được duyệt',
    description:
      'Chỉ trả doanh nghiệp có verification_status = APPROVED kèm activeJobCount. Hỗ trợ tìm không dấu, lọc theo industry và hasActiveJobs; ẩn dữ liệu nội bộ CRM.',
  })
  @ApiResponse({
    status: 200,
    description: 'Lấy danh sách doanh nghiệp công khai thành công.',
  })
  @ApiResponse({
    status: 400,
    description: 'Tham số tìm kiếm, lọc hoặc phân trang không hợp lệ.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa đăng nhập hoặc JWT Access Token không hợp lệ/hết hạn.',
  })
  @ApiResponse({
    status: 403,
    description: 'Tài khoản thiếu quyền JOB_SEARCH.',
  })
  async searchPublicCompanies(@Query() query: QueryPublicCompaniesDto) {
    const data = await this.jobDiscoveryService.searchPublicCompanies(query);

    return {
      statusCode: HttpStatus.OK,
      message: 'Lấy danh sách doanh nghiệp công khai thành công.',
      data,
    };
  }

  // Endpoint xem chi tiết tin tuyển dụng công khai (PUBLISHED, còn hạn nộp, thuộc công ty APPROVED)
  @Get(':id')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('JOB_SEARCH')
  @ApiOperation({
    summary: 'Xem chi tiết việc làm công khai',
    description:
      'Áp dụng cùng điều kiện công khai như danh sách. Mọi tin DRAFT, PENDING_APPROVAL, REJECTED, CLOSED, hết hạn hoặc thuộc công ty chưa APPROVED / bị SUSPENDED đều trả 404 thống nhất.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh UUID v4 của tin tuyển dụng',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiResponse({
    status: 200,
    description: 'Lấy chi tiết việc làm công khai thành công.',
  })
  @ApiResponse({
    status: 400,
    description: 'Mã định danh tin tuyển dụng không đúng định dạng UUID v4.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa đăng nhập hoặc JWT Access Token không hợp lệ/hết hạn.',
  })
  @ApiResponse({
    status: 403,
    description: 'Tài khoản thiếu quyền JOB_SEARCH.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy tin tuyển dụng hoặc tin không còn mở tuyển.',
  })
  async getPublicJobDetail(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @CurrentUser('id') userId: string,
  ) {
    const data = await this.jobDiscoveryService.getPublicJobDetail(id, userId);

    return {
      statusCode: HttpStatus.OK,
      message: 'Lấy chi tiết việc làm công khai thành công.',
      data,
    };
  }
}
