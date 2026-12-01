import { Injectable, ConflictException } from '@nestjs/common';
import {
  Prisma,
  CompanyVerificationStatus,
  CompanyRelationshipStatus,
} from '@prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';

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
}
