import {
  Injectable,
  UnauthorizedException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { Prisma, UserStatus } from '@prisma/client';
import { randomUUID } from 'crypto';
import { Response } from 'express';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { PasswordService } from './password.service';
import { TokenService } from './token.service';
import { LoginDto } from '../dto/login.dto';
import { ChangePasswordDto } from '../dto/change-password.dto';
import { RegisterStudentDto } from '../dto/register-student.dto';
import { AuditLogService } from '../../../infrastructure/audit/audit-log.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly tokenService: TokenService,
    private readonly auditLogService: AuditLogService,
  ) {}

  /**
   * Nghiệp vụ xác thực thông tin đăng nhập và cấp phát phiên làm việc
   */
  async login(loginDto: LoginDto, res: Response) {
    const normalizedEmail = loginDto.email.trim().toLowerCase();

    // 1. Tìm tài khoản người dùng theo email (kèm roles và permissions)
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: {
        userRoles: {
          include: {
            role: {
              include: {
                rolePermissions: {
                  include: { permission: true },
                },
              },
            },
          },
        },
      },
    });

    // 2. Bảo vệ chống dò quét danh tính (Anti-Enumeration): Trả 401 chung nếu không tìm thấy
    if (!user) {
      throw new UnauthorizedException({
        message: 'Thông tin email hoặc mật khẩu không chính xác.',
        errorCode: 'INVALID_CREDENTIALS',
      });
    }

    // 3. So khớp mật khẩu băm qua PasswordService
    const isPasswordValid = await this.passwordService.comparePassword(
      loginDto.password,
      user.passwordHash,
    );
    if (!isPasswordValid) {
      throw new UnauthorizedException({
        message: 'Thông tin email hoặc mật khẩu không chính xác.',
        errorCode: 'INVALID_CREDENTIALS',
      });
    }

    // 4. Sinh viên bắt buộc sử dụng Google SSO, không đăng nhập bằng mật khẩu nội bộ
    const isStudent = user.userRoles.some(
      (userRole) => userRole.role.code === 'STUDENT',
    );
    if (isStudent) {
      throw new ForbiddenException({
        message:
          'Sinh viên bắt buộc đăng nhập bằng tài khoản Google AGU (@student.agu.edu.vn).',
        errorCode: 'SSO_REQUIRED',
      });
    }

    // 5. Tầng 1: Kiểm tra trạng thái tài khoản (users.status)
    if (user.status === 'LOCKED') {
      throw new ForbiddenException({
        message:
          'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ Career Center.',
        errorCode: 'ACCOUNT_LOCKED',
      });
    }
    if (user.status === 'INACTIVE') {
      throw new ForbiddenException({
        message: 'Tài khoản hiện không còn hoạt động.',
        errorCode: 'ACCOUNT_INACTIVE',
      });
    }

    // 5. Thu thập danh sách Role và Permission phân phẳng (Flat list)
    const roles: string[] = [];
    const permissionsSet = new Set<string>();

    for (const ur of user.userRoles) {
      roles.push(ur.role.code);
      for (const rp of ur.role.rolePermissions) {
        permissionsSet.add(rp.permission.code);
      }
    }
    const permissions = Array.from(permissionsSet);

    // 6. Cấp phát cặp Token thông qua TokenService
    const accessToken = await this.tokenService.generateAccessToken({
      sub: user.id,
      email: user.email,
      roles,
      permissions,
      mustChangePassword: user.mustChangePassword,
    });

    const refreshToken = await this.tokenService.generateRefreshToken({
      sub: user.id,
    });

    // 7. Ghi Refresh Token an toàn vào HttpOnly Cookie
    this.tokenService.setRefreshTokenCookie(res, refreshToken);

    // 8. Cập nhật mốc thời gian đăng nhập gần nhất
    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    // 9. Trả Access Token trong Body JSON (Tuyệt đối không trả passwordHash)
    return {
      statusCode: 200,
      message: 'Đăng nhập thành công.',
      data: {
        accessToken,
        mustChangePassword: user.mustChangePassword,
        user: {
          id: user.id,
          email: user.email,
          roles,
          permissions,
        },
      },
    };
  }

  /**
   * Tái cấp phát Access Token mới từ HttpOnly Refresh Cookie & Xoay vòng Refresh Token (Rotation)
   */
  async refreshTokens(refreshToken: string | undefined, res: Response) {
    // 1. Kiểm tra sự tồn tại của cookie refreshToken
    if (!refreshToken) {
      this.tokenService.clearRefreshTokenCookie(res);
      throw new UnauthorizedException(
        'Không tìm thấy Refresh Token. Vui lòng đăng nhập lại.',
      );
    }

    // 2. Xác thực chữ ký số và thời hạn của Refresh Token
    let payload: { sub: string };
    try {
      payload = await this.tokenService.verifyRefreshToken(refreshToken);
    } catch {
      this.tokenService.clearRefreshTokenCookie(res);
      throw new UnauthorizedException(
        'Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.',
      );
    }

    // 3. Truy vấn thông tin người dùng và danh sách Roles/Permissions mới nhất từ CSDL
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: {
        userRoles: {
          include: {
            role: {
              include: {
                rolePermissions: {
                  include: { permission: true },
                },
              },
            },
          },
        },
      },
    });

    if (!user) {
      this.tokenService.clearRefreshTokenCookie(res);
      throw new UnauthorizedException('Tài khoản không tồn tại.');
    }

    // 4. Kiểm tra trạng thái tài khoản (Chặn ngay nếu tài khoản bị khóa/ngừng hoạt động giữa chừng)
    if (user.status === 'LOCKED') {
      this.tokenService.clearRefreshTokenCookie(res);
      throw new ForbiddenException(
        'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ Career Center.',
      );
    }
    if (user.status !== 'ACTIVE') {
      this.tokenService.clearRefreshTokenCookie(res);
      throw new ForbiddenException('Tài khoản hiện không còn hoạt động.');
    }

    // 5. Tổng hợp lại danh sách Role và Permission mới nhất (Flat list)
    const roles: string[] = [];
    const permissionsSet = new Set<string>();

    for (const ur of user.userRoles) {
      roles.push(ur.role.code);
      for (const rp of ur.role.rolePermissions) {
        permissionsSet.add(rp.permission.code);
      }
    }
    const permissions = Array.from(permissionsSet);

    // 6. Cấp phát Access Token mới và xoay vòng Refresh Token mới (Refresh Token Rotation)
    const newAccessToken = await this.tokenService.generateAccessToken({
      sub: user.id,
      email: user.email,
      roles,
      permissions,
      mustChangePassword: user.mustChangePassword,
    });

    const newRefreshToken = await this.tokenService.generateRefreshToken({
      sub: user.id,
    });

    this.tokenService.setRefreshTokenCookie(res, newRefreshToken);

    // 7. Trả về đúng định dạng chuẩn của hệ thống
    return {
      statusCode: 200,
      message: 'Làm mới phiên đăng nhập thành công.',
      data: {
        accessToken: newAccessToken,
      },
    };
  }

  /**
   * Hàm xử lý đăng xuất: Xóa Refresh Token Cookie và thu hồi phiên làm việc
   */
  async logout(res: Response) {
    // Xóa Refresh Token Cookie bằng cách đặt maxAge = 0 hoặc gọi clearCookie
    res.clearCookie('refreshToken', {
      httpOnly: true,
      path: '/',
    });

    return {
      statusCode: 200,
      message: 'Đăng xuất thành công. Đã thu hồi phiên làm việc.',
    };
  }

  /**
   * Lấy thông tin người dùng hiện tại
   */
  async getCurrentUser(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        status: true,
        mustChangePassword: true,
        lastLoginAt: true,
        createdAt: true,
        // Chống rò rỉ dữ liệu: Tuyệt đối KHÔNG select passwordHash
        userRoles: {
          select: {
            role: {
              select: {
                code: true,
                rolePermissions: {
                  select: {
                    permission: {
                      select: {
                        code: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('Người dùng không tồn tại.');
    }

    const roles: string[] = [];
    const permissionsSet = new Set<string>();

    for (const ur of user.userRoles) {
      roles.push(ur.role.code);
      for (const rp of ur.role.rolePermissions) {
        permissionsSet.add(rp.permission.code);
      }
    }

    return {
      statusCode: 200,
      message: 'Lấy thông tin tài khoản thành công.',
      data: {
        id: user.id,
        email: user.email,
        status: user.status,
        mustChangePassword: user.mustChangePassword,
        lastLoginAt: user.lastLoginAt,
        createdAt: user.createdAt,
        roles,
        permissions: Array.from(permissionsSet),
      },
    };
  }

  /*
   * Nghiệp vụ kiểm tra mật khẩu hiện tại, đổi mật khẩu mới và băm mật khẩu mới.
   */
  async changePassword(userId: string, dto: ChangePasswordDto) {
    if (dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException(
        'Mật khẩu xác nhận không khớp với mật khẩu mới.',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new UnauthorizedException('Tài khoản không tồn tại.');
    }

    // Đối soát mật khẩu hiện tại
    const isPasswordValid = await this.passwordService.comparePassword(
      dto.currentPassword,
      user.passwordHash,
    );

    if (!isPasswordValid) {
      // Trả mã 400 Bad Request
      throw new BadRequestException('Mật khẩu hiện tại không chính xác.');
    }

    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException(
        'Mật khẩu mới phải khác mật khẩu hiện tại.',
      );
    }

    // Băm mật khẩu mới
    const newPasswordHash = await this.passwordService.hashPassword(
      dto.newPassword,
    );

    // Cập nhật CSDL và hạ cờ mustChangePassword trong cùng 1 transaction/lệnh
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash: newPasswordHash,
        mustChangePassword: false,
      },
    });

    return {
      statusCode: 200,
      message: 'Đổi mật khẩu thành công. Vui lòng đăng nhập lại.',
    };
  }

  async registerStudent(dto: RegisterStudentDto) {
    // 1. Kiểm tra Email có bị trùng trên bảng users chưa
    const existingUser = await this.prisma.user.findUnique({
      where: { email: dto.email.trim().toLowerCase() },
    });
    if (existingUser)
      throw new ConflictException(
        'Email này đã được sử dụng. Vui lòng chọn email khác.',
      );

    // 2. Đối soát dữ liệu Master Data
    const masterData = await this.prisma.studentMaster.findUnique({
      where: { studentCode: dto.studentCode },
    });

    if (!masterData) {
      throw new BadRequestException(
        'Mã sinh viên không tồn tại trong hệ thống. Vui lòng kiểm tra lại.',
      );
    }

    if (masterData.userId !== null) {
      throw new BadRequestException(
        'MSSV này đã được liên kết với một tài khoản. Vui lòng lên hệ với Career Center để được hỗ trợ.',
      );
    }

    // 3. Băm mật khẩu trước khi lưu vào CSDL
    const hashedPassword = await this.passwordService.hashPassword(
      dto.password,
    );

    // 4. Mở DB Transaction để đảm bảo tính toàn vẹn
    return this.prisma.$transaction(async (tx) => {
      // 4.1. Tạo tài khoản người dùng mới
      const newUser = await tx.user.create({
        data: {
          email: dto.email.toLowerCase().trim(),
          passwordHash: hashedPassword,
          status: 'ACTIVE',
        },
      });

      // 4.2 Lấy Role 'STUDENT' và gán cho User
      const studentRole = await tx.role.findUniqueOrThrow({
        where: { code: 'STUDENT' },
      });
      await tx.userRole.create({
        data: {
          userId: newUser.id,
          roleId: studentRole.id,
        },
      });

      // 4.3 Tạo hồ sơ Student Profile liên kết với Master Data
      await tx.student.create({
        data: {
          studentMasterId: masterData.id,
          userId: newUser.id,
        },
      });

      // 4.4 Cập nhật liên kết ở student_masters (Chống Race Condition)
      const updateMaster = await tx.studentMaster.updateMany({
        where: {
          id: masterData.id,
          userId: null,
        },
        data: { userId: newUser.id },
      });

      if (updateMaster.count === 0) {
        throw new ConflictException(
          'Hồ sơ này vừa được kích hoạt bởi một giao dịch khác. Vui lòng kiểm tra lại.',
        );
      }

      return {
        statusCode: 201,
        message:
          'Đăng ký tài khoản sinh viên thành công. Vui lòng đăng nhập để tiếp tục.',
        data: {
          userId: newUser.id,
          studentCode: masterData.studentCode,
        },
      };
    });
  }

  /**
   * Xử lý đăng nhập thông qua Google OAuth 2.0 (SSO AGU Student)
   * 1. Đối soát email trường với danh mục gốc student_masters
   * 2. Tra cứu tài khoản users kèm quan hệ roles và permissions
   */
  async handleGoogleAuth(
    googleUser: { email: string; fullName: string },
    res: Response,
  ) {
    // 1. Đối soát email trường với danh mục gốc student_masters
    const masterData = await this.prisma.studentMaster.findUnique({
      where: { institutionalEmail: googleUser.email },
    });

    if (!masterData) {
      throw new UnauthorizedException(
        'Email sinh viên này không tồn tại trong danh sách dữ liệu nhà trường.',
      );
    }

    if (masterData.status === 'SUSPENDED') {
      throw new ForbiddenException(
        'Hồ sơ sinh viên đang trong trạng thái đình chỉ học tập, không thể đăng nhập.',
      );
    }

    // 2. Tra cứu tài khoản users kèm quan hệ roles và permissions
    let user = await this.prisma.user.findUnique({
      where: { email: googleUser.email },
      include: {
        userRoles: {
          include: {
            role: {
              include: {
                rolePermissions: {
                  include: { permission: true },
                },
              },
            },
          },
        },
      },
    });

    // 3. Nếu sinh viên đăng nhập lần đầu -> Tạo tài khoản trong DB Transaction
    if (!user) {
      // Sinh mật khẩu ngẫu nhiên không thể đoán để thỏa mãn NOT NULL của password_hash
      const randomPassword = randomUUID();
      const dummyHashedPassword =
        await this.passwordService.hashPassword(randomPassword);

      // Mở DB Transaction để đảm bảo tính toàn vẹn dữ liệu
      const newUserId = await this.prisma.$transaction(async (tx) => {
        const currentMaster = await tx.studentMaster.findUnique({
          where: { id: masterData.id },
          select: { status: true },
        });

        if (currentMaster?.status === 'SUSPENDED') {
          throw new ForbiddenException(
            'Hồ sơ sinh viên đang trong trạng thái đình chỉ học tập, không thể đăng nhập.',
          );
        }

        const newUser = await tx.user.create({
          data: {
            email: googleUser.email,
            passwordHash: dummyHashedPassword,
            status: 'ACTIVE',
            mustChangePassword: false,
          },
        });

        const studentRole = await tx.role.findUniqueOrThrow({
          where: { code: 'STUDENT' },
        });

        await tx.userRole.create({
          data: {
            userId: newUser.id,
            roleId: studentRole.id,
          },
        });

        await tx.student.create({
          data: {
            studentMasterId: masterData.id,
            userId: newUser.id,
          },
        });

        await tx.studentMaster.update({
          where: { id: masterData.id },
          data: { userId: newUser.id },
        });

        return newUser.id;
      });

      // Ghi lại sự kiện tạo hồ sơ sinh viên mới thông qua Google SSO vào Audit Log
      const createdStudent = await this.prisma.student.findUniqueOrThrow({
        where: { userId: newUserId },
        select: { id: true },
      });
      await this.auditLogService.record({
        actorUserId: newUserId,
        action: 'STUDENT_JIT_PROVISIONED',
        resourceType: 'STUDENT',
        resourceId: createdStudent.id,
        newValues: {
          provisioning: 'GOOGLE_SSO',
          studentMasterId: masterData.id,
        },
      });

      // Nạp lại dữ liệu đầy đủ quan hệ để đồng nhất kiểu dữ liệu Type-Safe
      user = await this.prisma.user.findUniqueOrThrow({
        where: { id: newUserId },
        include: {
          userRoles: {
            include: {
              role: {
                include: {
                  rolePermissions: {
                    include: { permission: true },
                  },
                },
              },
            },
          },
        },
      });
    }

    // 4. Kiểm tra trạng thái tài khoản
    if (user.status === 'LOCKED') {
      throw new ForbiddenException(
        'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ Career Center.',
      );
    }

    if (user.status === 'INACTIVE') {
      throw new ForbiddenException('Tài khoản hiện không còn hoạt động.');
    }

    // 5. Thu thập danh sách Roles và Permissions phân phẳng
    const roles: string[] = [];
    const permissionsSet = new Set<string>();

    for (const ur of user.userRoles) {
      roles.push(ur.role.code);
      for (const rp of ur.role.rolePermissions) {
        permissionsSet.add(rp.permission.code);
      }
    }

    // 6. Cấp phát bộ đôi Token nội bộ (JWT Access Token & Refresh Token)
    const accessToken = await this.tokenService.generateAccessToken({
      sub: user.id,
      email: user.email,
      roles,
      permissions: Array.from(permissionsSet),
      mustChangePassword: user.mustChangePassword,
    });

    const refreshToken = await this.tokenService.generateRefreshToken({
      sub: user.id,
    });
    this.tokenService.setRefreshTokenCookie(res, refreshToken);

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    return { accessToken, refreshToken, user };
  }

  /**
   * Public Contract (Module 01):
   * Tạo tài khoản User và gán Role bên trong Database Transaction được truyền từ Orchestrator.
   * Tuyệt đối không trả về passwordHash.
   */
  async createUserWithRoleInTransaction(
    tx: Prisma.TransactionClient,
    params: {
      email: string;
      password: string;
      roleCode: 'EMPLOYER' | 'STUDENT' | 'CAREER_CENTER' | 'ADMIN';
      mustChangePassword?: boolean;
    },
  ) {
    const normalizedEmail = params.email.trim().toLowerCase();

    // 1. Kiểm tra trùng email trên bảng users
    const existingUser = await tx.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });

    if (existingUser) {
      throw new ConflictException({
        message:
          'Email đăng nhập này đã được sử dụng. Vui lòng chọn email khác.',
        errorCode: 'E01',
      });
    }

    // 2. Băm mật khẩu qua PasswordService
    const passwordHash = await this.passwordService.hashPassword(
      params.password,
    );

    try {
      // 3. Tạo bản ghi User với trạng thái ACTIVE
      const newUser = await tx.user.create({
        data: {
          email: normalizedEmail,
          passwordHash,
          status: UserStatus.ACTIVE,
          mustChangePassword: params.mustChangePassword ?? false,
        },
        select: {
          id: true,
          email: true,
          status: true,
          mustChangePassword: true,
          createdAt: true,
        },
      });

      // 4. Tra cứu Role và gán vào bảng trung gian user_roles
      const role = await tx.role.findUnique({
        where: { code: params.roleCode },
        select: { id: true, code: true },
      });

      if (!role) {
        throw new InternalServerErrorException(
          `Không tìm thấy cấu hình vai trò ${params.roleCode} trong hệ thống.`,
        );
      }

      await tx.userRole.create({
        data: {
          userId: newUser.id,
          roleId: role.id,
        },
      });

      return {
        ...newUser,
        roles: [role.code],
      };
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException({
          message:
            'Email đăng nhập này đã được sử dụng. Vui lòng chọn email khác.',
          errorCode: 'E01',
        });
      }
      throw error;
    }
  }
}
