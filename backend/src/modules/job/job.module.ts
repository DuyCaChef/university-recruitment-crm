import { Module } from '@nestjs/common';
import { PrismaModule } from '../../infrastructure/database/prisma.module';
import { CompanyModule } from '../company/company.module';
import { NotificationModule } from '../notification/notification.module';
import { EmployerJobController } from './controllers/employer-job.controller';
import { CareerCenterJobController } from './controllers/career-center-job.controller';
import { JobDiscoveryController } from './controllers/job-discovery.controller';
import { JobService } from './services/job.service';
import { JobAutoCloseService } from './services/job-auto-close.service';
import { JobDiscoveryService } from './services/job-discovery.service';

@Module({
  imports: [PrismaModule, CompanyModule, NotificationModule],
  controllers: [
    EmployerJobController,
    CareerCenterJobController,
    JobDiscoveryController,
  ],
  providers: [JobService, JobAutoCloseService, JobDiscoveryService],
  exports: [JobService, JobAutoCloseService, JobDiscoveryService],
})
export class JobModule {}
