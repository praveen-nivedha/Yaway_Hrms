import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';
import IORedis from 'ioredis';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class DocumentsService {
  private queue: Queue;

  constructor(private config: ConfigService) {
    const connection = new IORedis(this.config.get<string>('REDIS_URL', 'redis://localhost:6379'), {
      maxRetriesPerRequest: null,
    });
    this.queue = new Queue('documents', { connection });
  }

  async generatePayslip(payrollId: string, organizationId: string, data: Record<string, any>) {
    return this.queue.add('PAYSLIP', { type: 'PAYSLIP', payrollId, organizationId, data });
  }

  async generateOfferLetter(applicationId: string, organizationId: string, data: Record<string, any>) {
    return this.queue.add('OFFER_LETTER', { type: 'OFFER_LETTER', applicationId, organizationId, data });
  }

  async generateForm16(employeeId: string, year: number, organizationId: string, data: Record<string, any>) {
    return this.queue.add('FORM16', { type: 'FORM16', employeeId, year, organizationId, data });
  }

  async generateComplianceReport(reportId: string, organizationId: string, data: Record<string, any>) {
    return this.queue.add('COMPLIANCE_REPORT', { type: 'COMPLIANCE_REPORT', reportId, organizationId, data });
  }
}
