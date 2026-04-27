import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Queue } from 'bullmq';
import IORedis from 'ioredis';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class DocumentsService implements OnModuleInit, OnModuleDestroy {
  private connection: IORedis;
  private queue: Queue;

  constructor(private config: ConfigService) {}

  onModuleInit() {
    this.connection = new IORedis(
      this.config.get<string>('REDIS_URL', 'redis://localhost:6379'),
      { maxRetriesPerRequest: null },
    );
    this.connection.on('error', () => {});
    this.queue = new Queue('documents', { connection: this.connection });
    this.queue.on('error', () => {});
  }

  async onModuleDestroy() {
    await this.queue.close().catch(() => {});
    await this.connection.quit().catch(() => {});
  }

  async generatePayslip(
    payrollId: string,
    organizationId: string,
    data: Record<string, unknown>,
  ) {
    return this.enqueue('PAYSLIP', {
      type: 'PAYSLIP',
      payrollId,
      organizationId,
      data,
    });
  }

  async generateOfferLetter(
    applicationId: string,
    organizationId: string,
    data: Record<string, unknown>,
  ) {
    return this.enqueue('OFFER_LETTER', {
      type: 'OFFER_LETTER',
      applicationId,
      organizationId,
      data,
    });
  }

  async generateForm16(
    employeeId: string,
    year: number,
    organizationId: string,
    data: Record<string, unknown>,
  ) {
    return this.enqueue('FORM16', {
      type: 'FORM16',
      employeeId,
      year,
      organizationId,
      data,
    });
  }

  async generateComplianceReport(
    reportId: string,
    organizationId: string,
    data: Record<string, unknown>,
  ) {
    return this.enqueue('COMPLIANCE_REPORT', {
      type: 'COMPLIANCE_REPORT',
      reportId,
      organizationId,
      data,
    });
  }

  private async enqueue(name: string, payload: Record<string, unknown>) {
    return this.queue.add(name, payload).catch(() => null);
  }
}
