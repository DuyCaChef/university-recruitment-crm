import {
    Body,
    Controller,
    Delete,
    Get,
    HttpCode,
    HttpStatus,
    Ip,
    Param,
    ParseUUIDPipe,
    Patch,
    Post,
    Query,
    UploadedFile,
    UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
    ApiBearerAuth,
    ApiBody,
    ApiConsumes,
    ApiOperation,
    ApiParam,
    ApiResponse,
    ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../../../common/decorators/roles.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { CompanyService } from '../services/company.service';
import { UpdateCompanyProfileDto } from '../dto/update-company-profile.dto';
import { CreateCompanyContactDto } from '../dto/create-company-contact.dto';
import { UpdateCompanyContactDto } from '../dto/update-company-contact.dto';
import { QueryCompanyContactsDto } from '../dto/query-company-contacts.dto';
import {
    CompanyLogoValidationPipe,
    MAX_COMPANY_LOGO_SIZE,
} from '../pipes/company-logo-validation.pipe';

@ApiTags('Employer - Company Profile, Verification & Contacts')
@ApiBearerAuth('JWT-auth')
@Controller('companies')
@Roles('EMPLOYER')
export class EmployerCompanyController {
    constructor(private readonly companyService: CompanyService) { }

    // ===========================================================================
    // 1. QUẢN LÝ HỒ SƠ PHÁP NHÂN & XÉT DUYỆT DOANH NGHIỆP (EMPLOYER)
    // ===========================================================================

    // Endpoint xem hồ sơ doanh nghiệp, trạng thái dẫn xuất và lịch sử xét duyệt
    @Get('me')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({
        summary:
            'Xem hồ sơ doanh nghiệp, trạng thái dẫn xuất và lịch sử xét duyệt',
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

    // Endpoint cập nhật thông tin hồ sơ của doanh nghiệp (trước khi gửi duyệt, sau khi bị từ chối hoặc sau khi đã APPROVED)
    @HttpCode(HttpStatus.OK)
    @RequirePermissions('COMPANY_PROFILE_UPDATE')
    @ApiOperation({
        summary: 'Cập nhật thông tin hồ sơ của doanh nghiệp',
        description:
            'Cho phép cập nhật khi doanh nghiệp chưa gửi yêu cầu xét duyệt (PENDING chưa submit), bị REJECTED hoặc đã APPROVED (giữ nguyên APPROVED, khóa thay đổi taxCode). Chặn chỉnh sửa khi đang có yêu cầu PENDING hoặc SUSPENDED.',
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
        description:
            'Không có quyền cập nhật, tệp logo không thuộc quyền sở hữu, hoặc cố tình thay đổi mã số thuế (taxCode) sau khi đã APPROVED.',
    })
    @ApiResponse({
        status: 409,
        description:
            'Hồ sơ đang chờ Career Center thẩm định, đang tạm ngưng (SUSPENDED), hoặc trùng mã số thuế.',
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

    // Endpoint tải lên logo doanh nghiệp lên MinIO (PNG, JPG, WEBP tối đa 5MB)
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
        summary: 'Tải lên logo doanh nghiệp (PNG, JPG, WEBP <= 5MB)',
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
            'Hồ sơ đang chờ Career Center thẩm định hoặc đang tạm ngưng (SUSPENDED), không thể cập nhật logo.',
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

    // Endpoint gửi (Submit) hoặc gửi lại (Resubmit) yêu cầu xét duyệt doanh nghiệp tới Career Center
    @Post('me/verification-requests')
    @HttpCode(HttpStatus.CREATED)
    @RequirePermissions('COMPANY_VERIFY_REQUEST')
    @ApiOperation({
        summary:
            'Gửi (Submit) hoặc gửi lại (Resubmit) yêu cầu xét duyệt doanh nghiệp',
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
        description:
            'Hồ sơ doanh nghiệp chưa đủ thông tin tối thiểu để gửi xét duyệt.',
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

    // Endpoint xem lịch sử các lần gửi yêu cầu xét duyệt của doanh nghiệp
    @Get('me/verification-requests')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({
        summary: 'Xem lịch sử các lần gửi yêu cầu xét duyệt doanh nghiệp',
    })
    @ApiResponse({
        status: 200,
        description: 'Lấy lịch sử xét duyệt doanh nghiệp thành công.',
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

    // ===========================================================================
    // 2. QUẢN LÝ DANH BẠ NGƯỜI LIÊN HỆ DOANH NGHIỆP (CRM CONTACTS)
    // ===========================================================================

    // Endpoint xem danh sách người liên hệ thuộc doanh nghiệp của mình (phân trang, tìm kiếm & lọc trạng thái)
    @Get('me/contacts')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({
        summary: 'Xem danh sách người liên hệ thuộc doanh nghiệp của mình',
        description:
            'Mặc định hiển thị các người liên hệ đang hoạt động (status=ACTIVE), sắp xếp ưu tiên Primary Contact lên đầu.',
    })
    @ApiResponse({
        status: 200,
        description: 'Lấy danh sách người liên hệ doanh nghiệp thành công.',
    })
    async getMyCompanyContacts(
        @CurrentUser('id') userId: string,
        @Query() query: QueryCompanyContactsDto,
    ) {
        const data = await this.companyService.getMyCompanyContacts(userId, query);

        return {
            statusCode: HttpStatus.OK,
            message: 'Lấy danh sách người liên hệ doanh nghiệp thành công.',
            data,
        };
    }

    // Endpoint xem chi tiết một người liên hệ thuộc doanh nghiệp của mình
    @Get('me/contacts/:contactId')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({
        summary: 'Xem chi tiết một người liên hệ thuộc doanh nghiệp của mình',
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
        description: 'Không tìm thấy người liên hệ trong danh bạ của doanh nghiệp.',
    })
    async getMyCompanyContactDetail(
        @CurrentUser('id') userId: string,
        @Param('contactId', new ParseUUIDPipe({ version: '4' })) contactId: string,
    ) {
        const data = await this.companyService.getMyCompanyContactDetail(
            userId,
            contactId,
        );

        return {
            statusCode: HttpStatus.OK,
            message: 'Lấy thông tin chi tiết người liên hệ thành công.',
            data,
        };
    }

    // Endpoint thêm mới người liên hệ vào danh bạ doanh nghiệp
    @Post('me/contacts')
    @HttpCode(HttpStatus.CREATED)
    @RequirePermissions('COMPANY_PROFILE_UPDATE')
    @ApiOperation({
        summary: 'Thêm mới người liên hệ vào danh bạ doanh nghiệp',
        description:
            'Tạo hồ sơ liên hệ CRM (không tự tạo tài khoản đăng nhập). Nếu chọn isPrimary = true, người liên hệ chính cũ tự động chuyển thành false trong cùng transaction.',
    })
    @ApiResponse({
        status: 201,
        description: 'Thêm người liên hệ doanh nghiệp thành công.',
    })
    @ApiResponse({
        status: 400,
        description: 'Dữ liệu đầu vào không hợp lệ.',
    })
    @ApiResponse({
        status: 409,
        description: 'Xung đột đồng thời khi thiết lập Primary Contact.',
    })
    async createMyCompanyContact(
        @CurrentUser('id') userId: string,
        @Body() dto: CreateCompanyContactDto,
        @Ip() ipAddress?: string,
    ) {
        const data = await this.companyService.createMyCompanyContact(
            { userId, ipAddress },
            dto,
        );

        return {
            statusCode: HttpStatus.CREATED,
            message: 'Thêm người liên hệ doanh nghiệp thành công.',
            data,
        };
    }

    // Endpoint cập nhật thông tin người liên hệ thuộc doanh nghiệp
    @Patch('me/contacts/:contactId')
    @HttpCode(HttpStatus.OK)
    @RequirePermissions('COMPANY_PROFILE_UPDATE')
    @ApiOperation({
        summary: 'Cập nhật thông tin người liên hệ thuộc doanh nghiệp',
        description:
            'Cập nhật thông tin liên hệ. Nếu truyền isPrimary = true, người liên hệ chính cũ tự động chuyển thành false.',
    })
    @ApiParam({
        name: 'contactId',
        description: 'Mã định danh UUID của người liên hệ',
    })
    @ApiResponse({
        status: 200,
        description: 'Cập nhật người liên hệ doanh nghiệp thành công.',
    })
    @ApiResponse({
        status: 400,
        description:
            'Dữ liệu không hợp lệ, contact đã ngừng hoạt động, hoặc cố tình bỏ trạng thái Primary trực tiếp.',
    })
    @ApiResponse({
        status: 404,
        description: 'Không tìm thấy người liên hệ trong danh bạ của doanh nghiệp.',
    })
    async updateMyCompanyContact(
        @CurrentUser('id') userId: string,
        @Param('contactId', new ParseUUIDPipe({ version: '4' })) contactId: string,
        @Body() dto: UpdateCompanyContactDto,
        @Ip() ipAddress?: string,
    ) {
        const data = await this.companyService.updateMyCompanyContact(
            { userId, ipAddress },
            contactId,
            dto,
        );

        return {
            statusCode: HttpStatus.OK,
            message: 'Cập nhật người liên hệ doanh nghiệp thành công.',
            data,
        };
    }

    // Endpoint chỉ định người liên hệ làm Primary Contact chính thức
    @Patch('me/contacts/:contactId/set-primary')
    @HttpCode(HttpStatus.OK)
    @RequirePermissions('COMPANY_PROFILE_UPDATE')
    @ApiOperation({
        summary: 'Đặt người liên hệ làm Primary Contact chính thức',
        description:
            'Chỉ định người liên hệ được chọn làm Primary Contact duy nhất; người liên hệ chính trước đó tự động chuyển thành isPrimary = false trong cùng transaction.',
    })
    @ApiParam({
        name: 'contactId',
        description: 'Mã định danh UUID của người liên hệ cần đặt làm Primary',
    })
    @ApiResponse({
        status: 200,
        description: 'Thiết lập người liên hệ chính thành công.',
    })
    @ApiResponse({
        status: 400,
        description: 'Không thể đặt người liên hệ đã ngừng hoạt động làm Primary.',
    })
    @ApiResponse({
        status: 404,
        description: 'Không tìm thấy người liên hệ trong danh bạ của doanh nghiệp.',
    })
    async setPrimaryCompanyContact(
        @CurrentUser('id') userId: string,
        @Param('contactId', new ParseUUIDPipe({ version: '4' })) contactId: string,
        @Ip() ipAddress?: string,
    ) {
        const data = await this.companyService.setPrimaryCompanyContact(
            { userId, ipAddress },
            contactId,
        );

        return {
            statusCode: HttpStatus.OK,
            message: 'Thiết lập người liên hệ chính thành công.',
            data,
        };
    }

    // Endpoint vô hiệu hóa mềm người liên hệ (chuyển isActive = false, bảo toàn lịch sử CRM)
    @Delete('me/contacts/:contactId')
    @HttpCode(HttpStatus.OK)
    @RequirePermissions('COMPANY_PROFILE_UPDATE')
    @ApiOperation({
        summary: 'Vô hiệu hóa người liên hệ (Soft Deactivate)',
        description:
            'Chuyển trạng thái người liên hệ sang isActive = false để bảo toàn lịch sử CRM và không xóa tài khoản đăng nhập liên kết. Chặn vô hiệu hóa Primary Contact.',
    })
    @ApiParam({
        name: 'contactId',
        description: 'Mã định danh UUID của người liên hệ cần vô hiệu hóa',
    })
    @ApiResponse({
        status: 200,
        description: 'Vô hiệu hóa người liên hệ thành công.',
    })
    @ApiResponse({
        status: 400,
        description:
            'Không thể vô hiệu hóa Primary Contact hiện tại hoặc chính tài khoản đang đăng nhập.',
    })
    @ApiResponse({
        status: 404,
        description: 'Không tìm thấy người liên hệ trong danh bạ của doanh nghiệp.',
    })
    async deactivateMyCompanyContact(
        @CurrentUser('id') userId: string,
        @Param('contactId', new ParseUUIDPipe({ version: '4' })) contactId: string,
        @Ip() ipAddress?: string,
    ) {
        const data = await this.companyService.deactivateMyCompanyContact(
            { userId, ipAddress },
            contactId,
        );

        return {
            statusCode: HttpStatus.OK,
            message: 'Vô hiệu hóa người liên hệ thành công.',
            data,
        };
    }
}