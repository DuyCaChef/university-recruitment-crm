import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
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
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { QueryPublicJobsDto } from '../dto/query-public-jobs.dto';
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
  async searchPublicJobs(@Query() query: QueryPublicJobsDto) {
    const data = await this.jobDiscoveryService.searchPublicJobs(query);

    return {
      statusCode: HttpStatus.OK,
      message: 'Lấy danh sách việc làm công khai thành công.',
      data,
    };
  }

  // =====================================================================
  // LƯU Ý CHO TASK-S3-09 (BOOKMARK P1):
  // Bắt buộc khai báo các route tĩnh như @Get('bookmarks') PHÍA TRÊN @Get(':id')
  // để NestJS không hiểu nhầm chuỗi "bookmarks" là tham số UUID :id.
  // =====================================================================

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
  ) {
    const data = await this.jobDiscoveryService.getPublicJobDetail(id);

    return {
      statusCode: HttpStatus.OK,
      message: 'Lấy chi tiết việc làm công khai thành công.',
      data,
    };
  }
}
