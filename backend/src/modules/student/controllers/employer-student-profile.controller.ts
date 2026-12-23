import { Controller, Get, HttpCode, HttpStatus, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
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

  // Endpoint xem hồ sơ nghề nghiệp sinh viên công khai (career profile) cho doanh nghiệp
  // Chỉ trả về sinh viên đang bật career_profile_visibility = true, tài khoản ACTIVE và trạng thái học vụ đủ điều kiện (MVP: ACTIVE)
  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Doanh nghiệp tra cứu hồ sơ nghề nghiệp sinh viên công khai',
    description:
      'Chỉ trả về sinh viên đang bật career_profile_visibility = true, tài khoản ACTIVE và trạng thái học vụ đủ điều kiện (MVP: ACTIVE). Doanh nghiệp gọi API bắt buộc phải ở trạng thái APPROVED. Loại bỏ hoàn toàn PII có cấu trúc (phone, email, address, dateOfBirth, gender, gpa, studentCode, citizenId, CV) và tự động che mờ PII lọt vào văn bản tự do (bio, mô tả kinh nghiệm/dự án).',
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
}
