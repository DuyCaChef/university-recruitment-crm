import { forwardRef, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { PasswordService } from './services/password.service';
import { TokenService } from './services/token.service';
import { AuthService } from './services/auth.service';
import { ApplicationOrchestratorService } from './services/application-orchestrator.service';
import { AuthController } from './controllers/auth.controller';
import { PrismaModule } from '../../infrastructure/database/prisma.module';
import { CompanyModule } from '../company/company.module';
import { JwtStrategy } from './strategies/jwt.strategy';
import { GoogleStrategy } from './strategies/google.strategy';

@Module({
  imports: [
    PrismaModule,
    forwardRef(() => CompanyModule),
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.register({}),
  ],
  controllers: [AuthController],
  providers: [
    PasswordService,
    TokenService,
    AuthService,
    ApplicationOrchestratorService,
    JwtStrategy,
    GoogleStrategy,
  ],
  exports: [
    AuthService,
    ApplicationOrchestratorService,
    PasswordService,
    TokenService,
    PassportModule,
  ],
})
export class AuthModule { }