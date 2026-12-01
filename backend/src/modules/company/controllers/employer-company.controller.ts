import {
    Body,
    Controller,
    Get,
    HttpCode,
    HttpStatus,
    Ip,
    Patch,
    Post,
    UploadedFile,
    UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
    ApiBearerAuth,
    ApiBody,
    ApiConsumes,
    ApiOperation,
    ApiResponse,
    ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../../../common/decorators/roles.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { CompanyService } from '../services/company.service';
import { UpdateCompanyProfileDto } from '../dto/update-company-profile.dto';
import {
    CompanyLogoValidationPipe,
    MAX_COMPANY_LOGO_SIZE,
} from '../pipes/company-logo-validation.pipe';

@ApiTags('Employer - Company Profile & Verification')
@ApiBearerAuth('JWT-auth')
@Controller('companies')
@Roles('EMPLOYER')
export class EmployerCompanyController {
    constructor(private readonly companyService: CompanyService) { }

    @Get('me')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({
        summary:
            'Xem hồ sơ doanh nghiệp, trạng thái dẫn xuất và lịch sử xét duyệt (FR-CVR-02)',
    })
    @ApiResponse({
        status: 200,
        description:
            'Lấy thông tin hồ sơ và trạng thái xác thực doanh nghiệp thành công.',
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
            'Chỉ cho phép cập nhật khi doanh nghiệp chưa gửi yêu cầu xét duyệt (PENDING chưa submit) hoặc đang bị REJECTED. Khóa chỉnh sửa khi đang có yêu cầu PENDING, đã APPROVED hoặc SUSPENDED.',
    })
    @ApiResponse({
        status: 200,
        description: 'Cập nhật hồ sơ doanh nghiệp thành công.',
    })
    @ApiResponse({
        status: 400,
        description: 'Dữ liệu đầu vào hoặc logoFileId không hợp lệ.',
    })
    @ApiResponse({
        status: 403,
        description: 'Không có quyền cập nhật hoặc logoFileId không thuộc quyền sở hữu.',
    })
    @ApiResponse({
        status: 409,
        description:
            'Hồ sơ không ở trạng thái cho phép chỉnh sửa (đang chờ duyệt/đã xác minh/tạm ngưng) hoặc trùng mã số thuế.',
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

    @Post('me/logo')
    @HttpCode(HttpStatus.OK)
    @RequirePermissions('COMPANY_PROFILE_UPDATE')
    @UseInterceptors(
        FileInterceptor('file', {
            // Cho phép luồng vượt nhẹ qua 5MB để CompanyLogoValidationPipe trả 400 nhất quán,
            // đồng thời chặn stream quá lớn (> 10MB) bảo vệ bộ nhớ máy chủ (413).
            limits: { fileSize: MAX_COMPANY_LOGO_SIZE * 2 },
        }),
    )
    @ApiConsumes('multipart/form-data')
    @ApiOperation({
        summary: 'Tải lên logo doanh nghiệp (PNG, JPG, WEBP <= 5MB) (FR-CVR-03)',
        description:
            'Kiểm tra định dạng ảnh thực tế (Magic Bytes), lưu tệp vào MinIO bucket private agu-crm-storage/logos/ và trả về Presigned URL.',
    })
    @ApiBody({
        schema: {
            type: 'object',
            required: ['file'],
            properties: {
                file: {
                    type: 'string',
                    format: 'binary',
                    description: 'Tệp ảnh logo định dạng PNG, JPG hoặc WEBP (tối đa 5MB)',
                },
            },
        },
    })
    @ApiResponse({
        status: 200,
        description: 'Cập nhật logo doanh nghiệp thành công.',
    })
    @ApiResponse({
        status: 400,
        description: 'Tệp không phải ảnh hợp lệ hoặc dung lượng vượt quá 5MB.',
    })
    @ApiResponse({
        status: 409,
        description:
            'Hồ sơ không ở trạng thái cho phép chỉnh sửa (đang chờ duyệt, đã xác minh hoặc tạm ngưng).',
    })
    @ApiResponse({
        status: 413,
        description: 'Tệp tải lên vượt quá giới hạn truyền tải tối đa của máy chủ.',
    })
    async uploadCompanyLogo(
        @CurrentUser('id') userId: string,
        @UploadedFile(new CompanyLogoValidationPipe()) file: Express.Multer.File,
        @Ip() ipAddress?: string,
    ) {
        const data = await this.companyService.uploadCompanyLogo(
            { userId, ipAddress },
            file,
        );

        return {
            statusCode: HttpStatus.OK,
            message: 'Cập nhật logo doanh nghiệp thành công.',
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