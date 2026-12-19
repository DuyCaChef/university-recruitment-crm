import { Module } from '@nestjs/common';
import { PrismaModule } from '../../infrastructure/database/prisma.module';
import { CompanyModule } from '../company/company.module';
import { EmployerJobController } from './controllers/employer-job.controller';
import { CareerCenterJobController } from './controllers/career-center-job.controller';
import { JobService } from './services/job.service';

@Module({
  imports: [PrismaModule, CompanyModule],
  controllers: [EmployerJobController, CareerCenterJobController],
  providers: [JobService],
  exports: [JobService],
})
export class JobModule {}
