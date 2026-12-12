import {
  Injectable,
  ConflictException,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
  UnprocessableEntityException,
  InternalServerErrorException,
  HttpException,
  Logger,
} from '@nestjs/common';
import {
  Prisma,
  CompanyVerificationStatus,
  CompanyRelationshipStatus,
  VerificationRequestStatus,
} from '@prisma/client';
import { randomUUID } from 'crypto';
import * as path from 'path';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { StorageService } from '../../../infrastructure/storage/storage.service';
import { VerifyCompanyDto } from '../dto/verify-company.dto';
import { UpdateCompanyProfileDto } from '../dto/update-company-profile.dto';
import { QueryCompanyVerificationsDto } from '../dto/query-company-verifications.dto';
import { NotificationService } from '../../notification/services/notification.service';
import {
  LOGO_MIME_TO_EXT,
  type AllowedLogoMimeType,
} from '../pipes/company-logo-validation.pipe';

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

type PrismaClientOrTx = PrismaService | Prisma.TransactionClient;

@Injectable()
export class CompanyService {
  private readonly logger = new Logger(CompanyService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService: StorageService,
    private readonly notificationService: NotificationService,
  ) { }

  /**
   * Helper nội bộ: Sinh Presigned URL tạm thời (1 giờ) cho logo từ bucket MinIO private.
   * Không bao giờ để lộ storageKey ra ngoài response.
   */
  private async resolveLogoUrl(
    storageKey?: string | null,
  ): Promise<string | null> {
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
   * Helper nội bộ: Kiểm tra hồ sơ có được phép chỉnh sửa hay không (FR-CVR-03 & OQ-03).
   * Nhất quán 100% với `canEditProfile`: chỉ cho phép sửa khi PENDING (chưa có request PENDING) hoặc REJECTED.
   * Hỗ trợ chạy cả ngoài transaction (pre-check) lẫn bên trong transaction sau khi khóa hàng FOR UPDATE.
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

    if (company.verificationStatus === CompanyVerificationStatus.APPROVED) {
      throw new ConflictException(
        'Hồ sơ doanh nghiệp đã được xác minh (APPROVED), không thể chỉnh sửa qua luồng tiền thẩm định.',
      );
    }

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
   * Khởi tạo hồ sơ pháp nhân PENDING, yêu cầu xét duyệt đầu tiên và Initial Primary Contact
   * bên trong Database Transaction của Orchestrator.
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

    const canEditProfile =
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
   * - Khóa hàng mức dòng (FOR UPDATE) trong transaction để tránh xung đột với Submit đồng thời.
   * - Kiểm tra quyền sở hữu `logoFileId` thuộc về `context.userId`.
   */
  async updateMyCompanyProfile(
    context: EmployerActionContext,
    dto: UpdateCompanyProfileDto,
  ) {
    const company = await this.resolveOwnedCompanyOrThrow(context.userId);

    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM public.companies WHERE id = ${company.id}::uuid FOR UPDATE`;
        await this.ensureCompanyProfileEditable(tx, company.id);

        if (dto.taxCode !== undefined && dto.taxCode !== null) {
          const duplicateTaxCode = await tx.company.findFirst({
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

        await tx.company.update({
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
   * FR-CVR-03 & SEC-CVR-05: Employer tải lên logo doanh nghiệp lên MinIO (bucket private)
   * và cập nhật `companies.logo_file_id` kèm khóa FOR UPDATE + cơ chế dọn file cũ / bù trừ lỗi.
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
              ipAddress: context.ipAddress ? context.ipAddress.slice(0, 45) : null,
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
      // Cơ chế bù trừ (Compensating Cleanup) xóa tệp mồ côi trên MinIO nếu DB thất bại hoặc dính race condition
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
   * FR-CVR-04 (Submit) & FR-CVR-08 (Resubmit):
   * Employer gửi yêu cầu xét duyệt hồ sơ doanh nghiệp tới Career Center.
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

  /**
   * FR-CVR-05 (Review Queue):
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
   * FR-CVR-05 (Chi tiết hồ sơ xét duyệt theo requestId):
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
   * FR-CVR-05 (Chi tiết hồ sơ xét duyệt theo companyId):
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
   * Public Contract (Module 04 - TASK-S2-13, FR-CVR-06 & FR-CVR-07):
   * Career Center phê duyệt (APPROVED) hoặc từ chối (REJECTED) hồ sơ doanh nghiệp.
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

    // 4. Phát sự kiện thông báo In-app tới đại diện doanh nghiệp (FR-CVR-10 & BR-NOT-12)
    // Thực thi sau khi transaction đã commit; cô lập lỗi để không làm hỏng kết quả xét duyệt.
    try {
      const activeContacts = await this.prisma.companyContact.findMany({
        where: {
          companyId: company.id,
          isActive: true,
          userId: { not: null },
        },
        orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
        select: { userId: true },
      });

      const recipientUserIds = Array.from(
        new Set(
          activeContacts
            .map((c) => c.userId)
            .filter((id): id is string => Boolean(id)),
        ),
      );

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
        `Không thể gửi thông báo xét duyệt cho companyId=${company.id}: ${error instanceof Error ? error.message : String(error)
        }`,
      );
    }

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