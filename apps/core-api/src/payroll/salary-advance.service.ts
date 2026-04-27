import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSalaryAdvanceDto } from './dto/create-salary-advance.dto';
import { AdvanceStatus, EmployeeStatus } from '@prisma/client';

@Injectable()
export class SalaryAdvanceService {
  constructor(private prisma: PrismaService) {}

  async requestAdvance(
    userId: string,
    organizationId: string,
    dto: CreateSalaryAdvanceDto,
  ) {
    const employee = await this.prisma.employee.findFirst({
      where: { organizationId, user: { id: userId } },
    });
    if (!employee) throw new BadRequestException('No employee profile found');
    if (
      employee.status === EmployeeStatus.RESIGNED ||
      employee.status === EmployeeStatus.TERMINATED
    ) {
      throw new BadRequestException(
        'Offboarded employees cannot request salary advances. Contact HR.',
      );
    }

    return this.prisma.salaryAdvance.create({
      data: {
        organizationId,
        employeeId: employee.id,
        amount: dto.amount,
        reason: dto.reason,
        deductFromMonth: dto.deductFromMonth,
        deductFromYear: dto.deductFromYear,
        totalMonths: dto.totalMonths ?? 1,
      },
    });
  }

  async findAll(organizationId: string, employeeId?: string) {
    return this.prisma.salaryAdvance.findMany({
      where: {
        organizationId,
        ...(employeeId ? { employeeId } : {}),
      },
      include: {
        employee: { select: { firstName: true, lastName: true, employeeCode: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getMyAdvances(userId: string, organizationId: string) {
    const employee = await this.prisma.employee.findFirst({
      where: { organizationId, user: { id: userId } },
    });
    if (!employee) return [];
    return this.prisma.salaryAdvance.findMany({
      where: { organizationId, employeeId: employee.id },
      orderBy: { createdAt: 'desc' },
    });
  }

  async approve(id: string, approverId: string, organizationId: string) {
    const advance = await this.prisma.salaryAdvance.findFirst({
      where: { id, organizationId },
    });
    if (!advance) throw new NotFoundException('Salary advance not found');
    if (advance.status !== AdvanceStatus.PENDING) {
      throw new BadRequestException('Only PENDING advances can be approved');
    }
    const approverEmployee = await this.prisma.employee.findFirst({
      where: { organizationId, user: { id: approverId } },
    });
    return this.prisma.salaryAdvance.update({
      where: { id },
      data: {
        status: AdvanceStatus.APPROVED,
        approvedById: approverEmployee?.id ?? null,
        approvedAt: new Date(),
      },
    });
  }

  async reject(id: string, organizationId: string) {
    const advance = await this.prisma.salaryAdvance.findFirst({
      where: { id, organizationId },
    });
    if (!advance) throw new NotFoundException('Salary advance not found');
    if (advance.status !== AdvanceStatus.PENDING) {
      throw new BadRequestException('Only PENDING advances can be rejected');
    }
    return this.prisma.salaryAdvance.update({
      where: { id },
      data: { status: AdvanceStatus.REJECTED },
    });
  }

  async getMonthlyDeduction(
    employeeId: string,
    month: number,
    year: number,
  ): Promise<number> {
    const advances = await this.prisma.salaryAdvance.findMany({
      where: {
        employeeId,
        status: AdvanceStatus.APPROVED,
        OR: [
          { deductFromYear: { lt: year } },
          { deductFromYear: year, deductFromMonth: { lte: month } },
        ],
      },
    });

    let total = 0;
    for (const adv of advances) {
      if (adv.deductedMonths < adv.totalMonths) {
        total += Math.floor(adv.amount / adv.totalMonths);
      }
    }
    return total;
  }
}
