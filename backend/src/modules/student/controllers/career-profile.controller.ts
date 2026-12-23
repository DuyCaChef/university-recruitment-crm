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
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import { PublicCareerProfileQueryDto } from '../dto/public-career-profile.dto';
import { StudentService } from '../services/student.service';

@ApiTags('Public Career Profiles')
@ApiBearerAuth('JWT-auth')
@Roles('EMPLOYER', 'CAREER_CENTER')
@RequirePermissions('STUDENT_PROFILE_READ')
@Controller('career-profiles')
export class CareerProfileController {
  constructor(private readonly studentService: StudentService) {}

  // Endpoint Tìm kiếm hồ sơ nghề nghiệp công khai (GET /api/v1/career-profiles)
  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Tìm kiếm hồ sơ nghề nghiệp công khai (Employer / Career Center)',
  })
  @ApiResponse({ status: 200, description: 'Danh sách hồ sơ công khai.' })
  @ApiResponse({
    status: 403,
    description: 'Thiếu quyền hoặc doanh nghiệp chưa được phê duyệt APPROVED.',
  })
  search(
    @CurrentUser('id') actorId: string,
    @Query() query: PublicCareerProfileQueryDto,
  ) {
    return this.studentService.searchPublicCareerProfiles(actorId, query);
  }

  // Endpoint Xem chi tiết hồ sơ nghề nghiệp công khai (GET /api/v1/career-profiles/:studentId)
  @Get(':studentId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Xem chi tiết hồ sơ nghề nghiệp công khai',
  })
  @ApiParam({ name: 'studentId', description: 'UUID hồ sơ sinh viên' })
  @ApiResponse({
    status: 404,
    description: 'Hồ sơ không tồn tại hoặc không công khai.',
  })
  getDetail(
    @CurrentUser('id') actorId: string,
    @Param('studentId', new ParseUUIDPipe({ version: '4' })) studentId: string,
  ) {
    return this.studentService.getPublicCareerProfile(actorId, studentId);
  }
}
