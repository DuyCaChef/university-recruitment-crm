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

@ApiTags('Employer — Public Student Profiles (Module 03)')
@ApiBearerAuth('JWT-auth')
@Roles('EMPLOYER')
@RequirePermissions('STUDENT_PROFILE_READ')
@Controller('employer/student-profiles')
export class EmployerStudentProfileController {
  constructor(private readonly studentService: StudentService) {}

  // Endpoint lây danh sách hồ sơ nghề nghiệp sinh viên công khai (career_profile_visibility = true) cho doanh nghiệp đã được phê duyệt APPROVED
  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Doanh nghiệp tra cứu hồ sơ nghề nghiệp sinh viên công khai',
    description:
      'Chỉ trả về sinh viên đang bật career_profile_visibility = true, tài khoản ACTIVE và trạng thái học vụ đủ điều kiện (MVP: ACTIVE). Doanh nghiệp gọi API bắt buộc phải ở trạng thái APPROVED. Loại bỏ hoàn toàn PII có cấu trúc (phone, email, address, dateOfBirth, gender, gpa, studentCode, citizenId, CV) và tự động che mờ PII lọt vào văn bản tự do (fullName/displayName, bio, kinh nghiệm, dự án — trừ projectUrl).',
  })
  @ApiResponse({
    status: 200,
    description: 'Tra cứu hồ sơ nghề nghiệp sinh viên công khai thành công.',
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
    description:
      'Không phải vai trò EMPLOYER, thiếu quyền STUDENT_PROFILE_READ, hoặc doanh nghiệp chưa được phê duyệt APPROVED.',
  })
  search(
    @CurrentUser('id') actorId: string,
    @Query() query: PublicCareerProfileQueryDto,
  ) {
    return this.studentService.searchEmployerStudentProfiles(actorId, query);
  }

  // Endpoint lấy chi tiết hồ sơ nghề nghiệp sinh viên công khai (career_profile_visibility = true) cho doanh nghiệp đã được phê duyệt APPROVED
  @Get(':studentId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Doanh nghiệp xem chi tiết hồ sơ nghề nghiệp sinh viên công khai',
    description:
      'Chỉ trả về dữ liệu công khai đã qua Data Masking nếu hồ sơ đang bật career_profile_visibility = true, tài khoản ACTIVE và học vụ đủ điều kiện. Tự động ghi nhận nhật ký VIEW_PUBLIC_STUDENT_PROFILE (không chứa PII).',
  })
  @ApiParam({
    name: 'studentId',
    description: 'Mã định danh UUID v4 hồ sơ sinh viên (students.id)',
  })
  @ApiResponse({
    status: 200,
    description: 'Lấy chi tiết hồ sơ nghề nghiệp công khai thành công.',
  })
  @ApiResponse({
    status: 400,
    description: 'Mã studentId không đúng định dạng UUID v4.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa đăng nhập hoặc JWT Access Token không hợp lệ/hết hạn.',
  })
  @ApiResponse({
    status: 403,
    description:
      'Không phải vai trò EMPLOYER, thiếu quyền STUDENT_PROFILE_READ, hoặc doanh nghiệp chưa được phê duyệt APPROVED.',
  })
  @ApiResponse({
    status: 404,
    description:
      'Hồ sơ không tồn tại, đang ẩn hoặc không đủ điều kiện hiển thị.',
  })
  getDetail(
    @CurrentUser('id') actorId: string,
    @Param('studentId', new ParseUUIDPipe({ version: '4' })) studentId: string,
  ) {
    return this.studentService.getEmployerStudentProfile(actorId, studentId);
  }
}
