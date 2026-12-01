//========================================================================================================
// Điều phối toàn bộ luồng đăng ký doanh nghiệp qua Public Interface của AuthService và CompanyService trong
// một Prisma.$transaction duy nhất, tuyệt đối không gọi trực tiếp bảng của bất kỳ module nào.
//========================================================================================================
import {
  Injectable,
  BadRequestException,
  Logger,
  InternalServerErrorException,
} from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { AuditLogService } from '../../../infrastructure/audit/audit-log.service';
import { AuthService } from './auth.service';
import { CompanyService } from '../../company/services/company.service';
import { RegisterCompanyDto } from '../dto/register-company.dto';

@Injectable()
export class ApplicationOrchestratorService {
  private readonly logger = new Logger(ApplicationOrchestratorService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: AuthService,
    private readonly companyService: CompanyService,
    private readonly auditLogService: AuditLogService,
  ) {}

  /**
   * Điều phối luồng Tự Đăng ký Doanh nghiệp (POST /api/v1/auth/register-company):
   * - Mở duy nhất 1 Database Transaction (ACID)
   * - Gọi Public Contract của Module 01 (AuthService) để tạo User + gán Role EMPLOYER
   * - Gọi Public Contract của Module 04 (CompanyService) để tạo Company (PENDING) + Initial Primary Contact
   * - Không truy vấn trực tiếp bảng chéo module
   */
  async registerCompany(dto: RegisterCompanyDto) {
    /// 1. Kiểm tra khớp mật khẩu xác nhận trước khi mở transaction
    if (dto.password !== dto.confirmPassword) {
      throw new BadRequestException({
        message: 'Mật khẩu xác nhận không khớp với mật khẩu.',
        errorCode: 'E03',
      });
    }

    const normalizedUserEmail = dto.email.trim().toLowerCase();
    const normalizedCompanyEmail = dto.companyEmail.trim().toLowerCase();

    // 2. Thực thi giao dịch nguyên tử (Atomicity): Rollback toàn bộ nếu bất kỳ bước nào lỗi
    const registrationResult = await this.prisma.$transaction(async (tx) => {
      // 2.1. Module 01: Tạo tài khoản User ACTIVE và gán vai trò EMPLOYER
      const createdUser =
        await this.authService.createUserWithRoleInTransaction(tx, {
          email: normalizedUserEmail,
          password: dto.password,
          roleCode: 'EMPLOYER',
          mustChangePassword: false,
        });

      // 2.2. Module 04: Tạo hồ sơ Company (PENDING) và liên kết Initial Primary Contact
      const { company, contact } =
        await this.companyService.createCompanyWithInitialContactInTransaction(
          tx,
          {
            userId: createdUser.id,
            company: {
              name: dto.name,
              taxCode: dto.taxCode,
              email: normalizedCompanyEmail,
              phone: dto.companyPhone,
              website: dto.website,
              address: dto.address,
              description: dto.description,
            },
            initialContact: {
              fullName: dto.fullName,
              email: normalizedUserEmail,
              phone: dto.representativePhone,
              position: dto.position,
            },
          },
        );

      return {
        user: createdUser,
        company,
        contact,
      };
    });

    // 3. Phát sự kiện ghi nhận Audit Log sau khi commit thành công (không lưu password/hash)
    try {
      await this.auditLogService.record({
        actorUserId: registrationResult.user.id,
        action: 'REGISTER_COMPANY',
        resourceType: 'COMPANY',
        resourceId: registrationResult.company.id,
        newValues: {
          companyName: registrationResult.company.name,
          taxCode: registrationResult.company.taxCode,
          verificationStatus: registrationResult.company.verificationStatus,
          relationshipStatus: registrationResult.company.relationshipStatus,
          primaryContactId: registrationResult.contact.id,
        },
      });
    } catch (error: unknown) {
      this.logger.warn(
        `Không thể ghi Audit Log REGISTER_COMPANY cho companyId=${registrationResult.company.id}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }

    // 4. Trả về kết quả chuẩn hóa
    return {
      statusCode: 201,
      message:
        'Đăng ký tài khoản doanh nghiệp thành công. Hồ sơ doanh nghiệp đang ở trạng thái chờ xét duyệt (PENDING).',
      data: {
        user: registrationResult.user,
        company: registrationResult.company,
        contact: registrationResult.contact,
      },
    };
  }
}
