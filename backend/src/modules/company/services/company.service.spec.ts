import { Test, TestingModule } from '@nestjs/testing';
import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    NotFoundException,
    UnprocessableEntityException,
} from '@nestjs/common';
import {
    CompanyRelationshipStatus,
    CompanyVerificationStatus,
    VerificationRequestStatus,
} from '@prisma/client';
import { CompanyService } from './company.service';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { StorageService } from '../../../infrastructure/storage/storage.service';
import { NotificationService } from '../../notification/services/notification.service';

describe('CompanyService (Module 04 - NFR-CVR-07)', () => {
    let service: CompanyService;

    const employerUserId = '11111111-1111-1111-1111-111111111111';
    const reviewerUserId = '22222222-2222-2222-2222-222222222222';
    const companyId = '33333333-3333-3333-3333-333333333333';
    const requestId = '44444444-4444-4444-4444-444444444444';

    const baseCompanyRecord = {
        id: companyId,
        name: 'Công ty TNHH Phần mềm An Giang',
        taxCode: '1601234567',
        email: 'hr@agu-software.vn',
        phone: '02963850001',
        website: 'https://agu-software.vn',
        address: 'TP. Long Xuyên, An Giang',
        industry: 'Công nghệ thông tin',
        companySize: '51-200',
        description: 'Doanh nghiệp đối tác tuyển dụng sinh viên AGU',
        logoFileId: null,
        logoFile: null,
        verificationStatus: CompanyVerificationStatus.PENDING,
        relationshipStatus: CompanyRelationshipStatus.NEW,
        createdAt: new Date('2026-12-01T08:00:00.000Z'),
        updatedAt: new Date('2026-12-01T08:00:00.000Z'),
    };

    const mockTx = {
        $queryRaw: jest.fn(),
        company: {
            findUnique: jest.fn(),
            findUniqueOrThrow: jest.fn(),
            findFirst: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
            updateMany: jest.fn(),
            count: jest.fn(),
        },
        companyContact: {
            create: jest.fn(),
        },
        companyVerificationRequest: {
            findFirst: jest.fn(),
            findUniqueOrThrow: jest.fn(),
            create: jest.fn(),
            updateMany: jest.fn(),
        },
        file: {
            findUnique: jest.fn(),
            create: jest.fn(),
            delete: jest.fn(),
        },
        activityLog: {
            create: jest.fn(),
        },
    };

    const mockPrismaService = {
        $transaction: jest.fn(
            (
                arg:
                    | ((tx: typeof mockTx) => Promise<unknown>)
                    | Array<Promise<unknown>>,
            ) => (Array.isArray(arg) ? Promise.all(arg) : arg(mockTx)),
        ),
        company: {
            findUnique: jest.fn(),
            findUniqueOrThrow: jest.fn(),
        },
        companyContact: {
            findFirst: jest.fn(),
            findMany: jest.fn(),
        },
        companyVerificationRequest: {
            findFirst: jest.fn(),
            findMany: jest.fn(),
            findUnique: jest.fn(),
            count: jest.fn(),
        },
    };

    const mockStorageService = {
        uploadFile: jest.fn(),
        getFileUrl: jest.fn(),
        deleteFile: jest.fn(),
    };

    const mockNotificationService = {
        createNotification: jest.fn(),
    };

    beforeEach(async () => {
        jest.clearAllMocks();

        mockPrismaService.$transaction.mockImplementation(
            (
                arg:
                    | ((tx: typeof mockTx) => Promise<unknown>)
                    | Array<Promise<unknown>>,
            ) => (Array.isArray(arg) ? Promise.all(arg) : arg(mockTx)),
        );

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                CompanyService,
                { provide: PrismaService, useValue: mockPrismaService },
                { provide: StorageService, useValue: mockStorageService },
                { provide: NotificationService, useValue: mockNotificationService },
            ],
        }).compile();

        service = module.get<CompanyService>(CompanyService);
    });

    describe('createCompanyWithInitialContactInTransaction', () => {
        it('tạo request PENDING đầu tiên trong cùng transaction với company và primary contact', async () => {
            const createdCompany = {
                ...baseCompanyRecord,
            };
            const createdContact = {
                id: '55555555-5555-5555-5555-555555555555',
                companyId,
                userId: employerUserId,
                fullName: 'Nguyễn Văn An',
                email: 'employer@example.com',
                phone: null,
                position: null,
                isPrimary: true,
                isActive: true,
                createdAt: new Date(),
            };
            const createdRequest = {
                id: requestId,
                companyId,
                status: VerificationRequestStatus.PENDING,
                reason: null,
                reviewedBy: null,
                reviewedAt: null,
                createdAt: new Date(),
            };
            mockTx.company.findUnique.mockResolvedValue(null);
            mockTx.company.create.mockResolvedValue(createdCompany);
            mockTx.companyContact.create.mockResolvedValue(createdContact);
            mockTx.companyVerificationRequest.create.mockResolvedValue(
                createdRequest,
            );

            const result =
                await service.createCompanyWithInitialContactInTransaction(
                    mockTx as never,
                    {
                        userId: employerUserId,
                        company: {
                            name: baseCompanyRecord.name,
                            taxCode: baseCompanyRecord.taxCode,
                            email: baseCompanyRecord.email,
                        },
                        initialContact: {
                            fullName: createdContact.fullName,
                            email: createdContact.email,
                        },
                    },
                );

            expect(mockTx.companyVerificationRequest.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: {
                        companyId,
                        submittedBy: employerUserId,
                        status: VerificationRequestStatus.PENDING,
                    },
                }),
            );
            expect(result.verificationRequest).toEqual(createdRequest);
        });
    });

    // =========================================================================
    // 1. OWNERSHIP & DERIVED VERIFICATION STATE (FR-CVR-02, TC-CVR-13, TC-CVR-21)
    // =========================================================================
    describe('getMyCompanyProfileAndVerification', () => {
        it('TC-CVR-13: ném ForbiddenException (403) nếu tài khoản Employer chưa liên kết doanh nghiệp hợp lệ', async () => {
            mockPrismaService.companyContact.findFirst.mockResolvedValue(null);

            await expect(
                service.getMyCompanyProfileAndVerification(employerUserId),
            ).rejects.toThrow(ForbiddenException);
        });

        it('trả về trạng thái dẫn xuất NOT_SUBMITTED ("Chưa gửi xét duyệt") khi PENDING và chưa có request', async () => {
            mockPrismaService.companyContact.findFirst.mockResolvedValue({
                id: 'contact-1',
                companyId,
                isPrimary: true,
                company: { ...baseCompanyRecord },
            });
            mockPrismaService.companyVerificationRequest.findMany.mockResolvedValue(
                [],
            );

            const profile =
                await service.getMyCompanyProfileAndVerification(employerUserId);

            expect(profile.verificationStatus).toBe(
                CompanyVerificationStatus.PENDING,
            );
            expect(profile.displayVerificationState).toBe('NOT_SUBMITTED');
            expect(profile.displayVerificationLabel).toBe('Chưa gửi xét duyệt');
            expect(profile.canSubmit).toBe(true);
            expect(profile.canEditProfile).toBe(true);
        });

        it('trả về trạng thái dẫn xuất PENDING_REVIEW ("Đang chờ duyệt") và khóa sửa khi đang có request PENDING', async () => {
            mockPrismaService.companyContact.findFirst.mockResolvedValue({
                id: 'contact-1',
                companyId,
                isPrimary: true,
                company: { ...baseCompanyRecord },
            });
            mockPrismaService.companyVerificationRequest.findMany.mockResolvedValue([
                {
                    id: requestId,
                    status: VerificationRequestStatus.PENDING,
                    reason: null,
                    reviewedBy: null,
                    reviewedAt: null,
                    createdAt: new Date(),
                },
            ]);

            const profile =
                await service.getMyCompanyProfileAndVerification(employerUserId);

            expect(profile.displayVerificationState).toBe('PENDING_REVIEW');
            expect(profile.displayVerificationLabel).toBe('Đang chờ duyệt');
            expect(profile.canSubmit).toBe(false);
            expect(profile.canEditProfile).toBe(false);
        });

        it('TC-CVR-21: hiển thị đầy đủ lịch sử các lần xét duyệt và lý do từ chối gần nhất khi REJECTED', async () => {
            mockPrismaService.companyContact.findFirst.mockResolvedValue({
                id: 'contact-1',
                companyId,
                isPrimary: true,
                company: {
                    ...baseCompanyRecord,
                    verificationStatus: CompanyVerificationStatus.REJECTED,
                },
            });
            mockPrismaService.companyVerificationRequest.findMany.mockResolvedValue([
                {
                    id: 'req-2',
                    status: VerificationRequestStatus.REJECTED,
                    reason: 'Thiếu địa chỉ trụ sở chi tiết',
                    reviewedBy: reviewerUserId,
                    reviewedAt: new Date('2026-12-01T10:00:00.000Z'),
                    createdAt: new Date('2026-12-01T09:30:00.000Z'),
                },
                {
                    id: 'req-1',
                    status: VerificationRequestStatus.REJECTED,
                    reason: 'Mã số thuế chưa khớp',
                    reviewedBy: reviewerUserId,
                    reviewedAt: new Date('2026-12-01T09:00:00.000Z'),
                    createdAt: new Date('2026-12-01T08:30:00.000Z'),
                },
            ]);

            const profile =
                await service.getMyCompanyProfileAndVerification(employerUserId);

            expect(profile.displayVerificationState).toBe('REJECTED');
            expect(profile.latestRejectionReason).toBe(
                'Thiếu địa chỉ trụ sở chi tiết',
            );
            expect(profile.canSubmit).toBe(true);
            expect(profile.canEditProfile).toBe(true);
            expect(profile.verificationRequests).toHaveLength(2);
            expect(profile.verificationRequests[0].reviewedBy).toBe('Career Center');
        });
    });

    // =========================================================================
    // 2. SUBMIT & RESUBMIT VERIFICATION (FR-CVR-04, FR-CVR-08, TC-CVR-05..07, 16..17)
    // =========================================================================
    describe('submitOrResubmitVerificationRequest', () => {
        it('TC-CVR-05: gửi yêu cầu xét duyệt lần đầu thành công, tạo request PENDING và ghi Audit Log', async () => {
            mockPrismaService.companyContact.findFirst.mockResolvedValue({
                id: 'contact-1',
                companyId,
                isPrimary: true,
                company: { ...baseCompanyRecord },
            });
            mockTx.company.findUniqueOrThrow.mockResolvedValue({
                id: companyId,
                name: baseCompanyRecord.name,
                email: baseCompanyRecord.email,
                verificationStatus: CompanyVerificationStatus.PENDING,
            });
            mockTx.companyVerificationRequest.findFirst.mockResolvedValue(null);
            mockTx.companyVerificationRequest.create.mockResolvedValue({
                id: requestId,
                companyId,
                status: VerificationRequestStatus.PENDING,
                reason: null,
                reviewedBy: null,
                reviewedAt: null,
                createdAt: new Date(),
            });
            mockPrismaService.companyVerificationRequest.findMany.mockResolvedValue([
                {
                    id: requestId,
                    status: VerificationRequestStatus.PENDING,
                    reason: null,
                    reviewedBy: null,
                    reviewedAt: null,
                    createdAt: new Date(),
                },
            ]);

            const res = await service.submitOrResubmitVerificationRequest({
                userId: employerUserId,
                ipAddress: '127.0.0.1',
            });

            expect(res.isResubmit).toBe(false);
            expect(res.verificationRequest.status).toBe(
                VerificationRequestStatus.PENDING,
            );
            expect(mockTx.activityLog.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        action: 'SUBMIT_COMPANY_VERIFICATION',
                        resourceId: companyId,
                    }),
                }),
            );
        });

        it('TC-CVR-06: ném UnprocessableEntityException (422) khi hồ sơ thiếu thông tin tối thiểu', async () => {
            mockPrismaService.companyContact.findFirst.mockResolvedValue({
                id: 'contact-1',
                companyId,
                isPrimary: true,
                company: { ...baseCompanyRecord, name: '   ' },
            });

            await expect(
                service.submitOrResubmitVerificationRequest({ userId: employerUserId }),
            ).rejects.toThrow(UnprocessableEntityException);
        });

        it('TC-CVR-07: ném ConflictException (409) khi gửi trùng lặp lúc đã có request PENDING', async () => {
            mockPrismaService.companyContact.findFirst.mockResolvedValue({
                id: 'contact-1',
                companyId,
                isPrimary: true,
                company: { ...baseCompanyRecord },
            });
            mockTx.company.findUniqueOrThrow.mockResolvedValue({
                id: companyId,
                name: baseCompanyRecord.name,
                email: baseCompanyRecord.email,
                verificationStatus: CompanyVerificationStatus.PENDING,
            });
            mockTx.companyVerificationRequest.findFirst.mockResolvedValue({
                id: requestId,
            });

            await expect(
                service.submitOrResubmitVerificationRequest({ userId: employerUserId }),
            ).rejects.toThrow(ConflictException);
        });

        it('TC-CVR-16: cho phép Resubmit khi REJECTED, tạo request mới PENDING và chuyển Company sang PENDING', async () => {
            mockPrismaService.companyContact.findFirst.mockResolvedValue({
                id: 'contact-1',
                companyId,
                isPrimary: true,
                company: {
                    ...baseCompanyRecord,
                    verificationStatus: CompanyVerificationStatus.REJECTED,
                },
            });
            mockTx.company.findUniqueOrThrow.mockResolvedValue({
                id: companyId,
                name: baseCompanyRecord.name,
                email: baseCompanyRecord.email,
                verificationStatus: CompanyVerificationStatus.REJECTED,
            });
            mockTx.companyVerificationRequest.findFirst.mockResolvedValue(null);
            mockTx.companyVerificationRequest.create.mockResolvedValue({
                id: 'new-req-id',
                companyId,
                status: VerificationRequestStatus.PENDING,
                reason: null,
                reviewedBy: null,
                reviewedAt: null,
                createdAt: new Date(),
            });
            mockPrismaService.companyVerificationRequest.findMany.mockResolvedValue([
                {
                    id: 'new-req-id',
                    status: VerificationRequestStatus.PENDING,
                    reason: null,
                    reviewedBy: null,
                    reviewedAt: null,
                    createdAt: new Date(),
                },
            ]);

            const res = await service.submitOrResubmitVerificationRequest({
                userId: employerUserId,
            });

            expect(res.isResubmit).toBe(true);
            expect(mockTx.company.update).toHaveBeenCalledWith({
                where: { id: companyId },
                data: { verificationStatus: CompanyVerificationStatus.PENDING },
            });
            expect(mockTx.activityLog.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        action: 'RESUBMIT_COMPANY_VERIFICATION',
                    }),
                }),
            );
        });

        it('TC-CVR-17: ném ConflictException (409) khi Resubmit lúc Company đã APPROVED', async () => {
            mockPrismaService.companyContact.findFirst.mockResolvedValue({
                id: 'contact-1',
                companyId,
                isPrimary: true,
                company: {
                    ...baseCompanyRecord,
                    verificationStatus: CompanyVerificationStatus.APPROVED,
                },
            });

            await expect(
                service.submitOrResubmitVerificationRequest({ userId: employerUserId }),
            ).rejects.toThrow(ConflictException);
        });
    });

    // =========================================================================
    // 3. UPDATE PROFILE & UPLOAD LOGO (FR-CVR-03, TC-CVR-14, TC-CVR-15, TC-CVR-24)
    // =========================================================================
    describe('updateMyCompanyProfile & uploadCompanyLogo', () => {
        it('TC-CVR-14: cho phép cập nhật hồ sơ khi doanh nghiệp đang ở trạng thái REJECTED', async () => {
            const rejectedCompany = {
                ...baseCompanyRecord,
                verificationStatus: CompanyVerificationStatus.REJECTED,
            };
            mockPrismaService.companyContact.findFirst.mockResolvedValue({
                id: 'contact-1',
                companyId,
                isPrimary: true,
                company: rejectedCompany,
            });
            mockTx.company.findUniqueOrThrow.mockResolvedValue({
                id: companyId,
                verificationStatus: CompanyVerificationStatus.REJECTED,
            });
            mockTx.company.findFirst.mockResolvedValue(null);
            mockPrismaService.companyVerificationRequest.findMany.mockResolvedValue(
                [],
            );

            const updated = await service.updateMyCompanyProfile(
                { userId: employerUserId },
                { address: 'Số 18 Ung Văn Khiêm, Long Xuyên' },
            );

            expect(mockTx.company.update).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: { id: companyId },
                    data: { address: 'Số 18 Ung Văn Khiêm, Long Xuyên' },
                }),
            );
            expect(updated.id).toBe(companyId);
        });

        it('TC-CVR-15: chặn chỉnh sửa (409 Conflict) khi hồ sơ đang có request PENDING (OQ-03)', async () => {
            mockPrismaService.companyContact.findFirst.mockResolvedValue({
                id: 'contact-1',
                companyId,
                isPrimary: true,
                company: { ...baseCompanyRecord },
            });
            mockTx.company.findUniqueOrThrow.mockResolvedValue({
                id: companyId,
                verificationStatus: CompanyVerificationStatus.PENDING,
            });
            mockTx.companyVerificationRequest.findFirst.mockResolvedValue({
                id: requestId,
            });

            await expect(
                service.updateMyCompanyProfile(
                    { userId: employerUserId },
                    { name: 'Tên mới' },
                ),
            ).rejects.toThrow(ConflictException);
        });

        it('TC-CVR-24: ném ConflictException (409 - E02) khi cập nhật trùng mã số thuế doanh nghiệp khác', async () => {
            mockPrismaService.companyContact.findFirst.mockResolvedValue({
                id: 'contact-1',
                companyId,
                isPrimary: true,
                company: { ...baseCompanyRecord },
            });
            mockTx.company.findUniqueOrThrow.mockResolvedValue({
                id: companyId,
                verificationStatus: CompanyVerificationStatus.PENDING,
            });
            mockTx.companyVerificationRequest.findFirst.mockResolvedValue(null);
            mockTx.company.findFirst.mockResolvedValue({ id: 'other-company-id' });

            await expect(
                service.updateMyCompanyProfile(
                    { userId: employerUserId },
                    { taxCode: '1609999999' },
                ),
            ).rejects.toThrow(ConflictException);
        });

        it('chặn dùng chéo logoFileId của người dùng khác với ForbiddenException (403)', async () => {
            mockPrismaService.companyContact.findFirst.mockResolvedValue({
                id: 'contact-1',
                companyId,
                isPrimary: true,
                company: { ...baseCompanyRecord },
            });
            mockTx.company.findUniqueOrThrow.mockResolvedValue({
                id: companyId,
                verificationStatus: CompanyVerificationStatus.PENDING,
            });
            mockTx.companyVerificationRequest.findFirst.mockResolvedValue(null);
            mockTx.file.findUnique.mockResolvedValue({
                id: 'file-uuid-1',
                ownerUserId: 'another-user-id',
            });

            await expect(
                service.updateMyCompanyProfile(
                    { userId: employerUserId },
                    { logoFileId: 'file-uuid-1' },
                ),
            ).rejects.toThrow(ForbiddenException);
        });

        it('uploadCompanyLogo: dọn tệp tạm trên MinIO (compensating cleanup) nếu giao dịch CSDL thất bại', async () => {
            mockPrismaService.companyContact.findFirst.mockResolvedValue({
                id: 'contact-1',
                companyId,
                isPrimary: true,
                company: { ...baseCompanyRecord },
            });
            mockPrismaService.company.findUniqueOrThrow.mockResolvedValue({
                id: companyId,
                verificationStatus: CompanyVerificationStatus.PENDING,
            });
            mockPrismaService.companyVerificationRequest.findFirst.mockResolvedValue(
                null,
            );
            mockStorageService.uploadFile.mockResolvedValue('logos/key.png');
            mockPrismaService.$transaction.mockRejectedValueOnce(
                new Error('DB connection lost'),
            );

            const fakeFile = {
                originalname: 'logo.png',
                mimetype: 'image/png',
                size: 1024,
                buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
            } as Express.Multer.File;

            await expect(
                service.uploadCompanyLogo({ userId: employerUserId }, fakeFile),
            ).rejects.toThrow();

            expect(mockStorageService.uploadFile).toHaveBeenCalledTimes(1);
            expect(mockStorageService.deleteFile).toHaveBeenCalledTimes(1);
        });
    });

    // =========================================================================
    // 4. VERIFY COMPANY & NOTIFICATION EVENT (FR-CVR-06, 07, 10, TC-CVR-08..10, 18)
    // =========================================================================
    describe('verifyCompany', () => {
        const companyWithPendingReq = {
            id: companyId,
            name: baseCompanyRecord.name,
            taxCode: baseCompanyRecord.taxCode,
            email: baseCompanyRecord.email,
            verificationStatus: CompanyVerificationStatus.PENDING,
            relationshipStatus: CompanyRelationshipStatus.NEW,
            updatedAt: new Date(),
            verificationRequests: [
                {
                    id: requestId,
                    submittedBy: employerUserId,
                    status: VerificationRequestStatus.PENDING,
                    createdAt: new Date(),
                },
            ],
        };

        it('ném NotFoundException (404) nếu không tìm thấy doanh nghiệp', async () => {
            mockPrismaService.company.findUnique.mockResolvedValue(null);

            await expect(
                service.verifyCompany(
                    { companyId, reviewerId: reviewerUserId },
                    { status: 'APPROVED' },
                ),
            ).rejects.toThrow(NotFoundException);
        });

        it('chặn duyệt (409 Conflict) nếu doanh nghiệp đang PENDING nhưng chưa gọi Submit (pendingRequest === null)', async () => {
            mockPrismaService.company.findUnique.mockResolvedValue({
                ...companyWithPendingReq,
                verificationRequests: [],
            });

            await expect(
                service.verifyCompany(
                    { companyId, reviewerId: reviewerUserId },
                    { status: 'APPROVED' },
                ),
            ).rejects.toThrow(ConflictException);
        });

        it('TC-CVR-10: ném BadRequestException (400) khi từ chối (REJECTED) mà thiếu hoặc rỗng rejection_reason', async () => {
            await expect(
                service.verifyCompany(
                    { companyId, reviewerId: reviewerUserId },
                    { status: 'REJECTED', rejection_reason: '   ' },
                ),
            ).rejects.toThrow(BadRequestException);
        });

        it('TC-CVR-08: phê duyệt (APPROVED) thành công, ghi Audit Log và gửi thông báo COMPANY_APPROVED', async () => {
            mockPrismaService.company.findUnique.mockResolvedValue(
                companyWithPendingReq,
            );
            mockTx.company.updateMany.mockResolvedValue({ count: 1 });
            mockTx.companyVerificationRequest.updateMany.mockResolvedValue({
                count: 1,
            });
            mockTx.companyVerificationRequest.findUniqueOrThrow.mockResolvedValue({
                id: requestId,
                status: VerificationRequestStatus.APPROVED,
                reason: null,
                reviewedBy: reviewerUserId,
                reviewedAt: new Date(),
                createdAt: new Date(),
            });
            mockTx.company.findUniqueOrThrow.mockResolvedValue({
                ...companyWithPendingReq,
                verificationStatus: CompanyVerificationStatus.APPROVED,
            });
            mockPrismaService.companyContact.findMany.mockResolvedValue([
                { userId: employerUserId },
            ]);

            const res = await service.verifyCompany(
                { companyId, reviewerId: reviewerUserId, ipAddress: '10.0.0.1' },
                { status: 'APPROVED' },
            );

            expect(res.verificationStatus).toBe(CompanyVerificationStatus.APPROVED);
            expect(mockTx.activityLog.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        action: 'APPROVE_COMPANY',
                        resourceId: companyId,
                    }),
                }),
            );
            expect(mockNotificationService.createNotification).toHaveBeenCalledWith(
                expect.objectContaining({
                    userId: employerUserId,
                    type: 'COMPANY_APPROVED',
                    resourceType: 'COMPANY',
                    resourceId: companyId,
                    eventKey: `COMPANY_VERIFY:${requestId}:APPROVED:${employerUserId}`,
                }),
            );
        });

        it('TC-CVR-09: từ chối (REJECTED) kèm lý do thành công và gửi thông báo COMPANY_REJECTED', async () => {
            mockPrismaService.company.findUnique.mockResolvedValue(
                companyWithPendingReq,
            );
            mockTx.company.updateMany.mockResolvedValue({ count: 1 });
            mockTx.companyVerificationRequest.updateMany.mockResolvedValue({
                count: 1,
            });
            mockTx.companyVerificationRequest.findUniqueOrThrow.mockResolvedValue({
                id: requestId,
                status: VerificationRequestStatus.REJECTED,
                reason: 'Giấy phép kinh doanh không hợp lệ',
                reviewedBy: reviewerUserId,
                reviewedAt: new Date(),
                createdAt: new Date(),
            });
            mockTx.company.findUniqueOrThrow.mockResolvedValue({
                ...companyWithPendingReq,
                verificationStatus: CompanyVerificationStatus.REJECTED,
            });
            mockPrismaService.companyContact.findMany.mockResolvedValue([
                { userId: employerUserId },
            ]);

            const res = await service.verifyCompany(
                { companyId, reviewerId: reviewerUserId },
                {
                    status: 'REJECTED',
                    rejection_reason: 'Giấy phép kinh doanh không hợp lệ',
                },
            );

            expect(res.verificationStatus).toBe(CompanyVerificationStatus.REJECTED);
            expect(res.rejection_reason).toBe('Giấy phép kinh doanh không hợp lệ');
            expect(mockNotificationService.createNotification).toHaveBeenCalledWith(
                expect.objectContaining({
                    userId: employerUserId,
                    type: 'COMPANY_REJECTED',
                    message: expect.stringContaining(
                        'Giấy phép kinh doanh không hợp lệ',
                    ),
                }),
            );
        });

        it('TC-CVR-18: ném ConflictException (409) khi hai cán bộ Career Center xử lý đồng thời', async () => {
            mockPrismaService.company.findUnique.mockResolvedValue(
                companyWithPendingReq,
            );
            mockTx.company.updateMany.mockResolvedValue({ count: 0 });

            await expect(
                service.verifyCompany(
                    { companyId, reviewerId: reviewerUserId },
                    { status: 'APPROVED' },
                ),
            ).rejects.toThrow(ConflictException);

            expect(
                mockNotificationService.createNotification,
            ).not.toHaveBeenCalled();
        });

        it('cô lập lỗi thông báo (BR-NOT-12): vẫn trả kết quả duyệt thành công dù NotificationService gặp sự cố', async () => {
            mockPrismaService.company.findUnique.mockResolvedValue(
                companyWithPendingReq,
            );
            mockTx.company.updateMany.mockResolvedValue({ count: 1 });
            mockTx.companyVerificationRequest.updateMany.mockResolvedValue({
                count: 1,
            });
            mockTx.companyVerificationRequest.findUniqueOrThrow.mockResolvedValue({
                id: requestId,
                status: VerificationRequestStatus.APPROVED,
                reason: null,
                reviewedBy: reviewerUserId,
                reviewedAt: new Date(),
                createdAt: new Date(),
            });
            mockTx.company.findUniqueOrThrow.mockResolvedValue({
                ...companyWithPendingReq,
                verificationStatus: CompanyVerificationStatus.APPROVED,
            });
            mockPrismaService.companyContact.findMany.mockResolvedValue([
                { userId: employerUserId },
            ]);
            mockNotificationService.createNotification.mockRejectedValueOnce(
                new Error('Notification service unavailable'),
            );

            const res = await service.verifyCompany(
                { companyId, reviewerId: reviewerUserId },
                { status: 'APPROVED' },
            );

            expect(res.verificationStatus).toBe(CompanyVerificationStatus.APPROVED);
        });
    });

    // =========================================================================
    // 5. COMPANY ACCESS POLICY (FR-CVR-09, TC-CVR-19, TC-CVR-20)
    // =========================================================================
    describe('canCompanyRecruit', () => {
        it('TC-CVR-20: trả về true khi doanh nghiệp ở trạng thái APPROVED', async () => {
            mockPrismaService.company.findUnique.mockResolvedValue({
                verificationStatus: CompanyVerificationStatus.APPROVED,
            });

            await expect(service.canCompanyRecruit(companyId)).resolves.toBe(true);
        });

        it.each([
            CompanyVerificationStatus.PENDING,
            CompanyVerificationStatus.REJECTED,
            CompanyVerificationStatus.SUSPENDED,
        ])(
            'TC-CVR-19: trả về false khi doanh nghiệp ở trạng thái %s',
            async (status) => {
                mockPrismaService.company.findUnique.mockResolvedValue({
                    verificationStatus: status,
                });

                await expect(service.canCompanyRecruit(companyId)).resolves.toBe(false);
            },
        );

        it('trả về false khi không tồn tại doanh nghiệp', async () => {
            mockPrismaService.company.findUnique.mockResolvedValue(null);

            await expect(service.canCompanyRecruit(companyId)).resolves.toBe(false);
        });
    });

    // =========================================================================
    // 6. REVIEW QUEUE ORDINAL SUBMISSION COUNT (FR-CVR-05)
    // =========================================================================
    describe('getVerificationQueue', () => {
        it('trả về đúng số thứ tự lần gửi (#1, #2) cho từng request của cùng một doanh nghiệp', async () => {
            mockPrismaService.companyVerificationRequest.count.mockResolvedValue(
                2,
            );
            mockPrismaService.companyVerificationRequest.findMany.mockResolvedValue(
                [
                    {
                        id: 'req-2',
                        status: VerificationRequestStatus.PENDING,
                        reason: null,
                        createdAt: new Date('2026-12-12T11:20:00.000Z'),
                        reviewedAt: null,
                        submitter: { id: employerUserId, email: 'cmsoon@gmail.com' },
                        reviewer: null,
                        company: {
                            ...baseCompanyRecord,
                            logoFile: null,
                            contacts: [],
                            verificationRequests: [
                                { id: 'req-1' },
                                { id: 'req-2' },
                            ],
                        },
                    },
                    {
                        id: 'req-1',
                        status: VerificationRequestStatus.REJECTED,
                        reason: 'Công ty không hợp lệ',
                        createdAt: new Date('2026-12-12T08:00:00.000Z'),
                        reviewedAt: new Date('2026-12-12T11:18:00.000Z'),
                        submitter: { id: employerUserId, email: 'cmsoon@gmail.com' },
                        reviewer: { id: reviewerUserId, email: 'cc@agu.edu.vn' },
                        company: {
                            ...baseCompanyRecord,
                            logoFile: null,
                            contacts: [],
                            verificationRequests: [
                                { id: 'req-1' },
                                { id: 'req-2' },
                            ],
                        },
                    },
                ],
            );

            const result = await service.getVerificationQueue({
                status: 'ALL',
                sortBy: 'reviewedAt',
                sortOrder: 'desc',
            });

            expect(result.items).toHaveLength(2);
            expect(result.items[0]).toMatchObject({
                requestId: 'req-2',
                submissionCount: 2,
            });
            expect(result.items[1]).toMatchObject({
                requestId: 'req-1',
                submissionCount: 1,
            });
        });
    });
});