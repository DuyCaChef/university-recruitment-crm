import {
  Injectable,
  ConflictException,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  Prisma,
  CompanyVerificationStatus,
  CompanyRelationshipStatus,
  VerificationRequestStatus,
} from '@prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { VerifyCompanyDto } from '../dto/verify-company.dto';
import { UpdateCompanyProfileDto } from '../dto/update-company-profile.dto';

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

export interface EmployerActionContext {
  userId: string;
  ipAddress?: string;
}

export type DerivedVerificationDisplayState =
  | 'NOT_SUBMITTED'
  | 'PENDING_REVIEW'
  | 'REJECTED'
  | 'APPROVED'
  | 'SUSPENDED';

const DERIVED_VERIFICATION_LABELS: Record<
  DerivedVerificationDisplayState,
  string
> = {
  NOT_SUBMITTED: 'Chưa gửi xét duyệt',
  PENDING_REVIEW: 'Đang chờ duyệt',
  REJECTED: 'Bị từ chối — cần chỉnh sửa',
  APPROVED: 'Đã xác minh',
  SUSPENDED: 'Tạm ngưng',
};

@Injectable()
export class CompanyService {
  constructor(private readonly prisma: PrismaService) { }

  /**
   * Helper nội bộ: Xác định Company thuộc quyền sở hữu của Employer hiện tại (Ownership Check).
   */
  private async resolveOwnedCompanyOrThrow(userId: string) {
    const contact = await this.prisma.companyContact.findFirst({
      where: {
        userId,
        isActive: true,
      },
      select: {
        id: true,
        companyId: true,
        isPrimary: true,
        company: {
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
            logoFileId: true,
            verificationStatus: true,
            relationshipStatus: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
    });

    if (!contact || !contact.company) {
      throw new ForbiddenException(
        'Tài khoản của bạn chưa được liên kết với hồ sơ doanh nghiệp hợp lệ.',
      );
    }

    return contact.company;
  }

  /**
   * Helper nội bộ: Suy diễn trạng thái hiển thị dẫn xuất theo SRS Module 04 (Mục 4.4).
   */
  private computeDerivedDisplayState(
    verificationStatus: CompanyVerificationStatus,
    hasPendingRequest: boolean,
  ): {
    displayVerificationState: DerivedVerificationDisplayState;
    displayVerificationLabel: string;
  } {
    let displayVerificationState: DerivedVerificationDisplayState;

    if (verificationStatus === CompanyVerificationStatus.PENDING) {
      displayVerificationState = hasPendingRequest
        ? 'PENDING_REVIEW'
        : 'NOT_SUBMITTED';
    } else if (verificationStatus === CompanyVerificationStatus.REJECTED) {
      displayVerificationState = 'REJECTED';
    } else if (verificationStatus === CompanyVerificationStatus.APPROVED) {
      displayVerificationState = 'APPROVED';
    } else {
      displayVerificationState = 'SUSPENDED';
    }

    return {
      displayVerificationState,
      displayVerificationLabel:
        DERIVED_VERIFICATION_LABELS[displayVerificationState],
    };
  }

  /**
   * Public Contract (Module 04 - TASK-S2-12):
   * Khởi tạo hồ sơ pháp nhân Doanh nghiệp ở trạng thái PENDING (chưa tạo VerificationRequest)
   * và liên kết Initial Primary Contact bên trong Database Transaction của Orchestrator.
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
   * FR-CVR-02: Employer xem hồ sơ doanh nghiệp, trạng thái dẫn xuất và lịch sử xét duyệt.
   */
  async getMyCompanyProfileAndVerification(userId: string) {
    const company = await this.resolveOwnedCompanyOrThrow(userId);

    const verificationRequests =
      await this.prisma.companyVerificationRequest.findMany({
        where: { companyId: company.id },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          status: true,
          reason: true,
          reviewedBy: true,
          reviewedAt: true,
          createdAt: true,
        },
      });

    const hasPendingRequest = verificationRequests.some(
      (req) => req.status === VerificationRequestStatus.PENDING,
    );

    const latestRejectedRequest =
      verificationRequests.find(
        (req) => req.status === VerificationRequestStatus.REJECTED,
      ) ?? null;

    const { displayVerificationState, displayVerificationLabel } =
      this.computeDerivedDisplayState(
        company.verificationStatus,
        hasPendingRequest,
      );

    const canSubmit =
      (company.verificationStatus === CompanyVerificationStatus.PENDING &&
        !hasPendingRequest) ||
      company.verificationStatus === CompanyVerificationStatus.REJECTED;

    const canEditProfile =
      (company.verificationStatus === CompanyVerificationStatus.PENDING &&
        !hasPendingRequest) ||
      company.verificationStatus === CompanyVerificationStatus.REJECTED;

    return {
      ...company,
      displayVerificationState,
      displayVerificationLabel,
      latestRejectionReason:
        company.verificationStatus === CompanyVerificationStatus.REJECTED
          ? (latestRejectedRequest?.reason ?? null)
          : null,
      canSubmit,
      canEditProfile,
      verificationRequests: verificationRequests.map((req) => ({
        id: req.id,
        status: req.status,
        reason: req.reason,
        reviewedBy: req.reviewedBy ? 'Career Center' : null,
        reviewedAt: req.reviewedAt,
        createdAt: req.createdAt,
      })),
    };
  }

  /**
   * FR-CVR-03: Employer chỉnh sửa hồ sơ ban đầu trước khi gửi duyệt hoặc sau khi bị REJECTED.
   * - Khóa chỉnh sửa khi đang có request PENDING (OQ-03).
   */
  async updateMyCompanyProfile(
    context: EmployerActionContext,
    dto: UpdateCompanyProfileDto,
  ) {
    const company = await this.resolveOwnedCompanyOrThrow(context.userId);

    if (company.verificationStatus === CompanyVerificationStatus.SUSPENDED) {
      throw new ConflictException(
        'Hồ sơ doanh nghiệp đang tạm ngưng hoạt động, không thể chỉnh sửa.',
      );
    }

    if (company.verificationStatus === CompanyVerificationStatus.PENDING) {
      const activePendingRequest =
        await this.prisma.companyVerificationRequest.findFirst({
          where: {
            companyId: company.id,
            status: VerificationRequestStatus.PENDING,
          },
          select: { id: true },
        });

      if (activePendingRequest) {
        throw new ConflictException(
          'Hồ sơ đang trong quá trình Career Center thẩm định, không thể chỉnh sửa cho đến khi có kết quả xét duyệt.',
        );
      }
    }

    if (dto.taxCode !== undefined && dto.taxCode !== null) {
      const duplicateTaxCode = await this.prisma.company.findFirst({
        where: {
          taxCode: dto.taxCode,
          id: { not: company.id },
        },
        select: { id: true },
      });

      if (duplicateTaxCode) {
        throw new ConflictException({
          message:
            'Mã số thuế này đã được đăng ký bởi một doanh nghiệp khác trong hệ thống.',
          errorCode: 'E02',
        });
      }
    }

    if (dto.logoFileId !== undefined && dto.logoFileId !== null) {
      const logoFile = await this.prisma.file.findUnique({
        where: { id: dto.logoFileId },
        select: { id: true },
      });

      if (!logoFile) {
        throw new BadRequestException(
          'Tệp logo (logoFileId) không tồn tại trong hệ thống lưu trữ.',
        );
      }
    }

    try {
      await this.prisma.company.update({
        where: { id: company.id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(dto.taxCode !== undefined ? { taxCode: dto.taxCode } : {}),
          ...(dto.email !== undefined
            ? { email: dto.email.toLowerCase() }
            : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
          ...(dto.website !== undefined ? { website: dto.website } : {}),
          ...(dto.address !== undefined ? { address: dto.address } : {}),
          ...(dto.industry !== undefined ? { industry: dto.industry } : {}),
          ...(dto.companySize !== undefined
            ? { companySize: dto.companySize }
            : {}),
          ...(dto.description !== undefined
            ? { description: dto.description }
            : {}),
          ...(dto.logoFileId !== undefined
            ? { logoFileId: dto.logoFileId }
            : {}),
        },
      });
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException({
          message:
            'Mã số thuế này đã được đăng ký bởi một doanh nghiệp khác trong hệ thống.',
          errorCode: 'E02',
        });
      }
      throw error;
    }

    return this.getMyCompanyProfileAndVerification(context.userId);
  }

  /**
   * FR-CVR-04 (Submit) & FR-CVR-08 (Resubmit):
   * Employer gửi yêu cầu xét duyệt hồ sơ doanh nghiệp tới Career Center.
   * - Kiểm tra điều kiện hồ sơ tối thiểu (422 Unprocessable Entity).
   * - Khóa dòng Company (SELECT ... FOR UPDATE) trong transaction để ngăn tạo trùng request PENDING.
   * - Nếu đang REJECTED: tạo request mới PENDING (giữ nguyên lịch sử cũ) và chuyển Company về PENDING.
   */
  async submitOrResubmitVerificationRequest(context: EmployerActionContext) {
    const ownedCompany = await this.resolveOwnedCompanyOrThrow(context.userId);

    // 1. Kiểm tra điều kiện trạng thái trước khi mở transaction
    if (
      ownedCompany.verificationStatus !== CompanyVerificationStatus.PENDING &&
      ownedCompany.verificationStatus !== CompanyVerificationStatus.REJECTED
    ) {
      throw new ConflictException(
        `Không thể gửi yêu cầu xét duyệt khi doanh nghiệp đang ở trạng thái ${ownedCompany.verificationStatus}.`,
      );
    }

    // 2. Kiểm tra điều kiện hồ sơ tối thiểu (SRS Mục 5.4.1)
    const hasValidName = Boolean(ownedCompany.name?.trim());
    const hasValidEmail = Boolean(ownedCompany.email?.trim());

    if (!hasValidName || !hasValidEmail) {
      throw new UnprocessableEntityException(
        'Hồ sơ doanh nghiệp chưa đầy đủ thông tin tối thiểu (tên doanh nghiệp và email liên hệ) để gửi xét duyệt.',
      );
    }

    // 3. Thực thi Transaction với Row-level Lock trên `companies`
    const result = await this.prisma.$transaction(async (tx) => {
      // Khóa bản ghi Company để chặn 2 request Submit đồng thời tạo trùng request PENDING
      await tx.$queryRaw`SELECT id FROM public.companies WHERE id = ${ownedCompany.id}::uuid FOR UPDATE`;

      const currentCompany = await tx.company.findUniqueOrThrow({
        where: { id: ownedCompany.id },
        select: {
          id: true,
          name: true,
          email: true,
          verificationStatus: true,
        },
      });

      if (
        currentCompany.verificationStatus !==
        CompanyVerificationStatus.PENDING &&
        currentCompany.verificationStatus !==
        CompanyVerificationStatus.REJECTED
      ) {
        throw new ConflictException(
          `Không thể gửi yêu cầu xét duyệt khi doanh nghiệp đang ở trạng thái ${currentCompany.verificationStatus}.`,
        );
      }

      const existingPendingRequest =
        await tx.companyVerificationRequest.findFirst({
          where: {
            companyId: currentCompany.id,
            status: VerificationRequestStatus.PENDING,
          },
          select: { id: true },
        });

      if (existingPendingRequest) {
        throw new ConflictException(
          'Doanh nghiệp đã có yêu cầu xét duyệt đang chờ xử lý. Vui lòng không gửi trùng lặp.',
        );
      }

      const isResubmit =
        currentCompany.verificationStatus ===
        CompanyVerificationStatus.REJECTED;

      // Tạo bản ghi Verification Request mới (bảo toàn mọi lịch sử cũ)
      const createdRequest = await tx.companyVerificationRequest.create({
        data: {
          companyId: currentCompany.id,
          submittedBy: context.userId,
          status: VerificationRequestStatus.PENDING,
        },
        select: {
          id: true,
          companyId: true,
          status: true,
          reason: true,
          reviewedBy: true,
          reviewedAt: true,
          createdAt: true,
        },
      });

      // Nếu là Resubmit từ REJECTED -> chuyển Company về PENDING
      if (isResubmit) {
        await tx.company.update({
          where: { id: currentCompany.id },
          data: {
            verificationStatus: CompanyVerificationStatus.PENDING,
          },
        });
      }

      // Ghi Audit Event vào `activity_logs` (SRS Mục 5.4 & 5.8)
      await tx.activityLog.create({
        data: {
          actorUserId: context.userId,
          action: isResubmit
            ? 'RESUBMIT_COMPANY_VERIFICATION'
            : 'SUBMIT_COMPANY_VERIFICATION',
          resourceType: 'COMPANY',
          resourceId: currentCompany.id,
          oldValues: {
            verificationStatus: currentCompany.verificationStatus,
          },
          newValues: {
            verificationStatus: CompanyVerificationStatus.PENDING,
            verificationRequestId: createdRequest.id,
            requestStatus: VerificationRequestStatus.PENDING,
          },
          ipAddress: context.ipAddress ? context.ipAddress.slice(0, 45) : null,
        },
      });

      return {
        isResubmit,
        verificationRequest: createdRequest,
      };
    });

    const updatedProfile = await this.getMyCompanyProfileAndVerification(
      context.userId,
    );

    return {
      isResubmit: result.isResubmit,
      company: updatedProfile,
      verificationRequest: result.verificationRequest,
    };
  }

  /**
   * Public Contract (Module 04 - TASK-S2-13, FR-CVR-06 & FR-CVR-07):
   * Career Center phê duyệt (APPROVED) hoặc từ chối (REJECTED) hồ sơ doanh nghiệp.
   * - BẮT BUỘC tồn tại bản ghi `company_verification_requests` ở trạng thái PENDING (từ bước Submit/Resubmit).
   * - Đảm bảo atomic transaction giữa `companies`, `company_verification_requests` và `activity_logs`.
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

    // 2. Kiểm tra sự tồn tại, trạng thái Company và yêu cầu PENDING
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

    const pendingRequest = company.verificationRequests[0] ?? null;

    // Tuân thủ State Machine SRS Mục 4.5, 5.6 & 5.7:
    // Bắt buộc phải có Verification Request ở trạng thái PENDING trước khi Approve/Reject
    if (!pendingRequest) {
      throw new ConflictException(
        'Doanh nghiệp chưa gửi yêu cầu xét duyệt (trạng thái: Chưa gửi xét duyệt). Chỉ có thể xét duyệt sau khi doanh nghiệp đã nộp yêu cầu.',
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

    // 3. Thực thi Database Transaction nguyên tử
    const result = await this.prisma.$transaction(async (tx) => {
      // 3a. Cập nhật có điều kiện trên bảng `companies`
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

      // 3b. Cập nhật có điều kiện bản ghi `company_verification_requests` đang PENDING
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

      const verificationRequestRecord =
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
            verificationRequestId: pendingRequest.id,
          },
          newValues: {
            verificationStatus: targetCompanyStatus,
            verificationRequestId: pendingRequest.id,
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