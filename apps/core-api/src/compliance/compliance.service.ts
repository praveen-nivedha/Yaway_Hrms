import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DocumentsService } from '../documents/documents.service';
import { RequestReportDto } from './dto/request-report.dto';
import { ReportStatus } from '@prisma/client';

@Injectable()
export class ComplianceService {
  constructor(
    private prisma: PrismaService,
    private documents: DocumentsService,
  ) {}

  async requestReport(
    organizationId: string,
    userId: string,
    dto: RequestReportDto,
  ) {
    const report = await this.prisma.complianceReport.create({
      data: {
        type: dto.type,
        periodMonth: dto.periodMonth,
        periodYear: dto.periodYear,
        organizationId,
        requestedById: userId,
        status: ReportStatus.PENDING,
      },
    });

    await this.triggerGeneration(report.id, organizationId, dto).catch(
      () => {},
    );
    return report;
  }

  private async triggerGeneration(
    reportId: string,
    organizationId: string,
    dto: RequestReportDto,
  ) {
    const { type, periodMonth, periodYear } = dto;

    if (type === 'PF' || type === 'ESI') {
      const payrolls = await this.prisma.generatedPayroll.findMany({
        where: { organizationId, periodMonth, periodYear },
        include: { employee: true },
      });

      const rows = payrolls.map((p) => ({
        employeeCode: p.employee.employeeCode,
        employeeName: `${p.employee.firstName} ${p.employee.lastName}`,
        pfNumber: p.employee.pfNumber ?? 'N/A',
        esiNumber: p.employee.esiNumber ?? 'N/A',
        basicSalary: p.basicSalary / 100,
        grossSalary: p.grossSalary / 100,
        pfEmployee: p.pfEmployee / 100,
        pfEmployer: p.pfEmployer / 100,
        esiEmployee: p.esiEmployee / 100,
        esiEmployer: p.esiEmployer / 100,
      }));

      await this.documents.generateComplianceReport(reportId, organizationId, {
        type,
        periodMonth,
        periodYear,
        rows,
      });
    }

    if (type === 'SALARY_REGISTER') {
      const payrolls = await this.prisma.generatedPayroll.findMany({
        where: { organizationId, periodMonth, periodYear },
        include: { employee: { include: { department: true } } },
      });
      await this.documents.generateComplianceReport(reportId, organizationId, {
        type,
        periodMonth,
        periodYear,
        payrolls,
      });
    }
  }

  async findAll(organizationId: string) {
    return this.prisma.complianceReport.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateFileUrl(id: string, url: string) {
    return this.prisma.complianceReport.update({
      where: { id },
      data: {
        fileUrl: url,
        status: ReportStatus.GENERATED,
        generatedAt: new Date(),
      },
    });
  }
}
