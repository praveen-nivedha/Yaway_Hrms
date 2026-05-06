import { Module } from '@nestjs/common';
import { PayrollController } from './payroll.controller';
import { PayrollService } from './payroll.service';
import { PayrollCalculationService } from './payroll-calculation.service';
import { SalaryAdvanceService } from './salary-advance.service';
import { DocumentsModule } from '../documents/documents.module';

@Module({
  imports: [DocumentsModule],
  controllers: [PayrollController],
  providers: [PayrollService, PayrollCalculationService, SalaryAdvanceService],
  exports: [PayrollService, PayrollCalculationService, SalaryAdvanceService],
})
export class PayrollModule {}
