import {
  Inject,
  Injectable,
  ConflictException,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
  UnprocessableEntityException,
  InternalServerErrorException,
  HttpException,
  Logger,
  forwardRef,
} from '@nestjs/common';
import {
  Prisma,
  CompanyVerificationStatus,
  CompanyRelationshipStatus,
  VerificationRequestStatus,
  UserStatus,
} from '@prisma/client';
import { randomUUID } from 'crypto';
import * as path from 'path';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { StorageService } from '../../../infrastructure/storage/storage.service';
import { VerifyCompanyDto } from '../dto/verify-company.dto';
import { UpdateCompanyProfileDto } from '../dto/update-company-profile.dto';
import { QueryCompanyVerificationsDto } from '../dto/query-company-verifications.dto';
import { CreateCompanyContactDto } from '../dto/create-company-contact.dto';
import { UpdateCompanyContactDto } from '../dto/update-company-contact.dto';
import { QueryCompanyContactsDto } from '../dto/query-company-contacts.dto';
import { UpdateCompanyRelationshipDto } from '../dto/update-company-relationship.dto';
import { QueryCrmCompaniesDto } from '../dto/query-crm-companies.dto';
import { TransferCompanyOwnershipDto } from '../dto/transfer-company-ownership.dto';
import { NotificationService } from '../../notification/services/notification.service';
import { AuthService } from '../../auth/services/auth.service';
import {
  LOGO_MIME_TO_EXT,
  type AllowedLogoMimeType,
} from '../pipes/company-logo-validation.pipe';

// =====================================================================
// INTERFACES, TYPES & CONSTANTS
// =====================================================================

// Dữ liệu đầu vào khởi tạo doanh nghiệp và người liên hệ ban đầu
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

// Ngữ cảnh thực thi thẩm định hồ sơ doanh nghiệp
export interface VerifyCompanyContext {
  companyId: string;
  reviewerId: string;
  ipAddress?: string;
}

// Ngữ cảnh thực thi các thao tác của nhà tuyển dụng
export interface EmployerActionContext {
  userId: string;
  ipAddress?: string;
}

// Ngữ cảnh cập nhật trạng thái quan hệ đối tác CRM
export interface UpdateCompanyRelationshipContext {
  companyId: string;
  actorUserId: string;
  ipAddress?: string;
}

// Ngữ cảnh chuyển giao quyền sở hữu tài khoản doanh nghiệp
export interface TransferCompanyOwnershipContext {
  companyId: string;
  actorUserId: string;
  ipAddress?: string;
}

export type DerivedVerificationDisplayState =
  'NOT_SUBMITTED' | 'PENDING_REVIEW' | 'REJECTED' | 'APPROVED' | 'SUSPENDED';

// Nhãn hiển thị dẫn xuất của trạng thái xác minh pháp nhân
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

// Nhãn hiển thị trạng thái quan hệ đối tác CRM
const COMPANY_RELATIONSHIP_LABELS: Record<CompanyRelationshipStatus, string> = {
  NEW: 'Mới tiếp nhận',
  POTENTIAL: 'Tiềm năng',
  ACTIVE: 'Đang hợp tác',
  PARTNER: 'Đối tác chiến lược',
  INACTIVE: 'Ngừng tương tác',
};

// Trạng thái sẵn sàng của từng phân hệ trong màn hình Company 360°
export type Company360SectionStatus = 'READY' | 'NOT_IMPLEMENTED' | 'ERROR';

export interface Company360Section<T> {
  status: Company360SectionStatus;
  ownerModule: string;
  targetSprint?: string;
  navigationLink: string | null;
  data: T | null;
}

const COMPANY_CONTACT_SELECT = {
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
  updatedAt: true,
} satisfies Prisma.CompanyContactSelect;

type CompanyContactRecord = Prisma.CompanyContactGetPayload<{
  select: typeof COMPANY_CONTACT_SELECT;
}>;

type PrismaClientOrTx = PrismaService | Prisma.TransactionClient;

@Injectable()
export class CompanyService {
  private readonly logger = new Logger(CompanyService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService: StorageService,
    private readonly notificationService: NotificationService,
    @Inject(forwardRef(() => AuthService))
    private readonly authService: AuthService,
  ) {}

  // =====================================================================
  // 1. PUBLIC CONTRACTS LIÊN MODULE (AUTH, JOB & NOTIFICATION)
  // =====================================================================

  /**
   * Khởi tạo hồ sơ pháp nhân PENDING, yêu cầu xét duyệt đầu tiên và Initial Primary Contact
   * bên trong Database Transaction của luồng đăng ký doanh nghiệp.
   * Bắt buộc kiểm tra tính duy nhất của mã số thuế và phản hồi đầu mối liên hệ hiện có nếu bị trùng.
   */
  async createCompanyWithInitialContactInTransaction(
    tx: Prisma.TransactionClient,
    input: CreateCompanyWithInitialContactInput,
  ) {
    const normalizedTaxCode =
      input.company.taxCode?.replace(/\s+/g, '').trim() || null;
    const normalizedCompanyEmail = input.company.email.trim().toLowerCase();
    const normalizedContactEmail = input.initialContact.email
      .trim()
      .toLowerCase();

    if (!normalizedTaxCode) {
      throw new BadRequestException({
        message: 'Mã số thuế doanh nghiệp là bắt buộc khi đăng ký tài khoản.',
        errorCode: 'E03',
      });
    }

    // Kiểm tra trùng mã số thuế và cung cấp thông tin đầu mối quản lý đã che mờ nếu đã tồn tại
    await this.throwIfTaxCodeExists(tx, normalizedTaxCode);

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

      const createdVerificationRequest =
        await tx.companyVerificationRequest.create({
          data: {
            companyId: createdCompany.id,
            submittedBy: input.userId,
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

      return {
        company: createdCompany,
        contact: createdContact,
        verificationRequest: createdVerificationRequest,
      };
    } catch (error: unknown) {
      if (this.isPrismaUniqueConstraintError(error)) {
        // Trường hợp xung đột đồng thời đúng thời điểm ghi DB: ưu tiên trả thông báo chi tiết theo MST
        await this.throwIfTaxCodeExists(tx, normalizedTaxCode);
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
   * Kiểm tra doanh nghiệp đã được duyệt APPROVED hay chưa (điều kiện tham gia tuyển dụng).
   */
  async canCompanyRecruit(
    companyId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    const db = tx ?? this.prisma;
    const company = await db.company.findUnique({
      where: { id: companyId },
      select: { verificationStatus: true },
    });

    return company?.verificationStatus === CompanyVerificationStatus.APPROVED;
  }

  /**
   * Xác định companyId mà tài khoản Employer hiện tại được phép quản lý qua CompanyContact đang hoạt động.
   * Cung cấp public contract cho các module khác (như JobModule) nhằm không truy vấn trực tiếp bảng company_contacts.
   */
  async resolveEmployerCompanyIdOrThrow(userId: string): Promise<string> {
    const contact = await this.prisma.companyContact.findFirst({
      where: {
        userId,
        isActive: true,
      },
      select: {
        companyId: true,
      },
    });

    if (!contact) {
      throw new ForbiddenException(
        'Tài khoản của bạn chưa được liên kết với hồ sơ doanh nghiệp hợp lệ.',
      );
    }

    return contact.companyId;
  }

  /**
   * Truy xuất danh sách userId của các nhân sự đang hoạt động có gắn tài khoản đăng nhập
   * thuộc doanh nghiệp (ưu tiên Primary Contact nếu có tài khoản).
   * Đảm bảo hệ thống thông báo luôn định tuyến đúng tới người dùng có tài khoản,
   * tránh bỏ sót khi Primary Contact chỉ là hồ sơ danh bạ CRM (userId = null).
   */
  async resolveCompanyNotificationRecipientUserIds(
    companyId: string,
  ): Promise<string[]> {
    const activeAccountContacts = await this.prisma.companyContact.findMany({
      where: {
        companyId,
        isActive: true,
        userId: { not: null },
      },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
      select: { userId: true },
    });

    return Array.from(
      new Set(
        activeAccountContacts
          .map((c) => c.userId)
          .filter((id): id is string => Boolean(id)),
      ),
    );
  }

  // =====================================================================
  // 2. LUỒNG EMPLOYER (HỒ SƠ PHÁP NHÂN, LOGO & XÉT DUYỆT)
  // =====================================================================

  /**
   * Employer xem hồ sơ doanh nghiệp, trạng thái dẫn xuất và lịch sử xét duyệt.
   */
  async getMyCompanyProfileAndVerification(userId: string) {
    const company = await this.resolveOwnedCompanyOrThrow(userId);

    const [verificationRequests, logoUrl] = await Promise.all([
      this.prisma.companyVerificationRequest.findMany({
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
      }),
      this.resolveLogoUrl(company.logoFile?.storageKey),
    ]);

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

    // Cho phép chỉnh sửa hồ sơ CRM & logo khi PENDING (chưa submit), REJECTED hoặc APPROVED
    const canEditProfile =
      (company.verificationStatus === CompanyVerificationStatus.PENDING &&
        !hasPendingRequest) ||
      company.verificationStatus === CompanyVerificationStatus.REJECTED ||
      company.verificationStatus === CompanyVerificationStatus.APPROVED;

    // Chỉ cho phép sửa mã số thuế trước khi APPROVED (phục vụ khóa ô MST trên giao diện)
    const canEditTaxCode =
      (company.verificationStatus === CompanyVerificationStatus.PENDING &&
        !hasPendingRequest) ||
      company.verificationStatus === CompanyVerificationStatus.REJECTED;

    const { logoFile: _ignoredLogoFile, ...companyFields } = company;

    return {
      ...companyFields,
      logoUrl,
      displayVerificationState,
      displayVerificationLabel,
      latestRejectionReason:
        company.verificationStatus === CompanyVerificationStatus.REJECTED
          ? (latestRejectedRequest?.reason ?? null)
          : null,
      canSubmit,
      canEditProfile,
      canEditTaxCode,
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
   * Employer cập nhật hồ sơ doanh nghiệp.
   * - Khóa dòng bản ghi công ty (FOR UPDATE) trong transaction để tránh xung đột đồng thời.
   * - Khóa chỉnh sửa mã số thuế sau khi doanh nghiệp đã được duyệt APPROVED.
   * - Nếu doanh nghiệp đã APPROVED thay đổi tên pháp nhân, giữ nguyên trạng thái APPROVED
   *   nhưng phát cảnh báo hậu kiểm tới cán bộ Career Center.
   */
  async updateMyCompanyProfile(
    context: EmployerActionContext,
    dto: UpdateCompanyProfileDto,
  ) {
    const company = await this.resolveOwnedCompanyOrThrow(context.userId);

    const normalizedIncomingTaxCode =
      dto.taxCode !== undefined
        ? dto.taxCode?.replace(/\s+/g, '').trim() || null
        : undefined;

    let approvedNameChanged: {
      oldName: string;
      newName: string;
      taxCode: string | null;
    } | null = null;

    try {
      await this.prisma.$transaction(async (tx) => {
        // 1. Khóa mức dòng bản ghi doanh nghiệp để tránh xung đột đồng thời
        await tx.$queryRaw`SELECT id FROM public.companies WHERE id = ${company.id}::uuid FOR UPDATE`;

        // 2. Kiểm tra điều kiện được phép chỉnh sửa (chặn khi đang có request PENDING hoặc SUSPENDED)
        await this.ensureCompanyProfileEditable(tx, company.id);

        // 3. Đọc snapshot hiện tại trong transaction để đối soát taxCode và tính diff Audit Log
        const currentCompany = await tx.company.findUniqueOrThrow({
          where: { id: company.id },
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
          },
        });

        const isApproved =
          currentCompany.verificationStatus ===
          CompanyVerificationStatus.APPROVED;

        // 4. Kiểm tra khóa taxCode sau khi đã APPROVED
        if (
          isApproved &&
          normalizedIncomingTaxCode !== undefined &&
          normalizedIncomingTaxCode !== (currentCompany.taxCode ?? null)
        ) {
          throw new ForbiddenException(
            'Doanh nghiệp đã được xác minh pháp nhân (APPROVED), không được phép tự ý thay đổi mã số thuế.',
          );
        }

        // 5. Kiểm tra trùng lặp taxCode kèm email che mờ của đầu mối hiện tại (khi chưa APPROVED)
        if (
          !isApproved &&
          normalizedIncomingTaxCode !== undefined &&
          normalizedIncomingTaxCode !== null
        ) {
          await this.throwIfTaxCodeExists(
            tx,
            normalizedIncomingTaxCode,
            company.id,
          );
        }

        // 6. Kiểm tra tính hợp lệ và quyền sở hữu tệp logoFileId (nếu có cập nhật)
        if (dto.logoFileId !== undefined && dto.logoFileId !== null) {
          const logoFile = await tx.file.findUnique({
            where: { id: dto.logoFileId },
            select: { id: true, ownerUserId: true },
          });

          if (!logoFile) {
            throw new BadRequestException(
              'Tệp logo (logoFileId) không tồn tại trong hệ thống lưu trữ.',
            );
          }

          if (logoFile.ownerUserId !== context.userId) {
            throw new ForbiddenException(
              'Bạn không có quyền sử dụng tệp logo này.',
            );
          }
        }

        // 7. Tổng hợp các trường thực sự thay đổi để cập nhật và ghi Audit Log
        const oldValues: Record<string, unknown> = {};
        const newValues: Record<string, unknown> = {};
        const updateData: Prisma.CompanyUncheckedUpdateInput = {};

        const trackChange = <
          K extends keyof Prisma.CompanyUncheckedUpdateInput,
        >(
          field: K,
          currentVal: unknown,
          nextVal: unknown,
        ) => {
          if (nextVal !== undefined && nextVal !== currentVal) {
            oldValues[field as string] = currentVal ?? null;
            newValues[field as string] = nextVal ?? null;
            updateData[field] = nextVal as never;
          }
        };

        trackChange(
          'name',
          currentCompany.name,
          dto.name !== undefined ? dto.name.trim() : undefined,
        );

        if (!isApproved) {
          trackChange(
            'taxCode',
            currentCompany.taxCode,
            normalizedIncomingTaxCode,
          );
        }

        trackChange(
          'email',
          currentCompany.email,
          dto.email !== undefined ? dto.email.trim().toLowerCase() : undefined,
        );
        trackChange(
          'phone',
          currentCompany.phone,
          dto.phone !== undefined ? dto.phone?.trim() || null : undefined,
        );
        trackChange(
          'website',
          currentCompany.website,
          dto.website !== undefined ? dto.website?.trim() || null : undefined,
        );
        trackChange(
          'address',
          currentCompany.address,
          dto.address !== undefined ? dto.address?.trim() || null : undefined,
        );
        trackChange(
          'industry',
          currentCompany.industry,
          dto.industry !== undefined ? dto.industry?.trim() || null : undefined,
        );
        trackChange(
          'companySize',
          currentCompany.companySize,
          dto.companySize !== undefined
            ? dto.companySize?.trim() || null
            : undefined,
        );
        trackChange(
          'description',
          currentCompany.description,
          dto.description !== undefined
            ? dto.description?.trim() || null
            : undefined,
        );
        trackChange(
          'logoFileId',
          currentCompany.logoFileId,
          dto.logoFileId !== undefined ? dto.logoFileId : undefined,
        );

        // 8. Thực thi cập nhật và ghi nhật ký kiểm toán nếu có dữ liệu thay đổi
        if (Object.keys(updateData).length > 0) {
          const isApprovedNameUpdated =
            isApproved &&
            updateData.name !== undefined &&
            typeof oldValues.name === 'string' &&
            typeof newValues.name === 'string' &&
            oldValues.name !== newValues.name;

          if (isApprovedNameUpdated) {
            approvedNameChanged = {
              oldName: oldValues.name as string,
              newName: newValues.name as string,
              taxCode: currentCompany.taxCode,
            };
          }

          await tx.company.update({
            where: { id: company.id },
            data: updateData,
          });

          await tx.activityLog.create({
            data: {
              actorUserId: context.userId,
              action: 'UPDATE_COMPANY_PROFILE',
              resourceType: 'COMPANY',
              resourceId: company.id,
              oldValues: oldValues as Prisma.InputJsonValue,
              newValues: {
                ...newValues,
                ...(isApprovedNameUpdated
                  ? {
                      requiresPostApprovalReview: true,
                      alertType: 'APPROVED_COMPANY_NAME_CHANGED',
                    }
                  : {}),
              } as Prisma.InputJsonValue,
              ipAddress: context.ipAddress
                ? context.ipAddress.slice(0, 45)
                : null,
            },
          });
        }
      });
    } catch (error: unknown) {
      if (this.isPrismaUniqueConstraintError(error)) {
        if (normalizedIncomingTaxCode) {
          await this.throwIfTaxCodeExists(
            this.prisma,
            normalizedIncomingTaxCode,
            company.id,
          );
        }
        throw new ConflictException({
          message:
            'Mã số thuế này đã được đăng ký bởi một doanh nghiệp khác trong hệ thống.',
          errorCode: 'E02',
        });
      }
      throw error;
    }

    // Phát thông báo cảnh báo hậu kiểm tới Career Center khi doanh nghiệp APPROVED đổi tên pháp nhân
    if (approvedNameChanged) {
      const nameChangeSnapshot = approvedNameChanged as {
        oldName: string;
        newName: string;
        taxCode: string | null;
      };

      try {
        const careerCenterUsers = await this.prisma.user.findMany({
          where: {
            status: UserStatus.ACTIVE,
            userRoles: {
              some: {
                role: { code: 'CAREER_CENTER' },
              },
            },
          },
          select: { id: true },
        });

        await Promise.all(
          careerCenterUsers.map((staff) =>
            this.notificationService.createNotification({
              userId: staff.id,
              type: 'COMPANY_PROFILE_ALERT',
              title: 'Doanh nghiệp đã xác minh vừa đổi tên pháp nhân',
              message: `Doanh nghiệp (MST: ${nameChangeSnapshot.taxCode ?? 'N/A'}) đã đổi tên từ "${nameChangeSnapshot.oldName}" sang "${nameChangeSnapshot.newName}". Vui lòng kiểm tra đối chiếu thông tin pháp nhân.`,
              resourceType: 'COMPANY',
              resourceId: company.id,
              eventKey: `COMPANY_NAME_ALERT:${company.id}:${Date.now()}:${staff.id}`,
            }),
          ),
        );
      } catch (notifyError: unknown) {
        this.logger.warn(
          `Không thể gửi cảnh báo đổi tên doanh nghiệp APPROVED [${company.id}]: ${
            notifyError instanceof Error
              ? notifyError.message
              : String(notifyError)
          }`,
        );
      }
    }

    return this.getMyCompanyProfileAndVerification(context.userId);
  }

  /**
   * Employer tải lên logo doanh nghiệp lên MinIO (bucket private) và cập nhật `companies.logo_file_id`
   * kèm khóa FOR UPDATE, dọn tệp logo cũ và cơ chế bù trừ xóa tệp tạm nếu giao dịch DB thất bại.
   */
  async uploadCompanyLogo(
    context: EmployerActionContext,
    file: Express.Multer.File,
  ) {
    const company = await this.resolveOwnedCompanyOrThrow(context.userId);

    // Pre-check nhanh trước khi đẩy binary lên MinIO để tránh upload dư thừa
    await this.ensureCompanyProfileEditable(this.prisma, company.id);

    const bucket = process.env.MINIO_DEFAULT_BUCKET || 'agu-crm-storage';
    const ext = LOGO_MIME_TO_EXT[file.mimetype as AllowedLogoMimeType];
    const storageKey = `logos/${company.id}/${randomUUID()}.${ext}`;
    const safeOriginalName = path.basename(file.originalname).slice(0, 255);

    // Bước 1: Upload nhị phân lên MinIO Object Storage (ngoài DB transaction)
    await this.storageService.uploadFile(
      bucket,
      storageKey,
      file.buffer,
      file.mimetype,
    );

    try {
      // Bước 2: Khóa dòng Company (FOR UPDATE), kiểm tra lại điều kiện sửa và ghi metadata
      const { savedFile, oldStorageKey } = await this.prisma.$transaction(
        async (tx) => {
          await tx.$queryRaw`SELECT id FROM public.companies WHERE id = ${company.id}::uuid FOR UPDATE`;
          await this.ensureCompanyProfileEditable(tx, company.id);

          const currentCompany = await tx.company.findUniqueOrThrow({
            where: { id: company.id },
            include: { logoFile: true },
          });

          const oldFile = currentCompany.logoFile;
          let storageKeyToDelete: string | null = oldFile?.storageKey ?? null;

          const createdFile = await tx.file.create({
            data: {
              ownerUserId: context.userId,
              originalName: safeOriginalName,
              storageKey,
              mimeType: file.mimetype,
              sizeBytes: BigInt(file.size),
            },
          });

          await tx.company.update({
            where: { id: company.id },
            data: { logoFileId: createdFile.id },
          });

          if (oldFile) {
            const remainingCompanyRefs = await tx.company.count({
              where: { logoFileId: oldFile.id },
            });
            if (remainingCompanyRefs === 0) {
              await tx.file.delete({ where: { id: oldFile.id } });
            } else {
              storageKeyToDelete = null;
            }
          }

          await tx.activityLog.create({
            data: {
              actorUserId: context.userId,
              action: 'UPDATE_COMPANY_LOGO',
              resourceType: 'COMPANY',
              resourceId: company.id,
              oldValues: oldFile
                ? { logoFileId: oldFile.id, originalName: oldFile.originalName }
                : { logoFileId: null },
              newValues: {
                logoFileId: createdFile.id,
                originalName: createdFile.originalName,
                mimeType: createdFile.mimeType,
                sizeBytes: Number(createdFile.sizeBytes),
              },
              ipAddress: context.ipAddress
                ? context.ipAddress.slice(0, 45)
                : null,
            },
          });

          return {
            savedFile: createdFile,
            oldStorageKey: storageKeyToDelete,
          };
        },
      );

      // Bước 3: Dọn tệp logo cũ trên MinIO sau khi DB commit thành công
      if (oldStorageKey) {
        const cleaned = await this.storageService.deleteFile(
          bucket,
          oldStorageKey,
        );
        if (!cleaned) {
          this.logger.warn(
            `Không thể xóa tệp logo cũ trên MinIO [${bucket}] ${oldStorageKey}`,
          );
        }
      }

      const logoUrl = await this.resolveLogoUrl(savedFile.storageKey);

      return {
        logoFileId: savedFile.id,
        logoUrl,
        file: {
          id: savedFile.id,
          originalName: savedFile.originalName,
          mimeType: savedFile.mimeType,
          sizeBytes: Number(savedFile.sizeBytes),
          createdAt: savedFile.createdAt,
        },
      };
    } catch (error) {
      // Cơ chế bù trừ (Compensating Cleanup) xóa tệp mồ côi trên MinIO nếu DB thất bại
      this.logger.warn(
        `Giao dịch lưu logo thất bại, tiến hành cleanup tệp tạm trên MinIO [${storageKey}]`,
      );
      await this.storageService.deleteFile(bucket, storageKey);

      if (error instanceof HttpException) {
        throw error;
      }

      this.logger.error(
        `Lỗi không mong đợi khi lưu metadata logo doanh nghiệp [${storageKey}]:`,
        error,
      );
      throw new InternalServerErrorException(
        'Không thể lưu logo doanh nghiệp vào cơ sở dữ liệu. Vui lòng thử lại.',
      );
    }
  }

  /**
   * Employer gửi yêu cầu xét duyệt (Submit) hoặc gửi lại (Resubmit) hồ sơ doanh nghiệp tới Career Center.
   */
  async submitOrResubmitVerificationRequest(context: EmployerActionContext) {
    const ownedCompany = await this.resolveOwnedCompanyOrThrow(context.userId);

    if (
      ownedCompany.verificationStatus !== CompanyVerificationStatus.PENDING &&
      ownedCompany.verificationStatus !== CompanyVerificationStatus.REJECTED
    ) {
      throw new ConflictException(
        `Không thể gửi yêu cầu xét duyệt khi doanh nghiệp đang ở trạng thái ${ownedCompany.verificationStatus}.`,
      );
    }

    const hasValidName = Boolean(ownedCompany.name?.trim());
    const hasValidEmail = Boolean(ownedCompany.email?.trim());

    if (!hasValidName || !hasValidEmail) {
      throw new UnprocessableEntityException(
        'Hồ sơ doanh nghiệp chưa đầy đủ thông tin tối thiểu (tên doanh nghiệp và email liên hệ) để gửi xét duyệt.',
      );
    }

    const result = await this.prisma.$transaction(async (tx) => {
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
        currentCompany.verificationStatus !== CompanyVerificationStatus.REJECTED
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

      if (isResubmit) {
        await tx.company.update({
          where: { id: currentCompany.id },
          data: {
            verificationStatus: CompanyVerificationStatus.PENDING,
          },
        });
      }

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

  // =====================================================================
  // 3. LUỒNG CAREER CENTER (HÀNG ĐỢI & THẨM ĐỊNH DOANH NGHIỆP)
  // =====================================================================

  /**
   * Career Center xem hàng đợi yêu cầu xét duyệt doanh nghiệp có phân trang, lọc & sắp xếp whitelist.
   */
  async getVerificationQueue(query: QueryCompanyVerificationsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const statusFilter = query.status ?? 'PENDING';
    const sortBy = query.sortBy ?? 'createdAt';
    const sortOrder = query.sortOrder ?? 'asc';
    const search = query.search?.trim();

    const where: Prisma.CompanyVerificationRequestWhereInput = {
      ...(statusFilter !== 'ALL'
        ? { status: statusFilter as VerificationRequestStatus }
        : {}),
      ...(search
        ? {
            company: {
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { taxCode: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
              ],
            },
          }
        : {}),
    };

    const orderBy: Prisma.CompanyVerificationRequestOrderByWithRelationInput =
      sortBy === 'reviewedAt'
        ? { reviewedAt: sortOrder }
        : { createdAt: sortOrder };

    const [total, records] = await this.prisma.$transaction([
      this.prisma.companyVerificationRequest.count({ where }),
      this.prisma.companyVerificationRequest.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          status: true,
          reason: true,
          createdAt: true,
          reviewedAt: true,
          submitter: {
            select: {
              id: true,
              email: true,
            },
          },
          reviewer: {
            select: {
              id: true,
              email: true,
            },
          },
          company: {
            select: {
              id: true,
              name: true,
              taxCode: true,
              email: true,
              phone: true,
              industry: true,
              companySize: true,
              verificationStatus: true,
              relationshipStatus: true,
              logoFile: {
                select: {
                  storageKey: true,
                },
              },
              contacts: {
                where: { isActive: true },
                orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
                take: 1,
                select: {
                  id: true,
                  fullName: true,
                  email: true,
                  phone: true,
                  position: true,
                },
              },
              verificationRequests: {
                orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
                select: {
                  id: true,
                },
              },
            },
          },
        },
      }),
    ]);

    const items = await Promise.all(
      records.map(async (item) => {
        const logoUrl = await this.resolveLogoUrl(
          item.company.logoFile?.storageKey,
        );
        const primaryContact = item.company.contacts[0] ?? null;

        const attemptIndex = item.company.verificationRequests.findIndex(
          (req) => req.id === item.id,
        );
        const submissionCount =
          attemptIndex >= 0
            ? attemptIndex + 1
            : item.company.verificationRequests.length || 1;

        return {
          requestId: item.id,
          status: item.status,
          reason: item.reason,
          submittedAt: item.createdAt,
          reviewedAt: item.reviewedAt,
          submitter: item.submitter,
          reviewer: item.reviewer,
          submissionCount,
          company: {
            id: item.company.id,
            name: item.company.name,
            taxCode: item.company.taxCode,
            email: item.company.email,
            phone: item.company.phone,
            industry: item.company.industry,
            companySize: item.company.companySize,
            verificationStatus: item.company.verificationStatus,
            relationshipStatus: item.company.relationshipStatus,
            logoUrl,
            primaryContact,
          },
        };
      }),
    );

    return {
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Xem chi tiết hồ sơ xét duyệt doanh nghiệp theo mã yêu cầu (requestId).
   */
  async getVerificationDetailByRequestId(requestId: string) {
    const request = await this.prisma.companyVerificationRequest.findUnique({
      where: { id: requestId },
      select: {
        id: true,
        companyId: true,
      },
    });

    if (!request) {
      throw new NotFoundException(
        `Không tìm thấy yêu cầu xét duyệt với mã định danh ${requestId}.`,
      );
    }

    return this.getVerificationDetailByCompanyId(request.companyId, request.id);
  }

  /**
   * Xem chi tiết hồ sơ xét duyệt doanh nghiệp theo mã doanh nghiệp (companyId).
   */
  async getVerificationDetailByCompanyId(
    companyId: string,
    targetRequestId?: string,
  ) {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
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
        updatedAt: true,
        logoFile: {
          select: {
            storageKey: true,
          },
        },
        contacts: {
          where: { isActive: true },
          orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
          select: {
            id: true,
            userId: true,
            fullName: true,
            email: true,
            phone: true,
            position: true,
            isPrimary: true,
          },
        },
        verificationRequests: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            status: true,
            reason: true,
            createdAt: true,
            reviewedAt: true,
            submitter: {
              select: {
                id: true,
                email: true,
              },
            },
            reviewer: {
              select: {
                id: true,
                email: true,
              },
            },
          },
        },
      },
    });

    if (!company) {
      throw new NotFoundException(
        `Không tìm thấy doanh nghiệp với mã định danh ${companyId}.`,
      );
    }

    const logoUrl = await this.resolveLogoUrl(company.logoFile?.storageKey);
    const primaryContact = company.contacts[0] ?? null;

    const activeRequest = targetRequestId
      ? (company.verificationRequests.find((r) => r.id === targetRequestId) ??
        company.verificationRequests[0] ??
        null)
      : (company.verificationRequests[0] ?? null);

    const hasPendingRequest = company.verificationRequests.some(
      (r) => r.status === VerificationRequestStatus.PENDING,
    );

    const { displayVerificationState, displayVerificationLabel } =
      this.computeDerivedDisplayState(
        company.verificationStatus,
        hasPendingRequest,
      );

    const rejectedCount = company.verificationRequests.filter(
      (r) => r.status === VerificationRequestStatus.REJECTED,
    ).length;

    const {
      logoFile: _ignoredLogoFile,
      verificationRequests,
      ...companyBase
    } = company;

    return {
      request: activeRequest
        ? {
            requestId: activeRequest.id,
            status: activeRequest.status,
            reason: activeRequest.reason,
            submittedAt: activeRequest.createdAt,
            reviewedAt: activeRequest.reviewedAt,
            submitter: activeRequest.submitter,
            reviewer: activeRequest.reviewer,
          }
        : null,
      company: {
        ...companyBase,
        logoUrl,
        displayVerificationState,
        displayVerificationLabel,
      },
      primaryContact,
      contacts: company.contacts,
      submissionStats: {
        totalSubmissions: verificationRequests.length,
        rejectedCount,
      },
      verificationHistory: verificationRequests.map((item) => ({
        requestId: item.id,
        status: item.status,
        reason: item.reason,
        submittedAt: item.createdAt,
        reviewedAt: item.reviewedAt,
        submitter: item.submitter,
        reviewer: item.reviewer,
      })),
    };
  }

  /**
   * Career Center phê duyệt (APPROVED) hoặc từ chối (REJECTED) hồ sơ doanh nghiệp,
   * đồng thời phát thông báo In-app tới các đại diện doanh nghiệp có tài khoản hoạt động.
   */
  async verifyCompany(context: VerifyCompanyContext, dto: VerifyCompanyDto) {
    const { companyId, reviewerId, ipAddress } = context;

    const normalizedReason =
      dto.status === 'REJECTED' ? dto.rejection_reason?.trim() || '' : null;

    if (dto.status === 'REJECTED' && !normalizedReason) {
      throw new BadRequestException(
        'Bắt buộc nhập lý do từ chối (rejection_reason) khi từ chối xét duyệt doanh nghiệp.',
      );
    }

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

    const result = await this.prisma.$transaction(async (tx) => {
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

    // Phát sự kiện thông báo In-app tới các nhân sự có tài khoản hoạt động của doanh nghiệp
    try {
      const recipientUserIds =
        await this.resolveCompanyNotificationRecipientUserIds(company.id);

      if (recipientUserIds.length === 0) {
        this.logger.warn(
          `Doanh nghiệp [${company.id}] chưa có người liên hệ gắn tài khoản người dùng hoạt động để nhận thông báo xét duyệt.`,
        );
      } else {
        const isApproved = dto.status === 'APPROVED';
        const notificationType = isApproved
          ? 'COMPANY_APPROVED'
          : 'COMPANY_REJECTED';
        const notificationTitle = isApproved
          ? 'Doanh nghiệp đã được phê duyệt'
          : 'Yêu cầu xác thực doanh nghiệp bị từ chối';
        const notificationMessage = isApproved
          ? `Hồ sơ doanh nghiệp "${company.name}" đã được Trung tâm Hướng nghiệp AGU phê duyệt. Chức năng đăng tin tuyển dụng đã được mở khóa.`
          : `Hồ sơ doanh nghiệp "${company.name}" chưa đạt yêu cầu xác thực. Lý do: ${normalizedReason}`;

        await Promise.all(
          recipientUserIds.map((recipientUserId) =>
            this.notificationService.createNotification({
              userId: recipientUserId,
              type: notificationType,
              title: notificationTitle,
              message: notificationMessage,
              resourceType: 'COMPANY',
              resourceId: company.id,
              eventKey: `COMPANY_VERIFY:${pendingRequest.id}:${dto.status}:${recipientUserId}`,
            }),
          ),
        );
      }
    } catch (error: unknown) {
      this.logger.warn(
        `Không thể gửi thông báo xét duyệt cho companyId=${company.id}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }

    return {
      ...result.company,
      rejection_reason: result.verificationRequest.reason,
      verificationRequest: result.verificationRequest,
    };
  }

  // =====================================================================
  // 4. LUỒNG EMPLOYER — QUẢN LÝ DANH BẠ LIÊN HỆ DOANH NGHIỆP
  // =====================================================================

  /**
   * Employer xem danh sách người liên hệ thuộc doanh nghiệp của mình.
   */
  async getMyCompanyContacts(userId: string, query: QueryCompanyContactsDto) {
    const ownedCompany = await this.resolveOwnedCompanyOrThrow(userId);
    return this.queryContactsByCompanyId(ownedCompany.id, query);
  }

  /**
   * Employer xem chi tiết 01 người liên hệ thuộc doanh nghiệp của mình.
   */
  async getMyCompanyContactDetail(userId: string, contactId: string) {
    const ownedCompany = await this.resolveOwnedCompanyOrThrow(userId);

    const contact = await this.prisma.companyContact.findFirst({
      where: {
        id: contactId,
        companyId: ownedCompany.id,
      },
      select: COMPANY_CONTACT_SELECT,
    });

    if (!contact) {
      throw new NotFoundException(
        `Không tìm thấy người liên hệ với mã định danh ${contactId} trong danh bạ doanh nghiệp.`,
      );
    }

    return this.mapCompanyContactResponse(contact);
  }

  /**
   * Employer tạo mới người liên hệ CRM thuộc doanh nghiệp của mình (userId = null).
   * Nếu isPrimary = true (hoặc công ty chưa có Primary Contact hoạt động),
   * tự động chuyển Primary Contact cũ sang isPrimary = false trong cùng Transaction.
   */
  async createMyCompanyContact(
    context: EmployerActionContext,
    dto: CreateCompanyContactDto,
  ) {
    const ownedCompany = await this.resolveOwnedCompanyOrThrow(context.userId);
    this.ensureCompanyNotSuspended(ownedCompany.verificationStatus);

    const normalizedFullName = dto.fullName.trim();
    const normalizedEmail = dto.email.trim().toLowerCase();
    const normalizedPhone = dto.phone ?? null;
    const normalizedPosition = dto.position ?? null;

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        // Khóa mức dòng bản ghi doanh nghiệp để tuần tự hóa thao tác trên Primary Contact
        await tx.$queryRaw`SELECT id FROM public.companies WHERE id = ${ownedCompany.id}::uuid FOR UPDATE`;

        const currentPrimary = await tx.companyContact.findFirst({
          where: {
            companyId: ownedCompany.id,
            isActive: true,
            isPrimary: true,
          },
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        });

        const shouldBePrimary = dto.isPrimary === true || !currentPrimary;

        if (shouldBePrimary) {
          await tx.companyContact.updateMany({
            where: {
              companyId: ownedCompany.id,
              isPrimary: true,
            },
            data: {
              isPrimary: false,
            },
          });
        }

        const newContact = await tx.companyContact.create({
          data: {
            companyId: ownedCompany.id,
            userId: null,
            fullName: normalizedFullName,
            email: normalizedEmail,
            phone: normalizedPhone,
            position: normalizedPosition,
            isPrimary: shouldBePrimary,
            isActive: true,
          },
          select: COMPANY_CONTACT_SELECT,
        });

        await tx.activityLog.create({
          data: {
            actorUserId: context.userId,
            action: 'CREATE_COMPANY_CONTACT',
            resourceType: 'COMPANY_CONTACT',
            resourceId: newContact.id,
            oldValues:
              shouldBePrimary && currentPrimary
                ? {
                    previousPrimaryContactId: currentPrimary.id,
                    previousPrimaryFullName: currentPrimary.fullName,
                  }
                : undefined,
            newValues: {
              companyId: ownedCompany.id,
              fullName: newContact.fullName,
              email: newContact.email,
              phone: newContact.phone,
              position: newContact.position,
              isPrimary: newContact.isPrimary,
              isActive: newContact.isActive,
            },
            ipAddress: context.ipAddress
              ? context.ipAddress.slice(0, 45)
              : null,
          },
        });

        return newContact;
      });

      return this.mapCompanyContactResponse(created);
    } catch (error: unknown) {
      if (this.isPrismaUniqueConstraintError(error)) {
        throw new ConflictException(
          'Xung đột đồng thời khi thiết lập người liên hệ chính (Primary Contact). Vui lòng thử lại.',
        );
      }
      throw error;
    }
  }

  /**
   * Employer cập nhật thông tin người liên hệ thuộc doanh nghiệp của mình.
   * - Nếu isPrimary = true: chuyển Primary Contact cũ thành false trong cùng Transaction.
   * - Chặn tự hạ quyền isPrimary = false trực tiếp trên Primary Contact hiện tại.
   */
  async updateMyCompanyContact(
    context: EmployerActionContext,
    contactId: string,
    dto: UpdateCompanyContactDto,
  ) {
    const ownedCompany = await this.resolveOwnedCompanyOrThrow(context.userId);
    this.ensureCompanyNotSuspended(ownedCompany.verificationStatus);

    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM public.companies WHERE id = ${ownedCompany.id}::uuid FOR UPDATE`;

        const targetContact = await tx.companyContact.findFirst({
          where: {
            id: contactId,
            companyId: ownedCompany.id,
          },
          select: COMPANY_CONTACT_SELECT,
        });

        if (!targetContact) {
          throw new NotFoundException(
            `Không tìm thấy người liên hệ với mã định danh ${contactId} trong danh bạ doanh nghiệp.`,
          );
        }

        if (!targetContact.isActive) {
          throw new BadRequestException(
            'Không thể chỉnh sửa người liên hệ đã ngừng hoạt động.',
          );
        }

        if (dto.isPrimary === false && targetContact.isPrimary) {
          throw new BadRequestException(
            'Không thể bỏ vai trò người liên hệ chính trực tiếp. Vui lòng chọn một người liên hệ đang hoạt động khác làm Primary Contact.',
          );
        }

        let previousPrimaryId: string | null = null;

        if (dto.isPrimary === true && !targetContact.isPrimary) {
          const previousPrimary = await tx.companyContact.findFirst({
            where: {
              companyId: ownedCompany.id,
              isPrimary: true,
              id: { not: targetContact.id },
            },
            select: { id: true },
          });

          previousPrimaryId = previousPrimary?.id ?? null;

          await tx.companyContact.updateMany({
            where: {
              companyId: ownedCompany.id,
              isPrimary: true,
              id: { not: targetContact.id },
            },
            data: {
              isPrimary: false,
            },
          });
        }

        const savedContact = await tx.companyContact.update({
          where: { id: targetContact.id },
          data: {
            ...(dto.fullName !== undefined
              ? { fullName: dto.fullName.trim() }
              : {}),
            ...(dto.email !== undefined
              ? { email: dto.email.trim().toLowerCase() }
              : {}),
            ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
            ...(dto.position !== undefined ? { position: dto.position } : {}),
            ...(dto.isPrimary === true ? { isPrimary: true } : {}),
          },
          select: COMPANY_CONTACT_SELECT,
        });

        await tx.activityLog.create({
          data: {
            actorUserId: context.userId,
            action: 'UPDATE_COMPANY_CONTACT',
            resourceType: 'COMPANY_CONTACT',
            resourceId: savedContact.id,
            oldValues: {
              fullName: targetContact.fullName,
              email: targetContact.email,
              phone: targetContact.phone,
              position: targetContact.position,
              isPrimary: targetContact.isPrimary,
              ...(previousPrimaryId
                ? { previousPrimaryContactId: previousPrimaryId }
                : {}),
            },
            newValues: {
              fullName: savedContact.fullName,
              email: savedContact.email,
              phone: savedContact.phone,
              position: savedContact.position,
              isPrimary: savedContact.isPrimary,
            },
            ipAddress: context.ipAddress
              ? context.ipAddress.slice(0, 45)
              : null,
          },
        });

        return savedContact;
      });

      return this.mapCompanyContactResponse(updated);
    } catch (error: unknown) {
      if (this.isPrismaUniqueConstraintError(error)) {
        throw new ConflictException(
          'Xung đột đồng thời khi cập nhật người liên hệ chính (Primary Contact). Vui lòng thử lại.',
        );
      }
      throw error;
    }
  }

  /**
   * Employer chỉ định một người liên hệ đang hoạt động làm Primary Contact duy nhất của doanh nghiệp.
   * Tự động chuyển Primary Contact cũ sang isPrimary = false trong cùng một Transaction.
   */
  async setPrimaryCompanyContact(
    context: EmployerActionContext,
    contactId: string,
  ) {
    const ownedCompany = await this.resolveOwnedCompanyOrThrow(context.userId);
    this.ensureCompanyNotSuspended(ownedCompany.verificationStatus);

    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM public.companies WHERE id = ${ownedCompany.id}::uuid FOR UPDATE`;

        const targetContact = await tx.companyContact.findFirst({
          where: {
            id: contactId,
            companyId: ownedCompany.id,
          },
          select: COMPANY_CONTACT_SELECT,
        });

        if (!targetContact) {
          throw new NotFoundException(
            `Không tìm thấy người liên hệ với mã định danh ${contactId} trong danh bạ doanh nghiệp.`,
          );
        }

        if (!targetContact.isActive) {
          throw new BadRequestException(
            'Không thể đặt người liên hệ đã ngừng hoạt động làm Primary Contact.',
          );
        }

        if (targetContact.isPrimary) {
          return targetContact;
        }

        const previousPrimary = await tx.companyContact.findFirst({
          where: {
            companyId: ownedCompany.id,
            isPrimary: true,
            id: { not: targetContact.id },
          },
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        });

        await tx.companyContact.updateMany({
          where: {
            companyId: ownedCompany.id,
            isPrimary: true,
            id: { not: targetContact.id },
          },
          data: {
            isPrimary: false,
          },
        });

        const nextPrimary = await tx.companyContact.update({
          where: { id: targetContact.id },
          data: {
            isPrimary: true,
          },
          select: COMPANY_CONTACT_SELECT,
        });

        await tx.activityLog.create({
          data: {
            actorUserId: context.userId,
            action: 'SET_PRIMARY_COMPANY_CONTACT',
            resourceType: 'COMPANY_CONTACT',
            resourceId: nextPrimary.id,
            oldValues: previousPrimary
              ? {
                  previousPrimaryContactId: previousPrimary.id,
                  previousPrimaryFullName: previousPrimary.fullName,
                  previousPrimaryEmail: previousPrimary.email,
                }
              : { previousPrimaryContactId: null },
            newValues: {
              companyId: ownedCompany.id,
              primaryContactId: nextPrimary.id,
              primaryFullName: nextPrimary.fullName,
              primaryEmail: nextPrimary.email,
              isPrimary: true,
            },
            ipAddress: context.ipAddress
              ? context.ipAddress.slice(0, 45)
              : null,
          },
        });

        return nextPrimary;
      });

      return this.mapCompanyContactResponse(updated);
    } catch (error: unknown) {
      if (this.isPrismaUniqueConstraintError(error)) {
        throw new ConflictException(
          'Xung đột đồng thời khi thay đổi người liên hệ chính (Primary Contact). Vui lòng thử lại.',
        );
      }
      throw error;
    }
  }

  /**
   * Employer vô hiệu hóa mềm người liên hệ (isActive = false), bảo toàn toàn bộ lịch sử CRM
   * và không xóa tài khoản đăng nhập (users) nếu có liên kết.
   */
  async deactivateMyCompanyContact(
    context: EmployerActionContext,
    contactId: string,
  ) {
    const ownedCompany = await this.resolveOwnedCompanyOrThrow(context.userId);
    this.ensureCompanyNotSuspended(ownedCompany.verificationStatus);

    const deactivated = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM public.companies WHERE id = ${ownedCompany.id}::uuid FOR UPDATE`;

      const targetContact = await tx.companyContact.findFirst({
        where: {
          id: contactId,
          companyId: ownedCompany.id,
        },
        select: COMPANY_CONTACT_SELECT,
      });

      if (!targetContact) {
        throw new NotFoundException(
          `Không tìm thấy người liên hệ với mã định danh ${contactId} trong danh bạ doanh nghiệp.`,
        );
      }

      if (!targetContact.isActive) {
        throw new ConflictException(
          'Người liên hệ này đã ở trạng thái ngừng hoạt động trước đó.',
        );
      }

      if (targetContact.isPrimary) {
        throw new BadRequestException(
          'Không thể vô hiệu hóa người liên hệ chính (Primary Contact). Vui lòng chuyển vai trò Primary Contact cho một nhân sự khác trước.',
        );
      }

      if (targetContact.userId && targetContact.userId === context.userId) {
        throw new BadRequestException(
          'Bạn không thể tự vô hiệu hóa hồ sơ liên hệ gắn với tài khoản đang đăng nhập của chính mình.',
        );
      }

      const savedContact = await tx.companyContact.update({
        where: { id: targetContact.id },
        data: {
          isActive: false,
          isPrimary: false,
        },
        select: COMPANY_CONTACT_SELECT,
      });

      await tx.activityLog.create({
        data: {
          actorUserId: context.userId,
          action: 'DEACTIVATE_COMPANY_CONTACT',
          resourceType: 'COMPANY_CONTACT',
          resourceId: savedContact.id,
          oldValues: {
            isActive: true,
            isPrimary: targetContact.isPrimary,
          },
          newValues: {
            companyId: ownedCompany.id,
            fullName: savedContact.fullName,
            email: savedContact.email,
            isActive: false,
            isPrimary: false,
          },
          ipAddress: context.ipAddress ? context.ipAddress.slice(0, 45) : null,
        },
      });

      return savedContact;
    });

    return this.mapCompanyContactResponse(deactivated);
  }

  // =====================================================================
  // 5. LUỒNG CAREER CENTER & QUẢN TRỊ HỆ THỐNG (CRM, 360° & CHUYỂN GIAO QUYỀN)
  // =====================================================================

  /**
   * Career Center lấy danh sách doanh nghiệp CRM có phân trang, tìm kiếm,
   * lọc theo verificationStatus / relationshipStatus / industry và sắp xếp theo allowlist.
   */
  async getCompaniesForCareerCenter(query: QueryCrmCompaniesDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const sortBy = query.sortBy ?? 'createdAt';
    const sortOrder = query.sortOrder ?? 'desc';
    const search = query.search?.trim();
    const industry = query.industry?.trim();

    const where: Prisma.CompanyWhereInput = {
      ...(query.verificationStatus
        ? { verificationStatus: query.verificationStatus }
        : {}),
      ...(query.relationshipStatus
        ? { relationshipStatus: query.relationshipStatus }
        : {}),
      ...(industry
        ? { industry: { contains: industry, mode: 'insensitive' } }
        : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { taxCode: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const primaryOrderBy: Prisma.CompanyOrderByWithRelationInput =
      sortBy === 'name'
        ? { name: sortOrder }
        : sortBy === 'updatedAt'
          ? { updatedAt: sortOrder }
          : { createdAt: sortOrder };

    const [total, companies] = await this.prisma.$transaction([
      this.prisma.company.count({ where }),
      this.prisma.company.findMany({
        where,
        orderBy: [primaryOrderBy, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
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
          verificationStatus: true,
          relationshipStatus: true,
          createdAt: true,
          updatedAt: true,
          logoFile: {
            select: {
              storageKey: true,
            },
          },
          contacts: {
            where: { isActive: true },
            orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
            take: 1,
            select: {
              id: true,
              userId: true,
              fullName: true,
              email: true,
              phone: true,
              position: true,
              isPrimary: true,
            },
          },
          _count: {
            select: {
              contacts: {
                where: { isActive: true },
              },
            },
          },
        },
      }),
    ]);

    const items = await Promise.all(
      companies.map(async (company) => {
        const logoUrl = await this.resolveLogoUrl(company.logoFile?.storageKey);
        const primaryContactRecord = company.contacts[0] ?? null;

        return {
          id: company.id,
          name: company.name,
          taxCode: company.taxCode,
          email: company.email,
          phone: company.phone,
          website: company.website,
          address: company.address,
          industry: company.industry,
          companySize: company.companySize,
          verificationStatus: company.verificationStatus,
          relationshipStatus: company.relationshipStatus,
          logoUrl,
          primaryContact: primaryContactRecord
            ? {
                id: primaryContactRecord.id,
                fullName: primaryContactRecord.fullName,
                email: primaryContactRecord.email,
                phone: primaryContactRecord.phone,
                position: primaryContactRecord.position,
                isPrimary: primaryContactRecord.isPrimary,
                hasAccount: Boolean(primaryContactRecord.userId),
              }
            : null,
          activeContactsCount: company._count.contacts,
          createdAt: company.createdAt,
          updatedAt: company.updatedAt,
        };
      }),
    );

    return {
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Career Center xem chi tiết hồ sơ CRM của một doanh nghiệp theo companyId:
   * trả đầy đủ thông tin hồ sơ CRM, presigned logoUrl, verificationStatus,
   * relationshipStatus, primaryContact và tóm tắt yêu cầu thẩm định gần nhất.
   */
  async getCompanyDetailForCareerCenter(companyId: string) {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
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
        logoFile: {
          select: {
            storageKey: true,
          },
        },
        contacts: {
          where: { isActive: true },
          orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
          select: {
            id: true,
            userId: true,
            fullName: true,
            email: true,
            phone: true,
            position: true,
            isPrimary: true,
          },
        },
        verificationRequests: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: {
            id: true,
            status: true,
            reason: true,
            createdAt: true,
            reviewedAt: true,
          },
        },
      },
    });

    if (!company) {
      throw new NotFoundException(
        `Không tìm thấy doanh nghiệp với mã định danh ${companyId}.`,
      );
    }

    const logoUrl = await this.resolveLogoUrl(company.logoFile?.storageKey);
    const primaryContactRecord = company.contacts[0] ?? null;
    const latestRequest = company.verificationRequests[0] ?? null;

    const hasPendingRequest =
      latestRequest?.status === VerificationRequestStatus.PENDING;

    const { displayVerificationState, displayVerificationLabel } =
      this.computeDerivedDisplayState(
        company.verificationStatus,
        hasPendingRequest,
      );

    return {
      id: company.id,
      name: company.name,
      taxCode: company.taxCode,
      email: company.email,
      phone: company.phone,
      website: company.website,
      address: company.address,
      industry: company.industry,
      companySize: company.companySize,
      description: company.description,
      logoFileId: company.logoFileId,
      logoUrl,
      verificationStatus: company.verificationStatus,
      displayVerificationState,
      displayVerificationLabel,
      relationshipStatus: company.relationshipStatus,
      primaryContact: primaryContactRecord
        ? {
            id: primaryContactRecord.id,
            fullName: primaryContactRecord.fullName,
            email: primaryContactRecord.email,
            phone: primaryContactRecord.phone,
            position: primaryContactRecord.position,
            isPrimary: primaryContactRecord.isPrimary,
            hasAccount: Boolean(primaryContactRecord.userId),
          }
        : null,
      activeContactsCount: company.contacts.length,
      latestVerificationRequest: latestRequest
        ? {
            requestId: latestRequest.id,
            status: latestRequest.status,
            reason: latestRequest.reason,
            submittedAt: latestRequest.createdAt,
            reviewedAt: latestRequest.reviewedAt,
          }
        : null,
      createdAt: company.createdAt,
      updatedAt: company.updatedAt,
    };
  }

  /**
   * Career Center xem danh sách người liên hệ của một doanh nghiệp bất kỳ (chỉ đọc) phục vụ màn hình Company 360°.
   */
  async getCompanyContactsForCareerCenter(
    companyId: string,
    query: QueryCompanyContactsDto,
  ) {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: { id: true },
    });

    if (!company) {
      throw new NotFoundException(
        `Không tìm thấy doanh nghiệp với mã định danh ${companyId}.`,
      );
    }

    return this.queryContactsByCompanyId(company.id, query);
  }

  /**
   * Career Center xem chi tiết một người liên hệ của doanh nghiệp (chỉ đọc) phục vụ màn hình Company 360°.
   */
  async getCompanyContactDetailForCareerCenter(
    companyId: string,
    contactId: string,
  ) {
    const contact = await this.prisma.companyContact.findFirst({
      where: {
        id: contactId,
        companyId,
      },
      select: COMPANY_CONTACT_SELECT,
    });

    if (!contact) {
      throw new NotFoundException(
        `Không tìm thấy người liên hệ với mã định danh ${contactId} thuộc doanh nghiệp ${companyId}.`,
      );
    }

    return this.mapCompanyContactResponse(contact);
  }

  /**
   * Career Center cập nhật trạng thái quan hệ hợp tác đối tác (relationship_status).
   * Hoàn toàn độc lập với verification_status và không tự động nhảy trạng thái.
   */
  async updateCompanyRelationship(
    context: UpdateCompanyRelationshipContext,
    dto: UpdateCompanyRelationshipDto,
  ) {
    const { companyId, actorUserId, ipAddress } = context;

    return this.prisma.$transaction(async (tx) => {
      // 1. Khóa bi quan mức dòng (FOR UPDATE) để ngăn xung đột đồng thời
      // và bảo đảm giá trị oldValues trong Audit Log luôn chính xác 100%.
      const lockedRows = await tx.$queryRaw<
        Array<{
          id: string;
          name: string;
          verification_status: CompanyVerificationStatus;
          relationship_status: CompanyRelationshipStatus;
        }>
      >`
        SELECT id, name, verification_status, relationship_status
        FROM public.companies
        WHERE id = ${companyId}::uuid
        FOR UPDATE
      `;

      if (!lockedRows || lockedRows.length === 0) {
        throw new NotFoundException('Không tìm thấy doanh nghiệp.');
      }

      const currentCompany = lockedRows[0];
      const previousRelationshipStatus = currentCompany.relationship_status;

      // 2. Xử lý idempotent: nếu trạng thái mới trùng với trạng thái hiện tại,
      // trả về dữ liệu hiện tại mà không tạo bản ghi Audit Log dư thừa.
      if (previousRelationshipStatus === dto.relationshipStatus) {
        const existing = await tx.company.findUniqueOrThrow({
          where: { id: companyId },
          select: {
            id: true,
            name: true,
            verificationStatus: true,
            relationshipStatus: true,
            updatedAt: true,
          },
        });

        return {
          id: existing.id,
          name: existing.name,
          verificationStatus: existing.verificationStatus,
          previousRelationshipStatus,
          relationshipStatus: existing.relationshipStatus,
          isChanged: false,
          updatedAt: existing.updatedAt,
        };
      }

      // 3. Cập nhật relationship_status (giữ nguyên verification_status và các trường khác)
      const updatedCompany = await tx.company.update({
        where: { id: companyId },
        data: {
          relationshipStatus: dto.relationshipStatus,
        },
        select: {
          id: true,
          name: true,
          verificationStatus: true,
          relationshipStatus: true,
          updatedAt: true,
        },
      });

      // 4. Ghi nhận nhật ký kiểm toán vào bảng activity_logs
      await tx.activityLog.create({
        data: {
          actorUserId,
          action: 'UPDATE_COMPANY_RELATIONSHIP',
          resourceType: 'COMPANY',
          resourceId: companyId,
          oldValues: {
            relationshipStatus: previousRelationshipStatus,
          },
          newValues: {
            relationshipStatus: updatedCompany.relationshipStatus,
            ...(dto.reason ? { reason: dto.reason } : {}),
          },
          ipAddress: ipAddress ? ipAddress.slice(0, 45) : null,
        },
      });

      return {
        id: updatedCompany.id,
        name: updatedCompany.name,
        verificationStatus: updatedCompany.verificationStatus,
        previousRelationshipStatus,
        relationshipStatus: updatedCompany.relationshipStatus,
        isChanged: true,
        updatedAt: updatedCompany.updatedAt,
      };
    });
  }

  /**
   * Career Center xem màn hình tổng hợp Company 360°:
   * - Truy vấn toàn bộ hồ sơ doanh nghiệp, logo, danh bạ liên hệ và lịch sử thẩm định
   *   trong 01 lần gọi Prisma duy nhất để tránh lỗi N+1 query.
   * - Chuẩn hóa cấu trúc khung response kèm section status cho các phân hệ liên quan.
   */
  async getCompany360ForCareerCenter(companyId: string) {
    // 1. Truy vấn tập trung toàn bộ dữ liệu hồ sơ, danh bạ và lịch sử thẩm định
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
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
        logoFile: {
          select: {
            storageKey: true,
          },
        },
        contacts: {
          orderBy: [
            { isActive: 'desc' },
            { isPrimary: 'desc' },
            { createdAt: 'asc' },
            { id: 'asc' },
          ],
          select: COMPANY_CONTACT_SELECT,
        },
        verificationRequests: {
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          select: {
            id: true,
            status: true,
            reason: true,
            createdAt: true,
            reviewedAt: true,
            submitter: {
              select: {
                id: true,
                email: true,
              },
            },
            reviewer: {
              select: {
                id: true,
                email: true,
              },
            },
          },
        },
      },
    });

    if (!company) {
      throw new NotFoundException(
        `Không tìm thấy doanh nghiệp với mã định danh ${companyId}.`,
      );
    }

    // 2. Sinh Presigned URL tạm thời cho logo (không để lộ storageKey nội bộ)
    const logoUrl = await this.resolveLogoUrl(company.logoFile?.storageKey);

    // 3. Tổng hợp Khối 2: Thẩm định pháp nhân
    const latestRequest = company.verificationRequests[0] ?? null;
    const hasPendingRequest = company.verificationRequests.some(
      (req) => req.status === VerificationRequestStatus.PENDING,
    );

    const { displayVerificationState, displayVerificationLabel } =
      this.computeDerivedDisplayState(
        company.verificationStatus,
        hasPendingRequest,
      );

    const approvedCount = company.verificationRequests.filter(
      (req) => req.status === VerificationRequestStatus.APPROVED,
    ).length;
    const rejectedCount = company.verificationRequests.filter(
      (req) => req.status === VerificationRequestStatus.REJECTED,
    ).length;
    const pendingCount = company.verificationRequests.filter(
      (req) => req.status === VerificationRequestStatus.PENDING,
    ).length;

    // 4. Tổng hợp Khối 3: Danh bạ người liên hệ
    const mappedContacts = company.contacts.map((contact) =>
      this.mapCompanyContactResponse(contact),
    );
    const activeContacts = mappedContacts.filter((c) => c.isActive);
    const primaryContact =
      activeContacts.find((c) => c.isPrimary) ?? activeContacts[0] ?? null;
    const inactiveCount = mappedContacts.length - activeContacts.length;
    const accountLinkedCount = activeContacts.filter(
      (c) => c.hasAccount,
    ).length;

    // 5. Chuẩn hóa bản đồ trạng thái từng phân vùng phục vụ giao diện Company 360°
    const sectionsStatus: Record<string, Company360SectionStatus> = {
      companySummary: 'READY',
      verification: 'READY',
      contacts: 'READY',
      relationship: 'READY',
      jobs: 'NOT_IMPLEMENTED',
      recruitment: 'NOT_IMPLEMENTED',
      crmEngagement: 'NOT_IMPLEMENTED',
    };

    return {
      companyId: company.id,
      generatedAt: new Date().toISOString(),
      sectionsStatus,

      // Khối 1: Thông tin hồ sơ doanh nghiệp
      companySummary: {
        status: 'READY' as const,
        ownerModule: 'MODULE_05_COMPANY_CRM',
        navigationLink: `/career-center/companies/${company.id}`,
        data: {
          id: company.id,
          name: company.name,
          taxCode: company.taxCode,
          email: company.email,
          phone: company.phone,
          website: company.website,
          address: company.address,
          industry: company.industry,
          companySize: company.companySize,
          description: company.description,
          logoFileId: company.logoFileId,
          logoUrl,
          createdAt: company.createdAt,
          updatedAt: company.updatedAt,
        },
      },

      // Khối 2: Trạng thái & lịch sử thẩm định pháp nhân
      verification: {
        status: 'READY' as const,
        ownerModule: 'MODULE_04_COMPANY_VERIFICATION',
        navigationLink: `/career-center/approvals/companies`,
        data: {
          verificationStatus: company.verificationStatus,
          displayVerificationState,
          displayVerificationLabel,
          isEligibleToRecruit:
            company.verificationStatus === CompanyVerificationStatus.APPROVED,
          latestRequest: latestRequest
            ? {
                requestId: latestRequest.id,
                status: latestRequest.status,
                reason: latestRequest.reason,
                submittedAt: latestRequest.createdAt,
                reviewedAt: latestRequest.reviewedAt,
                submitter: latestRequest.submitter,
                reviewer: latestRequest.reviewer,
              }
            : null,
          submissionStats: {
            totalSubmissions: company.verificationRequests.length,
            approvedCount,
            rejectedCount,
            pendingCount,
          },
          history: company.verificationRequests.map((item) => ({
            requestId: item.id,
            status: item.status,
            reason: item.reason,
            submittedAt: item.createdAt,
            reviewedAt: item.reviewedAt,
            submitter: item.submitter,
            reviewer: item.reviewer,
          })),
        },
      },

      // Khối 3: Danh bạ người liên hệ
      contacts: {
        status: 'READY' as const,
        ownerModule: 'MODULE_05_COMPANY_CRM',
        navigationLink: `/career-center/companies/${company.id}/contacts`,
        data: {
          primaryContact,
          summary: {
            totalContacts: mappedContacts.length,
            activeCount: activeContacts.length,
            inactiveCount,
            accountLinkedCount,
          },
          items: mappedContacts,
        },
      },

      // Khối 4: Trạng thái quan hệ hợp tác đối tác
      relationship: {
        status: 'READY' as const,
        ownerModule: 'MODULE_05_COMPANY_CRM',
        navigationLink: `/career-center/companies/${company.id}`,
        data: {
          relationshipStatus: company.relationshipStatus,
          relationshipLabel:
            COMPANY_RELATIONSHIP_LABELS[company.relationshipStatus],
          availableStatuses: Object.values(CompanyRelationshipStatus),
          updatedAt: company.updatedAt,
        },
      },

      // Khung chờ tích hợp Khối 5: Quản lý tin tuyển dụng
      jobs: {
        status: 'NOT_IMPLEMENTED' as const,
        ownerModule: 'MODULE_06_JOB_MANAGEMENT',
        targetSprint: 'Sprint 3',
        navigationLink: `/career-center/jobs?companyId=${company.id}`,
        data: null,
      },

      // Khung chờ tích hợp Khối 6: Phễu ứng tuyển & Phỏng vấn
      recruitment: {
        status: 'NOT_IMPLEMENTED' as const,
        ownerModule: 'MODULE_08_09_10_RECRUITMENT',
        targetSprint: 'Sprint 4',
        navigationLink: `/career-center/applications?companyId=${company.id}`,
        data: null,
      },

      // Khung chờ tích hợp Khối 7: Nhật ký tương tác & Nhắc việc CRM
      crmEngagement: {
        status: 'NOT_IMPLEMENTED' as const,
        ownerModule: 'MODULE_11_CRM_INTERACTION',
        targetSprint: 'Sprint 5',
        navigationLink: `/career-center/companies/${company.id}/interactions`,
        data: null,
      },
    };
  }

  /**
   * System Admin chuyển giao quyền sở hữu tài khoản doanh nghiệp cho nhân sự đại diện mới
   * khi nhân sự cũ nghỉ việc / không bàn giao mật khẩu, bảo toàn toàn bộ lịch sử và trạng thái công ty.
   */
  async transferCompanyOwnership(
    context: TransferCompanyOwnershipContext,
    dto: TransferCompanyOwnershipDto,
  ) {
    const { companyId, actorUserId, ipAddress } = context;
    const normalizedNewEmail = dto.newOwnerEmail.trim().toLowerCase();
    const shouldLockPreviousUsers = dto.lockPreviousUsers ?? true;

    return this.prisma.$transaction(async (tx) => {
      // 1. Khóa bản ghi doanh nghiệp mức dòng (FOR UPDATE) để ngăn xung đột đồng thời
      const lockedCompanies = await tx.$queryRaw<
        Array<{
          id: string;
          name: string;
          tax_code: string | null;
          verification_status: CompanyVerificationStatus;
          relationship_status: CompanyRelationshipStatus;
        }>
      >`
        SELECT id, name, tax_code, verification_status, relationship_status
        FROM public.companies
        WHERE id = ${companyId}::uuid
        FOR UPDATE
      `;

      if (!lockedCompanies || lockedCompanies.length === 0) {
        throw new NotFoundException(
          `Không tìm thấy doanh nghiệp với mã định danh ${companyId}.`,
        );
      }

      const company = lockedCompanies[0];

      // 2. Lấy danh sách các liên hệ đang gắn tài khoản đăng nhập của doanh nghiệp
      const previousAccountContacts = await tx.companyContact.findMany({
        where: {
          companyId: company.id,
          userId: { not: null },
        },
        select: {
          id: true,
          userId: true,
          fullName: true,
          email: true,
          isPrimary: true,
          isActive: true,
        },
      });

      const previousUserIds = Array.from(
        new Set(
          previousAccountContacts
            .map((c) => c.userId)
            .filter((id): id is string => Boolean(id)),
        ),
      );

      // 3. Tạo tài khoản User mới với vai trò EMPLOYER (bắt buộc đổi mật khẩu khi đăng nhập lần đầu)
      const createdUser =
        await this.authService.createUserWithRoleInTransaction(tx, {
          email: normalizedNewEmail,
          password: dto.temporaryPassword,
          roleCode: 'EMPLOYER',
          mustChangePassword: true,
        });

      // 4. Khóa tài khoản đăng nhập cũ để thu hồi quyền truy cập ngay lập tức
      if (shouldLockPreviousUsers && previousUserIds.length > 0) {
        await tx.user.updateMany({
          where: {
            id: { in: previousUserIds },
          },
          data: {
            status: UserStatus.LOCKED,
          },
        });
      }

      // 5. Hạ cờ Primary của toàn bộ danh bạ cũ và vô hiệu hóa mềm các liên hệ gắn tài khoản cũ
      await tx.companyContact.updateMany({
        where: {
          companyId: company.id,
          isPrimary: true,
        },
        data: {
          isPrimary: false,
        },
      });

      if (previousAccountContacts.length > 0) {
        await tx.companyContact.updateMany({
          where: {
            id: { in: previousAccountContacts.map((c) => c.id) },
          },
          data: {
            isActive: false,
            isPrimary: false,
          },
        });
      }

      // 6. Tạo bản ghi Primary Contact mới liên kết với tài khoản EMPLOYER mới
      const newOwnerContact = await tx.companyContact.create({
        data: {
          companyId: company.id,
          userId: createdUser.id,
          fullName: dto.fullName.trim(),
          email: normalizedNewEmail,
          phone: dto.phone ?? null,
          position: dto.position ?? null,
          isPrimary: true,
          isActive: true,
        },
        select: COMPANY_CONTACT_SELECT,
      });

      // 7. Ghi nhận nhật ký kiểm toán chi tiết thao tác chuyển giao quyền sở hữu
      await tx.activityLog.create({
        data: {
          actorUserId,
          action: 'TRANSFER_COMPANY_OWNERSHIP',
          resourceType: 'COMPANY',
          resourceId: company.id,
          oldValues: {
            previousAccountContacts: previousAccountContacts.map((c) => ({
              contactId: c.id,
              userId: c.userId,
              fullName: c.fullName,
              email: c.email,
              wasPrimary: c.isPrimary,
              wasActive: c.isActive,
            })),
            lockedPreviousUserIds: shouldLockPreviousUsers
              ? previousUserIds
              : [],
          },
          newValues: {
            newOwnerUserId: createdUser.id,
            newOwnerEmail: createdUser.email,
            newOwnerContactId: newOwnerContact.id,
            newOwnerFullName: newOwnerContact.fullName,
            mustChangePassword: true,
            reason: dto.reason.trim(),
          },
          ipAddress: ipAddress ? ipAddress.slice(0, 45) : null,
        },
      });

      return {
        company: {
          id: company.id,
          name: company.name,
          taxCode: company.tax_code,
          verificationStatus: company.verification_status,
          relationshipStatus: company.relationship_status,
        },
        newOwnerUser: {
          id: createdUser.id,
          email: createdUser.email,
          status: createdUser.status,
          mustChangePassword: createdUser.mustChangePassword,
          roles: createdUser.roles,
        },
        newOwnerContact: this.mapCompanyContactResponse(newOwnerContact),
        lockedPreviousUserIds: shouldLockPreviousUsers ? previousUserIds : [],
        deactivatedPreviousContactIds: previousAccountContacts.map((c) => c.id),
      };
    });
  }

  // =====================================================================
  // 6. PRIVATE HELPERS (OWNERSHIP, GUARDS, QUERY & MAPPERS)
  // =====================================================================

  /**
   * Sinh Presigned URL tạm thời (1 giờ) cho logo từ bucket MinIO private;
   * không để lộ storageKey ra ngoài response.
   * Mở public để JobDiscoveryService (Module 07) tái sử dụng thay vì lặp logic bucket/TTL.
   */
  async resolveLogoUrl(storageKey?: string | null): Promise<string | null> {
    if (!storageKey) return null;
    try {
      const bucket = process.env.MINIO_DEFAULT_BUCKET || 'agu-crm-storage';
      return await this.storageService.getFileUrl(bucket, storageKey, 3600);
    } catch (error) {
      this.logger.warn(
        `Không thể tạo Presigned URL cho logo doanh nghiệp [${storageKey}]:`,
        error,
      );
      return null;
    }
  }

  /**
   * Xác định Company thuộc quyền sở hữu của Employer hiện tại thông qua liên kết CompanyContact đang hoạt động.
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
            logoFile: {
              select: {
                id: true,
                originalName: true,
                storageKey: true,
                mimeType: true,
                sizeBytes: true,
              },
            },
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
   * Kiểm tra hồ sơ có được phép chỉnh sửa hay không.
   * - Cho phép chỉnh sửa khi PENDING (chưa có request PENDING), REJECTED hoặc APPROVED.
   * - Chặn chỉnh sửa khi SUSPENDED hoặc PENDING đang có yêu cầu chờ Career Center thẩm định.
   */
  private async ensureCompanyProfileEditable(
    db: PrismaClientOrTx,
    companyId: string,
  ): Promise<void> {
    const company = await db.company.findUniqueOrThrow({
      where: { id: companyId },
      select: {
        id: true,
        verificationStatus: true,
      },
    });

    if (company.verificationStatus === CompanyVerificationStatus.SUSPENDED) {
      throw new ConflictException(
        'Hồ sơ doanh nghiệp đang tạm ngưng hoạt động, không thể chỉnh sửa.',
      );
    }

    if (company.verificationStatus === CompanyVerificationStatus.PENDING) {
      const activePendingRequest =
        await db.companyVerificationRequest.findFirst({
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
  }

  /**
   * Chặn thay đổi danh bạ người liên hệ khi doanh nghiệp đang bị tạm ngưng (SUSPENDED).
   */
  private ensureCompanyNotSuspended(
    verificationStatus: CompanyVerificationStatus,
  ): void {
    if (verificationStatus === CompanyVerificationStatus.SUSPENDED) {
      throw new ConflictException(
        'Hồ sơ doanh nghiệp đang tạm ngưng hoạt động, không thể thay đổi danh bạ người liên hệ.',
      );
    }
  }

  /**
   * Suy diễn trạng thái hiển thị dẫn xuất từ verificationStatus và trạng thái yêu cầu PENDING hiện tại.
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
   * Truy vấn danh sách người liên hệ có phân trang, tìm kiếm và lọc trạng thái theo companyId.
   */
  private async queryContactsByCompanyId(
    companyId: string,
    query: QueryCompanyContactsDto,
  ) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const statusFilter = query.status ?? 'ACTIVE';
    const search = query.search?.trim();

    const where: Prisma.CompanyContactWhereInput = {
      companyId,
      ...(statusFilter === 'ACTIVE'
        ? { isActive: true }
        : statusFilter === 'INACTIVE'
          ? { isActive: false }
          : {}),
      ...(search
        ? {
            OR: [
              { fullName: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
              { phone: { contains: search, mode: 'insensitive' } },
              { position: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [total, records, activePrimaryContact] =
      await this.prisma.$transaction([
        this.prisma.companyContact.count({ where }),
        this.prisma.companyContact.findMany({
          where,
          orderBy: [
            { isPrimary: 'desc' },
            { isActive: 'desc' },
            { createdAt: 'asc' },
            { id: 'asc' },
          ],
          skip: (page - 1) * limit,
          take: limit,
          select: COMPANY_CONTACT_SELECT,
        }),
        this.prisma.companyContact.findFirst({
          where: {
            companyId,
            isActive: true,
            isPrimary: true,
          },
          select: {
            id: true,
          },
        }),
      ]);

    return {
      items: records.map((item) => this.mapCompanyContactResponse(item)),
      primaryContactId: activePrimaryContact?.id ?? null,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Che mờ một phần địa chỉ email để bảo vệ quyền riêng tư khi hướng dẫn liên hệ trùng mã số thuế.
   * Ví dụ: "hr.companya@techagu.vn" -> "hr***@techagu.vn"
   */
  private maskEmailAddress(email: string): string {
    const [localPart, domain] = email.split('@');
    if (!localPart || !domain) return '***';
    const visiblePrefix =
      localPart.length <= 2 ? localPart.slice(0, 1) : localPart.slice(0, 2);
    return `${visiblePrefix}***@${domain}`;
  }

  /**
   * Kiểm tra trùng lặp Mã số thuế và ném lỗi 409 (E02) kèm email che mờ của đầu mối quản lý hiện tại.
   */
  private async throwIfTaxCodeExists(
    db: PrismaClientOrTx,
    taxCode: string,
    excludeCompanyId?: string,
  ): Promise<void> {
    const existingCompany = await db.company.findFirst({
      where: {
        taxCode,
        ...(excludeCompanyId ? { id: { not: excludeCompanyId } } : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        contacts: {
          where: { isActive: true },
          orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
          take: 1,
          select: { email: true },
        },
      },
    });

    if (!existingCompany) return;

    const rawContactEmail =
      existingCompany.contacts[0]?.email || existingCompany.email;
    const maskedContactEmail = this.maskEmailAddress(rawContactEmail);

    throw new ConflictException({
      message: `Mã số thuế ${taxCode} đã được đăng ký cho doanh nghiệp "${existingCompany.name}" (đầu mối quản lý: ${maskedContactEmail}). Vui lòng liên hệ đồng nghiệp này để sử dụng chung tài khoản hoặc liên hệ Trung tâm Hướng nghiệp AGU để được hỗ trợ chuyển giao quyền quản trị.`,
      errorCode: 'E02',
      details: {
        existingCompanyName: existingCompany.name,
        maskedContactEmail,
      },
    });
  }

  /**
   * Chuẩn hóa dữ liệu trả về của một bản ghi CompanyContact kèm cờ nhận diện đã gắn tài khoản hay chưa.
   */
  private mapCompanyContactResponse(contact: CompanyContactRecord) {
    return {
      ...contact,
      hasAccount: Boolean(contact.userId),
    };
  }

  /**
   * Kiểm tra lỗi vi phạm ràng buộc duy nhất (Unique Constraint P2002) của Prisma.
   */
  private isPrismaUniqueConstraintError(error: unknown): boolean {
    return (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    );
  }
}
