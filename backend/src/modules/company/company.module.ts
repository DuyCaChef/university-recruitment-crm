import { forwardRef, Module } from '@nestjs/common';
import { PrismaModule } from '../../infrastructure/database/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { NotificationModule } from '../notification/notification.module';
import { AdminCompanyController } from './controllers/admin-company.controller';
import { CareerCenterCompanyController } from './controllers/career-center-company.controller';
import { EmployerCompanyController } from './controllers/employer-company.controller';
import { CompanyService } from './services/company.service';

@Module({
  imports: [PrismaModule, NotificationModule, forwardRef(() => AuthModule)],
  controllers: [
    AdminCompanyController,
    CareerCenterCompanyController,
    EmployerCompanyController,
  ],
  providers: [CompanyService],
  exports: [CompanyService],
})
export class CompanyModule {}
