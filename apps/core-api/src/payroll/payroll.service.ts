import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePayrollPolicyDto } from './dto/create-payroll-policy.dto';
import { SetEmployeeSalaryDto } from './dto/set-employee-salary.dto';
import { PayrollCalculationService } from './payroll-calculation.service';
import { PayrollStatus, EmployeeStatus } from '@prisma/client';

@Injectable()
export class PayrollService {
  constructor(
    private prisma: PrismaService,
    private calculationService: PayrollCalculationService,
  ) {}

  // --- PayrollPolicy CRUD ---

  async findAllPolicies(organizationId: string) {
    return this.prisma.payrollPolicy.findMany({
      where: { organizationId, isActive: true },
      include: { rules: true },
      orderBy: { name: 'asc' },
    });
  }

  async findOnePolicy(id: string, organizationId: string) {
    const policy = await this.prisma.payrollPolicy.findFirst({
      where: { id, organizationId },
      include: { rules: true },
    });
    if (!policy) throw new NotFoundException('Payroll policy not found');
    return policy;
  }

  async createPolicy(organizationId: string, dto: CreatePayrollPolicyDto) {
    return this.prisma.payrollPolicy.create({
      data: {
        organizationId,
        name: dto.name,
        rules: dto.rules
          ? {
              create: dto.rules.map((rule) => ({
                name: rule.name,
                ruleType: rule.ruleType,
                appliesTo: rule.appliesTo,
                isPercentage: rule.isPercentage,
                value: rule.value,
              })),
            }
          : undefined,
      },
      include: { rules: true },
    });
  }

  async updatePolicy(
    id: string,
    organizationId: string,
    dto: Partial<CreatePayrollPolicyDto>,
  ) {
    await this.findOnePolicy(id, organizationId);
    return this.prisma.payrollPolicy.update({
      where: { id },
      data: { name: dto.name },
      include: { rules: true },
    });
  }

  async removePolicy(id: string, organizationId: string) {
    await this.findOnePolicy(id, organizationId);
    return this.prisma.payrollPolicy.update({
      where: { id },
      data: { isActive: false },
    });
  }

  // --- EmployeeSalary ---

  async setEmployeeSalary(
    employeeId: string,
    organizationId: string,
    dto: SetEmployeeSalaryDto,
  ) {
    const employee = await this.prisma.employee.findFirst({
      where: { id: employeeId, organizationId },
    });
    if (!employee) throw new NotFoundException('Employee not found');

    if (dto.grossSalary < dto.basicSalary) {
      throw new BadRequestException(
        'grossSalary must be greater than or equal to basicSalary',
      );
    }

    if (dto.payrollPolicyId) {
      await this.findOnePolicy(dto.payrollPolicyId, organizationId);
    }

    return this.prisma.employeeSalary.upsert({
      where: { employeeId },
      update: { ...dto },
      create: { organizationId, employeeId, ...dto },
      include: { policy: { include: { rules: true } } },
    });
  }

  async getEmployeeSalary(employeeId: string, organizationId: string) {
    const employee = await this.prisma.employee.findFirst({
      where: { id: employeeId, organizationId },
    });
    if (!employee) throw new NotFoundException('Employee not found');

    const salary = await this.prisma.employeeSalary.findUnique({
      where: { employeeId },
      include: { policy: { include: { rules: true } } },
    });
    if (!salary)
      throw new NotFoundException('No salary configured for this employee');
    return salary;
  }

  // --- Generate Payroll ---

  async generatePayroll(
    employeeId: string,
    organizationId: string,
    month: number,
    year: number,
  ) {
    const employee = await this.prisma.employee.findFirst({
      where: { id: employeeId, organizationId },
    });
    if (!employee) throw new NotFoundException('Employee not found');

    await this.assertPayrollGenerationAllowed(employeeId, organizationId, month, year);

    const calc = await this.calculationService.calculate(
      employeeId,
      organizationId,
      month,
      year,
    );

    return this.prisma.$transaction(async (tx) => {
      const payroll = await tx.generatedPayroll.upsert({
        where: {
          employeeId_periodMonth_periodYear: {
            employeeId,
            periodMonth: month,
            periodYear: year,
          },
        },
        update: {
          basicSalary: calc.basicSalary,
          grossSalary: calc.grossSalary,
          netSalary: calc.netSalary,
          pfEmployee: calc.pfEmployee,
          pfEmployer: calc.pfEmployer,
          esiEmployee: calc.esiEmployee,
          esiEmployer: calc.esiEmployer,
          pt: calc.pt,
          tds: calc.tds,
          status: PayrollStatus.DRAFT,
        },
        create: {
          organizationId,
          employeeId,
          periodMonth: month,
          periodYear: year,
          basicSalary: calc.basicSalary,
          grossSalary: calc.grossSalary,
          netSalary: calc.netSalary,
          pfEmployee: calc.pfEmployee,
          pfEmployer: calc.pfEmployer,
          esiEmployee: calc.esiEmployee,
          esiEmployer: calc.esiEmployer,
          pt: calc.pt,
          tds: calc.tds,
          status: PayrollStatus.DRAFT,
        },
      });

      await tx.salaryBreakdown.deleteMany({ where: { payrollId: payroll.id } });
      await tx.salaryBreakdown.createMany({
        data: calc.breakdowns.map((b) => ({
          payrollId: payroll.id,
          ruleName: b.ruleName,
          ruleType: b.ruleType,
          appliesTo: b.appliesTo,
          amount: b.amount,
        })),
      });

      return tx.generatedPayroll.findUnique({
        where: { id: payroll.id },
        include: { breakdowns: true },
      });
    });
  }

  async generatePayrollForAll(
    organizationId: string,
    month: number,
    year: number,
  ) {
    const employees = await this.prisma.employee.findMany({
      where: { organizationId, status: EmployeeStatus.ACTIVE },
      select: { id: true },
    });

    let generated = 0;
    const errors: Array<{ employeeId: string; error: string }> = [];

    for (const emp of employees) {
      try {
        await this.generatePayroll(emp.id, organizationId, month, year);
        generated++;
      } catch (err: unknown) {
        errors.push({
          employeeId: emp.id,
          error:
            err instanceof Error
              ? err.message
              : 'Unknown payroll generation error',
        });
      }
    }

    return { generated, total: employees.length, errors };
  }

  async getGeneratedPayroll(
    employeeId: string,
    organizationId: string,
    month: number,
    year: number,
  ) {
    const employee = await this.prisma.employee.findFirst({
      where: { id: employeeId, organizationId },
    });
    if (!employee) throw new NotFoundException('Employee not found');

    const payroll = await this.prisma.generatedPayroll.findUnique({
      where: {
        employeeId_periodMonth_periodYear: {
          employeeId,
          periodMonth: month,
          periodYear: year,
        },
      },
      include: { breakdowns: true },
    });
    if (!payroll)
      throw new NotFoundException('No payroll generated for this period');
    return payroll;
  }

  async findAllSalaries(organizationId: string) {
    return this.prisma.employeeSalary.findMany({
      where: { organizationId },
      include: {
        employee: {
          select: { firstName: true, lastName: true, employeeCode: true },
        },
      },
      orderBy: { effectiveFrom: 'desc' },
    });
  }

  async getMyPayrolls(userId: string, organizationId: string) {
    const employee = await this.prisma.employee.findFirst({
      where: { organizationId, user: { id: userId } },
    });
    if (!employee) throw new NotFoundException('No employee profile found');
    return this.prisma.generatedPayroll.findMany({
      where: { employeeId: employee.id, organizationId },
      orderBy: [{ periodYear: 'desc' }, { periodMonth: 'desc' }],
    });
  }

  async getAllGeneratedPayrolls(
    organizationId: string,
    month?: number,
    year?: number,
  ) {
    return this.prisma.generatedPayroll.findMany({
      where: {
        organizationId,
        ...(month ? { periodMonth: month } : {}),
        ...(year ? { periodYear: year } : {}),
      },
      include: {
        employee: {
          select: { firstName: true, lastName: true, employeeCode: true },
        },
      },
      orderBy: [{ periodYear: 'desc' }, { periodMonth: 'desc' }],
    });
  }

  async approvePayroll(id: string, organizationId: string) {
    const payroll = await this.prisma.generatedPayroll.findFirst({
      where: { id, organizationId },
    });
    if (!payroll) throw new NotFoundException('Payroll record not found');
    if (payroll.status !== PayrollStatus.DRAFT) {
      throw new BadRequestException('Only DRAFT payrolls can be approved');
    }
    return this.prisma.generatedPayroll.update({
      where: { id },
      data: { status: PayrollStatus.APPROVED },
    });
  }

  private async assertPayrollGenerationAllowed(
    employeeId: string,
    organizationId: string,
    month: number,
    year: number,
  ) {
    const latestSeparation = await this.prisma.employeeSeparation.findFirst({
      where: { organizationId, employeeId },
      orderBy: { createdAt: 'desc' },
    });
    if (!latestSeparation || latestSeparation.reinstatedAt) {
      return;
    }

    const cutoffYear = latestSeparation.effectiveDate.getFullYear();
    const cutoffMonth = latestSeparation.effectiveDate.getMonth() + 1;
    const requestedAfterCutoff =
      year > cutoffYear || (year === cutoffYear && month > cutoffMonth);

    if (requestedAfterCutoff) {
      throw new BadRequestException(
        `Payroll cannot be generated after employee separation. Final eligible payroll period is ${cutoffYear}-${String(cutoffMonth).padStart(2, '0')}.`,
      );
    }
  }
}
