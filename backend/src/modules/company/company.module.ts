import { Module } from '@nestjs/common';
import { PrismaModule } from '../../infrastructure/database/prisma.module';
import { NotificationModule } from '../notification/notification.module';
import { CareerCenterCompanyController } from './controllers/career-center-company.controller';
import { EmployerCompanyController } from './controllers/employer-company.controller';
import { CompanyService } from './services/company.service';

@Module({
  imports: [PrismaModule, NotificationModule],
  controllers: [CareerCenterCompanyController, EmployerCompanyController],
  providers: [CompanyService],
  exports: [CompanyService],
})
export class CompanyModule {}