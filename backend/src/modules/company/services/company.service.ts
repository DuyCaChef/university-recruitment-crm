import {
  Injectable,
  ConflictException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  CompanyVerificationStatus,
  CompanyRelationshipStatus,
  VerificationRequestStatus,
} from '@prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { VerifyCompanyDto } from '../dto/verify-company.dto';

export interface CreateCompanyWithInitialContactInput {
  userId: string;
  company: {
    name: string;
    taxCode?: string;
    email: string;
    phone?: string;
    website?: string;
    address?: string;
    industry?: string;
    companySize?: string;
    description?: string;
  };
  initialContact: {
    fullName: string;
    email: string;
    phone?: string;
    position?: string;
  };
}

export interface VerifyCompanyContext {
  companyId: string;
  reviewerId: string;
  ipAddress?: string;
}

@Injectable()
export class CompanyService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Public Contract (Module 04):
   * Khởi tạo hồ sơ pháp nhân Doanh nghiệp ở trạng thái PENDING và liên kết Initial Primary Contact
   * bên trong một Database Transaction được điều phối từ bên ngoài.
   */
  async createCompanyWithInitialContactInTransaction(
    tx: Prisma.TransactionClient,
    input: CreateCompanyWithInitialContactInput,
  ) {
    const normalizedTaxCode = input.company.taxCode?.trim() || null;
    const normalizedCompanyEmail = input.company.email.trim().toLowerCase();
    const normalizedContactEmail = input.initialContact.email
      .trim()
      .toLowerCase();

    // 1. Kiểm tra trùng mã số thuế nếu doanh nghiệp có cung cấp
    if (normalizedTaxCode) {
      const existingCompany = await tx.company.findUnique({
        where: { taxCode: normalizedTaxCode },
        select: { id: true },
      });

      if (existingCompany) {
        throw new ConflictException({
          message:
            'Mã số thuế này đã được đăng ký bởi một doanh nghiệp khác trong hệ thống.',
          errorCode: 'E02',
        });
      }
    }

    try {
      // 2. Tạo bản ghi Company ở trạng thái mặc định PENDING & quan hệ NEW
      const createdCompany = await tx.company.create({
        data: {
          name: input.company.name.trim(),
          taxCode: normalizedTaxCode,
          email: normalizedCompanyEmail,
          phone: input.company.phone?.trim() || null,
          website: input.company.website?.trim() || null,
          address: input.company.address?.trim() || null,
          industry: input.company.industry?.trim() || null,
          companySize: input.company.companySize?.trim() || null,
          description: input.company.description?.trim() || null,
          verificationStatus: CompanyVerificationStatus.PENDING,
          relationshipStatus: CompanyRelationshipStatus.NEW,
        },
        select: {
          id: true,
          name: true,
          taxCode: true,
          email: true,
          phone: true,
          website: true,
          address: true,
          industry: true,
          companySize: true,
          description: true,
          verificationStatus: true,
          relationshipStatus: true,
          createdAt: true,
        },
      });

      // 3. Tạo liên kết người đại diện chính ban đầu (Initial Primary Contact) gắn với User EMPLOYER
      const createdContact = await tx.companyContact.create({
        data: {
          companyId: createdCompany.id,
          userId: input.userId,
          fullName: input.initialContact.fullName.trim(),
          email: normalizedContactEmail,
          phone: input.initialContact.phone?.trim() || null,
          position: input.initialContact.position?.trim() || null,
          isPrimary: true,
          isActive: true,
        },
        select: {
          id: true,
          companyId: true,
          userId: true,
          fullName: true,
          email: true,
          phone: true,
          position: true,
          isPrimary: true,
          isActive: true,
          createdAt: true,
        },
      });

      return {
        company: createdCompany,
        contact: createdContact,
      };
    } catch (error: unknown) {
      // Bắt lỗi race condition vi phạm ràng buộc UNIQUE trên tax_code hoặc user_id
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException({
          message:
            'Mã số thuế hoặc tài khoản đại diện đã tồn tại trong danh bạ doanh nghiệp.',
          errorCode: 'E02',
        });
      }
      throw error;
    }
  }

  /**
   * Public Contract (Module 04 - TASK-S2-13):
   * Career Center phê duyệt (APPROVED) hoặc từ chối (REJECTED) hồ sơ doanh nghiệp.
   * - Đảm bảo atomic transaction giữa `companies`, `company_verification_requests` và `activity_logs`.
   * - Chống xung đột đồng thời (optimistic conditional update) khi 2 cán bộ xử lý cùng lúc.
   */
  async verifyCompany(context: VerifyCompanyContext, dto: VerifyCompanyDto) {
    const { companyId, reviewerId, ipAddress } = context;

    // 1. Phòng vệ lớp thứ hai: Bắt buộc có lý do khi từ chối
    const normalizedReason =
      dto.status === 'REJECTED' ? dto.rejection_reason?.trim() || '' : null;

    if (dto.status === 'REJECTED' && !normalizedReason) {
      throw new BadRequestException(
        'Bắt buộc nhập lý do từ chối (rejection_reason) khi từ chối xét duyệt doanh nghiệp.',
      );
    }
    // 2. Kiểm tra sự tồn tại và trạng thái hiện tại của doanh nghiệp
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: {
        id: true,
        name: true,
        taxCode: true,
        email: true,
        verificationStatus: true,
        relationshipStatus: true,
        updatedAt: true,
        contacts: {
          where: {
            userId: { not: null },
            isActive: true,
          },
          orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
          take: 1,
          select: {
            userId: true,
            fullName: true,
            email: true,
          },
        },
        verificationRequests: {
          where: {
            status: VerificationRequestStatus.PENDING,
          },
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: {
            id: true,
            submittedBy: true,
            status: true,
            createdAt: true,
          },
        },
      },
    });

    if (!company) {
      throw new NotFoundException(
        `Không tìm thấy doanh nghiệp với mã định danh ${companyId}.`,
      );
    }

    if (company.verificationStatus !== CompanyVerificationStatus.PENDING) {
      throw new ConflictException(
        `Không thể xét duyệt doanh nghiệp đang ở trạng thái ${company.verificationStatus}. Chỉ hỗ trợ xét duyệt hồ sơ ở trạng thái PENDING.`,
      );
    }

    const targetCompanyStatus =
      dto.status === 'APPROVED'
        ? CompanyVerificationStatus.APPROVED
        : CompanyVerificationStatus.REJECTED;

    const targetRequestStatus =
      dto.status === 'APPROVED'
        ? VerificationRequestStatus.APPROVED
        : VerificationRequestStatus.REJECTED;

    const now = new Date();
    const pendingRequest = company.verificationRequests[0] ?? null;
    const primaryOwnerUserId = company.contacts[0]?.userId ?? null;

    // 3. Thực thi Database Transaction nguyên tử
    const result = await this.prisma.$transaction(async (tx) => {
      // 3a. Cập nhật có điều kiện trên bảng `companies` để chống race condition
      const companyUpdateResult = await tx.company.updateMany({
        where: {
          id: company.id,
          verificationStatus: CompanyVerificationStatus.PENDING,
        },
        data: {
          verificationStatus: targetCompanyStatus,
        },
      });

      if (companyUpdateResult.count === 0) {
        throw new ConflictException(
          'Hồ sơ doanh nghiệp này vừa được xử lý bởi một cán bộ Career Center khác.',
        );
      }

      // 3b. Đồng bộ bản ghi lịch sử xét duyệt `company_verification_requests`
      let verificationRequestRecord: {
        id: string;
        status: VerificationRequestStatus;
        reason: string | null;
        reviewedBy: string | null;
        reviewedAt: Date | null;
        createdAt: Date;
      };

      if (pendingRequest) {
        const requestUpdateResult =
          await tx.companyVerificationRequest.updateMany({
            where: {
              id: pendingRequest.id,
              status: VerificationRequestStatus.PENDING,
            },
            data: {
              status: targetRequestStatus,
              reason: normalizedReason,
              reviewedBy: reviewerId,
              reviewedAt: now,
            },
          });

        if (requestUpdateResult.count === 0) {
          throw new ConflictException(
            'Yêu cầu xét duyệt của doanh nghiệp đã được xử lý trước đó.',
          );
        }

        verificationRequestRecord =
          await tx.companyVerificationRequest.findUniqueOrThrow({
            where: { id: pendingRequest.id },
            select: {
              id: true,
              status: true,
              reason: true,
              reviewedBy: true,
              reviewedAt: true,
              createdAt: true,
            },
          });
      } else {
        // Trường hợp doanh nghiệp đang PENDING ngay sau khi đăng ký (chưa có request PENDING tách rời)
        verificationRequestRecord = await tx.companyVerificationRequest.create({
          data: {
            companyId: company.id,
            submittedBy: primaryOwnerUserId ?? reviewerId,
            status: targetRequestStatus,
            reason: normalizedReason,
            reviewedBy: reviewerId,
            reviewedAt: now,
          },
          select: {
            id: true,
            status: true,
            reason: true,
            reviewedBy: true,
            reviewedAt: true,
            createdAt: true,
          },
        });
      }

      // 3c. Ghi nhận nhật ký kiểm toán vào `activity_logs` (Module 15)
      await tx.activityLog.create({
        data: {
          actorUserId: reviewerId,
          action:
            dto.status === 'APPROVED' ? 'APPROVE_COMPANY' : 'REJECT_COMPANY',
          resourceType: 'COMPANY',
          resourceId: company.id,
          oldValues: {
            verificationStatus: CompanyVerificationStatus.PENDING,
          },
          newValues: {
            verificationStatus: targetCompanyStatus,
            ...(normalizedReason ? { rejection_reason: normalizedReason } : {}),
            reviewedBy: reviewerId,
            reviewedAt: now.toISOString(),
          },
          ipAddress: ipAddress ? ipAddress.slice(0, 45) : null,
        },
      });

      const updatedCompany = await tx.company.findUniqueOrThrow({
        where: { id: company.id },
        select: {
          id: true,
          name: true,
          taxCode: true,
          email: true,
          verificationStatus: true,
          relationshipStatus: true,
          updatedAt: true,
        },
      });

      return {
        company: updatedCompany,
        verificationRequest: verificationRequestRecord,
      };
    });

    // TODO(Module 12 - Notification): Sau khi triển khai NotificationModule,
    // phát sự kiện COMPANY_APPROVED hoặc COMPANY_REJECTED tới `primaryOwnerUserId`
    // kèm `normalizedReason` nếu bị từ chối.

    return {
      ...result.company,
      rejection_reason: result.verificationRequest.reason,
      verificationRequest: result.verificationRequest,
    };
  }

  /**
   * Public Policy Contract (Module 04 - FR-CVR-09):
   * Kiểm tra doanh nghiệp đã được duyệt APPROVED hay chưa (dùng cho Module 06 Job).
   */
  async canCompanyRecruit(companyId: string): Promise<boolean> {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: { verificationStatus: true },
    });
    return company?.verificationStatus === CompanyVerificationStatus.APPROVED;
  }
}
