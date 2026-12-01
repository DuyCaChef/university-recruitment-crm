import { Module } from '@nestjs/common';
import { PrismaModule } from '../../infrastructure/database/prisma.module';
import { CompanyService } from './services/company.service';

@Module({
  imports: [PrismaModule],
  providers: [CompanyService],
  exports: [CompanyService],
})
export class CompanyModule {}
