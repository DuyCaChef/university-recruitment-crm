import {
    Body,
    Controller,
    Get,
    HttpCode,
    HttpStatus,
    Ip,
    Patch,
    Post,
} from '@nestjs/common';
import {
    ApiBearerAuth,
    ApiOperation,
    ApiResponse,
    ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../../../common/decorators/roles.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { CompanyService } from '../services/company.service';
import { UpdateCompanyProfileDto } from '../dto/update-company-profile.dto';

@ApiTags('Employer - Company Profile & Verification')
@ApiBearerAuth('JWT-auth')
@Controller('companies')
@Roles('EMPLOYER')
export class EmployerCompanyController {
    constructor(private readonly companyService: CompanyService) { }

    //================================================================================
    // Các ENDPOINT DÀNH CHO ROLE EMPLOYER
    //================================================================================
    @Get('me')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({
        summary:
            'Xem hồ sơ doanh nghiệp, trạng thái dẫn xuất và lịch sử xét duyệt (FR-CVR-02)',
    })
    @ApiResponse({
        status: 200,
        description: 'Lấy thông tin hồ sơ và trạng thái xác thực doanh nghiệp thành công.',
    })
    @ApiResponse({
        status: 403,
        description: 'Không phải vai trò EMPLOYER hoặc chưa liên kết doanh nghiệp.',
    })
    async getMyCompany(@CurrentUser('id') userId: string) {
        const data =
            await this.companyService.getMyCompanyProfileAndVerification(userId);

        return {
            statusCode: HttpStatus.OK,
            message: 'Lấy thông tin hồ sơ doanh nghiệp thành công.',
            data,
        };
    }

    @Patch('me')
    @HttpCode(HttpStatus.OK)
    @RequirePermissions('COMPANY_PROFILE_UPDATE')
    @ApiOperation({
        summary: 'Cập nhật thông tin hồ sơ ban đầu của doanh nghiệp (FR-CVR-03)',
        description:
            'Cho phép cập nhật khi doanh nghiệp chưa gửi yêu cầu xét duyệt hoặc đang bị REJECTED. Khóa chỉnh sửa khi đang có yêu cầu PENDING.',
    })
    @ApiResponse({
        status: 200,
        description: 'Cập nhật hồ sơ doanh nghiệp thành công.',
    })
    @ApiResponse({
        status: 409,
        description:
            'Hồ sơ đang chờ xét duyệt (không thể chỉnh sửa) hoặc trùng mã số thuế.',
    })
    async updateMyCompanyProfile(
        @CurrentUser('id') userId: string,
        @Body() dto: UpdateCompanyProfileDto,
        @Ip() ipAddress?: string,
    ) {
        const data = await this.companyService.updateMyCompanyProfile(
            { userId, ipAddress },
            dto,
        );

        return {
            statusCode: HttpStatus.OK,
            message: 'Cập nhật hồ sơ doanh nghiệp thành công.',
            data,
        };
    }

    @Post('me/verification-requests')
    @HttpCode(HttpStatus.CREATED)
    @RequirePermissions('COMPANY_VERIFY_REQUEST')
    @ApiOperation({
        summary:
            'Gửi (Submit) hoặc gửi lại (Resubmit) yêu cầu xét duyệt doanh nghiệp (FR-CVR-04 & FR-CVR-08)',
    })
    @ApiResponse({
        status: 201,
        description: 'Gửi yêu cầu xét duyệt doanh nghiệp thành công.',
    })
    @ApiResponse({
        status: 409,
        description:
            'Doanh nghiệp đã có yêu cầu đang chờ duyệt hoặc đang ở trạng thái APPROVED/SUSPENDED.',
    })
    @ApiResponse({
        status: 422,
        description: 'Hồ sơ doanh nghiệp chưa đủ thông tin tối thiểu để gửi xét duyệt.',
    })
    async submitVerificationRequest(
        @CurrentUser('id') userId: string,
        @Ip() ipAddress?: string,
    ) {
        const data =
            await this.companyService.submitOrResubmitVerificationRequest({
                userId,
                ipAddress,
            });

        return {
            statusCode: HttpStatus.CREATED,
            message: data.isResubmit
                ? 'Gửi lại yêu cầu xét duyệt doanh nghiệp thành công.'
                : 'Gửi yêu cầu xét duyệt doanh nghiệp thành công.',
            data,
        };
    }

    @Get('me/verification-requests')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({
        summary: 'Xem lịch sử các lần gửi yêu cầu xét duyệt doanh nghiệp (FR-CVR-02)',
    })
    async getMyVerificationRequests(@CurrentUser('id') userId: string) {
        const profile =
            await this.companyService.getMyCompanyProfileAndVerification(userId);

        return {
            statusCode: HttpStatus.OK,
            message: 'Lấy lịch sử xét duyệt doanh nghiệp thành công.',
            data: {
                companyId: profile.id,
                verificationStatus: profile.verificationStatus,
                displayVerificationState: profile.displayVerificationState,
                displayVerificationLabel: profile.displayVerificationLabel,
                verificationRequests: profile.verificationRequests,
            },
        };
    }
}