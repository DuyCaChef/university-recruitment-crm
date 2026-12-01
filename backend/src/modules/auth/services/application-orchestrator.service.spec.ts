import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ConflictException } from '@nestjs/common';
import {
  CompanyRelationshipStatus,
  CompanyVerificationStatus,
  UserStatus,
} from '@prisma/client';
import { ApplicationOrchestratorService } from './application-orchestrator.service';
import { AuthService } from './auth.service';
import { CompanyService } from '../../company/services/company.service';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { AuditLogService } from '../../../infrastructure/audit/audit-log.service';
import { RegisterCompanyDto } from '../dto/register-company.dto';

describe('ApplicationOrchestratorService (TASK-S2-12)', () => {
  let orchestrator: ApplicationOrchestratorService;

  const mockTx = {};
  const mockPrismaService = {
    $transaction: jest.fn((callback: (tx: unknown) => Promise<unknown>) =>
      callback(mockTx),
    ),
  };

  const mockAuthService = {
    createUserWithRoleInTransaction: jest.fn(),
  };

  const mockCompanyService = {
    createCompanyWithInitialContactInTransaction: jest.fn(),
  };

  const mockAuditLogService = {
    record: jest.fn(),
  };

  const validDto: RegisterCompanyDto = {
    email: 'hr@agu-partner.vn',
    password: 'Password@123',
    confirmPassword: 'Password@123',
    name: 'Công ty TNHH Phần mềm An Giang',
    companyEmail: 'info@agu-partner.vn',
    taxCode: '1601234567',
    companyPhone: '02963851234',
    website: 'https://agu-partner.vn',
    address: 'TP. Long Xuyên, An Giang',
    description: 'Đối tác tuyển dụng sinh viên AGU',
    fullName: 'Trần Văn Hùng',
    representativePhone: '0918123456',
    position: 'HR Manager',
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ApplicationOrchestratorService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: AuthService, useValue: mockAuthService },
        { provide: CompanyService, useValue: mockCompanyService },
        { provide: AuditLogService, useValue: mockAuditLogService },
      ],
    }).compile();

    orchestrator = module.get<ApplicationOrchestratorService>(
      ApplicationOrchestratorService,
    );
  });

  it('tạo thành công User EMPLOYER, Company trạng thái PENDING và Initial Contact trong 1 transaction', async () => {
    const createdUser = {
      id: '11111111-1111-1111-1111-111111111111',
      email: 'hr@agu-partner.vn',
      status: UserStatus.ACTIVE,
      mustChangePassword: false,
      roles: ['EMPLOYER'],
      createdAt: new Date(),
    };

    const createdCompany = {
      id: '22222222-2222-2222-2222-222222222222',
      name: validDto.name,
      taxCode: validDto.taxCode ?? null,
      email: validDto.companyEmail,
      phone: validDto.companyPhone ?? null,
      website: validDto.website ?? null,
      address: validDto.address ?? null,
      description: validDto.description ?? null,
      verificationStatus: CompanyVerificationStatus.PENDING,
      relationshipStatus: CompanyRelationshipStatus.NEW,
      createdAt: new Date(),
    };

    const createdContact = {
      id: '33333333-3333-3333-3333-333333333333',
      companyId: createdCompany.id,
      userId: createdUser.id,
      fullName: validDto.fullName,
      email: validDto.email,
      phone: validDto.representativePhone ?? null,
      position: validDto.position ?? null,
      isPrimary: true,
      isActive: true,
      createdAt: new Date(),
    };

    mockAuthService.createUserWithRoleInTransaction.mockResolvedValue(
      createdUser,
    );
    mockCompanyService.createCompanyWithInitialContactInTransaction.mockResolvedValue(
      {
        company: createdCompany,
        contact: createdContact,
      },
    );

    const response = await orchestrator.registerCompany(validDto);

    expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(1);
    expect(
      mockAuthService.createUserWithRoleInTransaction,
    ).toHaveBeenCalledWith(mockTx, {
      email: 'hr@agu-partner.vn',
      password: 'Password@123',
      roleCode: 'EMPLOYER',
      mustChangePassword: false,
    });
    expect(
      mockCompanyService.createCompanyWithInitialContactInTransaction,
    ).toHaveBeenCalledWith(mockTx, {
      userId: createdUser.id,
      company: expect.objectContaining({
        name: validDto.name,
        taxCode: validDto.taxCode,
        email: 'info@agu-partner.vn',
      }),
      initialContact: {
        fullName: validDto.fullName,
        email: 'hr@agu-partner.vn',
        phone: validDto.representativePhone,
        position: validDto.position,
      },
    });
    expect(response.statusCode).toBe(201);
    expect(response.data.company.verificationStatus).toBe(
      CompanyVerificationStatus.PENDING,
    );
    expect(response.data.contact.isPrimary).toBe(true);
    expect(mockAuditLogService.record).toHaveBeenCalledWith(
      expect.objectContaining({
        actorUserId: createdUser.id,
        action: 'REGISTER_COMPANY',
        resourceType: 'COMPANY',
        resourceId: createdCompany.id,
      }),
    );
  });

  it('từ chối ngay 400 BadRequest nếu confirmPassword không khớp mà không mở transaction', async () => {
    await expect(
      orchestrator.registerCompany({
        ...validDto,
        confirmPassword: 'DifferentPassword@123',
      }),
    ).rejects.toThrow(BadRequestException);

    expect(mockPrismaService.$transaction).not.toHaveBeenCalled();
  });

  it('lan truyền lỗi ConflictException (E02) để Prisma rollback toàn bộ giao dịch khi trùng mã số thuế', async () => {
    mockAuthService.createUserWithRoleInTransaction.mockResolvedValue({
      id: '11111111-1111-1111-1111-111111111111',
      email: 'hr@agu-partner.vn',
      status: UserStatus.ACTIVE,
      mustChangePassword: false,
      roles: ['EMPLOYER'],
      createdAt: new Date(),
    });
    mockCompanyService.createCompanyWithInitialContactInTransaction.mockRejectedValue(
      new ConflictException({
        message: 'Mã số thuế trùng',
        errorCode: 'E02',
      }),
    );

    await expect(orchestrator.registerCompany(validDto)).rejects.toThrow(
      ConflictException,
    );
    expect(mockAuditLogService.record).not.toHaveBeenCalled();
  });
});
