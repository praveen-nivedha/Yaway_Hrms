import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePayrollPolicyDto } from './dto/create-payroll-policy.dto';
import { SetEmployeeSalaryDto } from './dto/set-employee-salary.dto';
import { PayrollCalculationService } from './payroll-calculation.service';
import { DocumentsService } from '../documents/documents.service';
import { PayrollStatus, EmployeeStatus, RuleType } from '@prisma/client';
import { createPayslipSignedUrl } from '../common/supabase.helper';

@Injectable()
export class PayrollService {
  constructor(
    private prisma: PrismaService,
    private calculationService: PayrollCalculationService,
    private documentsService: DocumentsService,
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
          lopDays: calc.lopDays,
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
          lopDays: calc.lopDays,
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
        policy: { select: { name: true } },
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

  async getPayslipUrl(payrollId: string, userId: string, organizationId: string) {
    const employee = await this.prisma.employee.findFirst({
      where: { organizationId, user: { id: userId } },
    });
    if (!employee) throw new NotFoundException('No employee profile found');

    const payroll = await this.prisma.generatedPayroll.findFirst({
      where: { id: payrollId, employeeId: employee.id, organizationId },
    });
    if (!payroll) throw new NotFoundException('Payroll record not found');
    if (!payroll.payslipUrl) throw new NotFoundException('Payslip not yet generated');

    const url = await createPayslipSignedUrl(payroll.payslipUrl);
    return { url };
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

    const approved = await this.prisma.generatedPayroll.update({
      where: { id },
      data: { status: PayrollStatus.APPROVED },
      include: {
        breakdowns: true,
        employee: {
          select: {
            firstName: true,
            lastName: true,
            employeeCode: true,
            panNumber: true,
            bankAccountNo: true,
            joiningDate: true,
            employmentType: true,
            pfNumber: true,
            department: { select: { name: true } },
          },
        },
      },
    });

    const [org, monthlySummary] = await Promise.all([
      this.prisma.organization.findUnique({
        where: { id: organizationId },
        select: { name: true },
      }),
      this.prisma.monthlyAttendanceSummary.findUnique({
        where: {
          employeeId_periodMonth_periodYear: {
            employeeId: approved.employeeId,
            periodMonth: approved.periodMonth,
            periodYear: approved.periodYear,
          },
        },
        select: { presentDays: true, paidLeaveDays: true },
      }),
    ]);

    const MONTH_NAMES = ['', 'January', 'February', 'March', 'April', 'May',
      'June', 'July', 'August', 'September', 'October', 'November', 'December'];

    const allowances = approved.breakdowns.filter(b => b.ruleType === RuleType.ALLOWANCE);
    const deductions = approved.breakdowns.filter(b => b.ruleType === RuleType.DEDUCTION);
    const maxRows = Math.max(allowances.length, deductions.length, 1);

    const earningsRows = Array.from({ length: maxRows }, (_, i) => ({
      earningLabel: allowances[i]?.ruleName ?? '',
      earningAmount: allowances[i] ? formatRupees(allowances[i].amount) : '',
      deductionLabel: deductions[i]?.ruleName ?? '',
      deductionAmount: deductions[i] ? formatRupees(deductions[i].amount) : '',
    }));

    const totalEarnings = allowances.reduce((s, b) => s + b.amount, 0);
    const totalDeductions = deductions.reduce((s, b) => s + b.amount, 0);

    const daysWorked = (monthlySummary?.presentDays ?? 0) + (monthlySummary?.paidLeaveDays ?? 0);

    void this.documentsService.generatePayslip(id, organizationId, {
      orgName: org?.name ?? '',
      employeeName: `${approved.employee.firstName} ${approved.employee.lastName}`,
      employeeCode: approved.employee.employeeCode,
      department: approved.employee.department?.name ?? '',
      pan: approved.employee.panNumber ?? undefined,
      bankAccount: approved.employee.bankAccountNo ?? undefined,
      joiningDate: approved.employee.joiningDate
        ? approved.employee.joiningDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
        : undefined,
      employmentType: approved.employee.employmentType ?? undefined,
      pfNumber: approved.employee.pfNumber ?? undefined,
      daysWorked,
      lopDays: approved.lopDays,
      month: MONTH_NAMES[approved.periodMonth],
      year: approved.periodYear,
      earningsRows,
      totalEarnings: formatRupees(totalEarnings),
      totalDeductions: formatRupees(totalDeductions),
      netPay: formatRupees(approved.netSalary),
      netPayWords: rupeesInWords(Math.round(approved.netSalary / 100)),
    });

    return approved;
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

function formatRupees(paise: number): string {
  return '₹' + (paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function rupeesInWords(rupees: number): string {
  if (rupees === 0) return 'Zero Rupees Only';
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function words(n: number): string {
    if (n === 0) return '';
    if (n < 20) return ones[n] + ' ';
    if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '') + ' ';
    if (n < 1000) return ones[Math.floor(n / 100)] + ' Hundred ' + words(n % 100);
    if (n < 100000) return words(Math.floor(n / 1000)) + 'Thousand ' + words(n % 1000);
    if (n < 10000000) return words(Math.floor(n / 100000)) + 'Lakh ' + words(n % 100000);
    return words(Math.floor(n / 10000000)) + 'Crore ' + words(n % 10000000);
  }

  return words(rupees).trim() + ' Rupees Only';
}
