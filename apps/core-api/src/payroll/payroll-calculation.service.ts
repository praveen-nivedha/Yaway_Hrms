import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RuleType, TdsRegime } from '@prisma/client';

// Professional Tax slabs by state (monthly, in paise). FY 2025-26.
// Each entry: if grossPaise >= thresholdPaise → apply monthlyPt.
// Entries must be in ascending threshold order; highest match wins.
const PT_SLABS: Record<
  string,
  Array<{ thresholdPaise: number; monthlyPt: number }>
> = {
  // Maharashtra: <₹7,500=nil, ₹7,500-₹10,000=₹175, >₹10,000=₹200
  MH: [
    { thresholdPaise: 750000, monthlyPt: 17500 },
    { thresholdPaise: 1000001, monthlyPt: 20000 },
  ],
  // Karnataka: <₹15,000=nil, ≥₹15,000=₹200
  KA: [{ thresholdPaise: 1500000, monthlyPt: 20000 }],
  // Tamil Nadu: ≥₹21,000=₹165 (₹990 per half-year)
  TN: [{ thresholdPaise: 2100000, monthlyPt: 16500 }],
  // Andhra Pradesh: ≥₹15,000=₹200
  AP: [{ thresholdPaise: 1500000, monthlyPt: 20000 }],
  // Telangana: ≥₹15,000=₹200
  TS: [{ thresholdPaise: 1500000, monthlyPt: 20000 }],
  // West Bengal: tiered slabs
  WB: [
    { thresholdPaise: 1000001, monthlyPt: 11000 },
    { thresholdPaise: 1500001, monthlyPt: 13000 },
    { thresholdPaise: 2500001, monthlyPt: 15000 },
    { thresholdPaise: 4000001, monthlyPt: 20000 },
  ],
  // Kerala: ≥₹2,000=₹208 (₹2,500/year)
  KL: [{ thresholdPaise: 200000, monthlyPt: 20800 }],
  // Gujarat: ≥₹12,000=₹200
  GJ: [{ thresholdPaise: 1200000, monthlyPt: 20000 }],
  // Madhya Pradesh: ≥₹18,750=₹208
  MP: [{ thresholdPaise: 1875000, monthlyPt: 20800 }],
  // Punjab: ≥₹15,000=₹200
  PB: [{ thresholdPaise: 1500000, monthlyPt: 20000 }],
  // Odisha: ≥₹15,000=₹200
  OR: [{ thresholdPaise: 1500000, monthlyPt: 20000 }],
};

// New Tax Regime FY2025-26 (Budget 2025) — all values in paise
// Slabs: 0-₹4L=0%, ₹4L-₹8L=5%, ₹8L-₹12L=10%, ₹12L-₹16L=15%, ₹16L-₹20L=20%, ₹20L-₹24L=25%, >₹24L=30%
// Rebate u/s 87A: nil tax if total income ≤ ₹12L
// Standard deduction: ₹75,000
const NEW_REGIME_SLABS_FY2026 = [
  { upTo: 40000000, rate: 0 }, // 0-₹4L: 0%
  { upTo: 80000000, rate: 500 }, // ₹4L-₹8L: 5%
  { upTo: 120000000, rate: 1000 }, // ₹8L-₹12L: 10%
  { upTo: 160000000, rate: 1500 }, // ₹12L-₹16L: 15%
  { upTo: 200000000, rate: 2000 }, // ₹16L-₹20L: 20%
  { upTo: 240000000, rate: 2500 }, // ₹20L-₹24L: 25%
  { upTo: Infinity, rate: 3000 }, // >₹24L: 30%
];
const NEW_REGIME_REBATE_LIMIT_PAISE = 120000000; // ₹12L — nil tax if income ≤ ₹12L

// Old Tax Regime FY2025-26 — all values in paise
// Standard deduction: ₹50,000; 80C: ₹1,50,000; HRA: ~40% of basic estimated
// Slabs: 0-₹2.5L=0%, ₹2.5L-₹5L=5%, ₹5L-₹10L=20%, >₹10L=30%
const OLD_REGIME_SLABS_FY2026 = [
  { upTo: 25000000, rate: 0 }, // 0-₹2.5L: 0%
  { upTo: 50000000, rate: 500 }, // ₹2.5L-₹5L: 5%
  { upTo: 100000000, rate: 2000 }, // ₹5L-₹10L: 20%
  { upTo: Infinity, rate: 3000 }, // >₹10L: 30%
];
// Old regime: rebate u/s 87A if net taxable income ≤ ₹5L
const OLD_REGIME_REBATE_LIMIT_PAISE = 50000000;

export interface PayrollBreakdownItem {
  ruleName: string;
  ruleType: RuleType;
  appliesTo: string;
  amount: number;
}

export interface PayrollCalculationResult {
  basicSalary: number;
  grossSalary: number;
  lopDays: number;
  pfEmployee: number;
  pfEmployer: number;
  esiEmployee: number;
  esiEmployer: number;
  pt: number;
  tds: number;
  totalAllowances: number;
  totalDeductions: number;
  netSalary: number;
  breakdowns: PayrollBreakdownItem[];
}

@Injectable()
export class PayrollCalculationService {
  constructor(private prisma: PrismaService) {}

  async calculate(
    employeeId: string,
    organizationId: string,
    month: number,
    year: number,
  ): Promise<PayrollCalculationResult> {
    const salary = await this.prisma.employeeSalary.findFirst({
      where: { employeeId, organizationId },
      include: { policy: { include: { rules: true } } },
    });
    if (!salary)
      throw new NotFoundException('No salary configured for employee');

    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0);

    const [attendance, absentCount, halfDayCount, unpaidLeaveRequests] = await Promise.all([
      this.prisma.monthlyAttendanceSummary.findUnique({
        where: {
          employeeId_periodMonth_periodYear: {
            employeeId,
            periodMonth: month,
            periodYear: year,
          },
        },
      }),
      this.prisma.attendanceDay.count({
        where: { employeeId, organizationId, date: { gte: startDate, lte: endDate }, status: 'ABSENT' },
      }),
      this.prisma.attendanceDay.count({
        where: { employeeId, organizationId, date: { gte: startDate, lte: endDate }, status: 'HALF_DAY' },
      }),
      this.prisma.leaveRequest.findMany({
        where: {
          employeeId,
          organizationId,
          status: 'APPROVED',
          startDate: { lte: endDate },
          endDate: { gte: startDate },
          leaveType: { isPaid: false },
        },
        select: { totalDays: true },
      }),
    ]);

    const basic = salary.basicSalary;
    const gross = salary.grossSalary;

    const rules = salary.policy?.rules ?? [];
    const overtimeMinutes = attendance?.overtimeMinutes ?? 0;
    // Absent days + half days (0.5 each) + approved unpaid leave days = total LOP
    const unpaidLeaveDayCount = unpaidLeaveRequests.reduce((sum, r) => sum + r.totalDays, 0);
    const unpaidLeaveDays = absentCount + Math.floor(halfDayCount / 2) + unpaidLeaveDayCount;
    const ruleResult = this.applyPolicyRules(
      basic,
      gross,
      rules,
      overtimeMinutes,
      unpaidLeaveDays,
    );

    const { pfEmployee, pfEmployer } = this.calculatePf(basic);
    const { esiEmployee, esiEmployer } = this.calculateEsi(gross);
    const pt = this.calculatePt(salary.ptState ?? '', gross);
    const tds = this.calculateTds(salary.tdsRegime, gross, basic);

    const totalDeductions =
      pfEmployee + esiEmployee + pt + tds + ruleResult.totalDeductions;
    const netSalary = gross + ruleResult.totalAllowances - totalDeductions;

    const breakdowns: PayrollBreakdownItem[] = [
      ...ruleResult.breakdowns,
      {
        ruleName: 'PF Employee',
        ruleType: RuleType.DEDUCTION,
        appliesTo: 'basic',
        amount: pfEmployee,
      },
      {
        ruleName: 'PF Employer',
        ruleType: RuleType.ALLOWANCE,
        appliesTo: 'basic',
        amount: pfEmployer,
      },
      {
        ruleName: 'ESI Employee',
        ruleType: RuleType.DEDUCTION,
        appliesTo: 'gross',
        amount: esiEmployee,
      },
      {
        ruleName: 'ESI Employer',
        ruleType: RuleType.ALLOWANCE,
        appliesTo: 'gross',
        amount: esiEmployer,
      },
      {
        ruleName: 'Professional Tax',
        ruleType: RuleType.DEDUCTION,
        appliesTo: 'gross',
        amount: pt,
      },
      {
        ruleName: 'TDS',
        ruleType: RuleType.DEDUCTION,
        appliesTo: 'gross',
        amount: tds,
      },
    ];

    return {
      basicSalary: basic,
      grossSalary: gross,
      pfEmployee,
      pfEmployer,
      lopDays: unpaidLeaveDays,
      esiEmployee,
      esiEmployer,
      pt,
      tds,
      totalAllowances: ruleResult.totalAllowances,
      totalDeductions: ruleResult.totalDeductions,
      netSalary,
      breakdowns,
    };
  }

  calculatePf(basicPaise: number): { pfEmployee: number; pfEmployer: number } {
    const PF_BASIC_CAP = 1500000;
    const effectiveBasic = Math.min(basicPaise, PF_BASIC_CAP);
    const pfEmployee = Math.floor((effectiveBasic * 12) / 100);
    return { pfEmployee, pfEmployer: pfEmployee };
  }

  calculateEsi(grossPaise: number): {
    esiEmployee: number;
    esiEmployer: number;
  } {
    const ESI_GROSS_LIMIT = 2100000;
    if (grossPaise > ESI_GROSS_LIMIT) {
      return { esiEmployee: 0, esiEmployer: 0 };
    }
    const esiEmployee = Math.floor((grossPaise * 75) / 10000);
    const esiEmployer = Math.floor((grossPaise * 325) / 10000);
    return { esiEmployee, esiEmployer };
  }

  calculatePt(ptState: string, grossPaise: number): number {
    const slabs = PT_SLABS[ptState?.toUpperCase()];
    if (!slabs) return 0;
    let pt = 0;
    for (const slab of slabs) {
      if (grossPaise >= slab.thresholdPaise) {
        pt = slab.monthlyPt;
      }
    }
    return pt;
  }

  calculateTds(
    regime: TdsRegime,
    monthlyGrossPaise: number,
    monthlyBasicPaise?: number,
  ): number {
    const annualGross = monthlyGrossPaise * 12;

    let taxableIncome: number;

    if (regime === TdsRegime.NEW) {
      // New regime: only standard deduction ₹75,000
      const standardDeduction = 7500000;
      taxableIncome = Math.max(0, annualGross - standardDeduction);
    } else {
      // Old regime: standard deduction ₹50,000 + HRA exemption (40% of basic) + 80C ₹1.5L
      const standardDeduction = 5000000;
      const annualBasic =
        (monthlyBasicPaise ?? Math.floor(monthlyGrossPaise * 0.4)) * 12;
      const hraExemption = Math.floor(annualBasic * 0.4); // conservative 40% of basic (non-metro)
      const deduction80C = 15000000; // ₹1.5L
      taxableIncome = Math.max(
        0,
        annualGross - standardDeduction - hraExemption - deduction80C,
      );
    }

    const slabs =
      regime === TdsRegime.NEW
        ? NEW_REGIME_SLABS_FY2026
        : OLD_REGIME_SLABS_FY2026;
    const annualTax = this.computeSlabTax(taxableIncome, slabs);

    // Section 87A rebate — applies when net taxable income (after deductions) is within limit
    const rebateLimit =
      regime === TdsRegime.NEW
        ? NEW_REGIME_REBATE_LIMIT_PAISE
        : OLD_REGIME_REBATE_LIMIT_PAISE;
    if (taxableIncome <= rebateLimit) return 0;

    // Health & Education Cess: 4%
    const cess = Math.floor((annualTax * 4) / 100);
    return Math.floor((annualTax + cess) / 12);
  }

  applyPolicyRules(
    basicPaise: number,
    grossPaise: number,
    rules: Array<{
      name: string;
      ruleType: RuleType;
      appliesTo: string;
      isPercentage: boolean;
      value: number;
    }>,
    overtimeMinutes: number = 0,
    unpaidLeaveDays: number = 0,
  ): {
    totalAllowances: number;
    totalDeductions: number;
    breakdowns: PayrollBreakdownItem[];
  } {
    let totalAllowances = 0;
    let totalDeductions = 0;
    const breakdowns: PayrollBreakdownItem[] = [];

    for (const rule of rules) {
      let amount = 0;

      if (rule.appliesTo === 'overtime') {
        amount = Math.floor((rule.value * overtimeMinutes) / 60);
      } else if (rule.appliesTo === 'unpaid_leave') {
        const dailyRatePaise = Math.floor(grossPaise / 26);
        amount = dailyRatePaise * unpaidLeaveDays;
      } else if (rule.isPercentage) {
        const base =
          rule.appliesTo === 'basic'
            ? basicPaise
            : rule.appliesTo === 'gross'
              ? grossPaise
              : 0;
        amount = Math.floor((base * rule.value) / 10000);
      } else {
        amount = rule.value;
      }

      if (rule.ruleType === RuleType.ALLOWANCE) {
        totalAllowances += amount;
      } else {
        totalDeductions += amount;
      }

      breakdowns.push({
        ruleName: rule.name,
        ruleType: rule.ruleType,
        appliesTo: rule.appliesTo,
        amount,
      });
    }

    return { totalAllowances, totalDeductions, breakdowns };
  }

  // ─── Phase 6: Public compliance helpers ──────────────────
  // Delegate to the internal methods to ensure a single rounding implementation.

  calculatePF(basicPaise: number): {
    employeeContribution: number;
    employerContribution: number;
  } {
    const { pfEmployee, pfEmployer } = this.calculatePf(basicPaise);
    return { employeeContribution: pfEmployee, employerContribution: pfEmployer };
  }

  calculateESI(grossPaise: number): {
    employeeContribution: number;
    employerContribution: number;
    applicable: boolean;
  } {
    const { esiEmployee, esiEmployer } = this.calculateEsi(grossPaise);
    return {
      employeeContribution: esiEmployee,
      employerContribution: esiEmployer,
      applicable: grossPaise <= 2100000,
    };
  }

  // Alias used by compliance helpers — delegates to the same PT_SLABS as calculatePt
  calculatePT(grossPaise: number, state: string): number {
    return this.calculatePt(state, grossPaise);
  }

  calculateNetSalary(params: {
    grossPaise: number;
    basicPaise: number;
    state: string;
    annualTDSPaise: number;
  }): {
    netPaise: number;
    employeePF: number;
    employerPF: number;
    employeeESI: number;
    employerESI: number;
    pt: number;
    tds: number;
  } {
    const { grossPaise, basicPaise, state, annualTDSPaise } = params;
    const pf = this.calculatePF(basicPaise);
    const esi = this.calculateESI(grossPaise);
    const pt = this.calculatePT(grossPaise, state);
    const tds = Math.round(annualTDSPaise / 12);
    const netPaise =
      grossPaise -
      pf.employeeContribution -
      esi.employeeContribution -
      pt -
      tds;
    return {
      netPaise,
      employeePF: pf.employeeContribution,
      employerPF: pf.employerContribution,
      employeeESI: esi.employeeContribution,
      employerESI: esi.employerContribution,
      pt,
      tds,
    };
  }

  private computeSlabTax(
    taxableIncomePaise: number,
    slabs: Array<{ upTo: number; rate: number }>,
  ): number {
    let tax = 0;
    let previousLimit = 0;
    for (const slab of slabs) {
      if (taxableIncomePaise <= previousLimit) break;
      const slabTop = Math.min(taxableIncomePaise, slab.upTo);
      const slabIncome = slabTop - previousLimit;
      tax += Math.floor((slabIncome * slab.rate) / 10000);
      previousLimit = slab.upTo;
    }
    return tax;
  }
}
