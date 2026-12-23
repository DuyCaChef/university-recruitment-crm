import { Module } from '@nestjs/common';
import { CompanyModule } from '../company/company.module';
import { StudentController } from './controllers/student.controller';
import { CareerProfileController } from './controllers/career-profile.controller';
import { EmployerStudentProfileController } from './controllers/employer-student-profile.controller';
import { StudentService } from './services/student.service';

@Module({
  imports: [CompanyModule],
  controllers: [
    StudentController,
    CareerProfileController,
    EmployerStudentProfileController,
  ],
  providers: [StudentService],
  exports: [StudentService],
})
export class StudentModule {}
