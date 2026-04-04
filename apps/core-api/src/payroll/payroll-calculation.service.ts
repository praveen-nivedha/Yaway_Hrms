import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RuleType, TdsRegime } from '@prisma/client';

const PT_SLABS: Record<string, Array<{ thresholdPaise: number; monthlyPt: number }>> = {
  MH: [{ thresholdPaise: 1000000, monthlyPt: 20000 }],
  KA: [{ thresholdPaise: 1500000, monthlyPt: 20000 }],
  TN: [{ thresholdPaise: 2100000, monthlyPt: 20833 }],
  AP: [{ thresholdPaise: 1500000, monthlyPt: 16700 }],
  TS: [{ thresholdPaise: 1500000, monthlyPt: 16700 }],
  WB: [{ thresholdPaise: 1000000, monthlyPt: 20000 }],
};

const NEW_REGIME_SLABS_FY2026 = [
  { upTo: 30000000,  rate: 0    },
  { upTo: 60000000,  rate: 500  },
  { upTo: 90000000,  rate: 1000 },
  { upTo: 120000000, rate: 1500 },
  { upTo: 150000000, rate: 2000 },
  { upTo: Infinity,  rate: 3000 },
];

const OLD_REGIME_SLABS_FY2026 = [
  { upTo: 25000000,  rate: 0    },
  { upTo: 50000000,  rate: 500  },
  { upTo: 100000000, rate: 2000 },
  { upTo: Infinity,  rate: 3000 },
];

const NEW_REGIME_REBATE_LIMIT_PAISE = 70000000;

export interface PayrollBreakdownItem {
  ruleName: string;
  ruleType: RuleType;
  appliesTo: string;
  amount: number;
}

export interface PayrollCalculationResult {
  basicSalary: number;
  grossSalary: number;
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
    const salary = await this.prisma.employeeSalary.findUnique({
      where: { employeeId },
      include: { policy: { include: { rules: true } } },
    });
    if (!salary) throw new NotFoundException('No salary configured for employee');

    const attendance = await this.prisma.monthlyAttendanceSummary.findUnique({
      where: { employeeId_periodMonth_periodYear: { employeeId, periodMonth: month, periodYear: year } },
    });

    const basic = salary.basicSalary;
    const gross = salary.grossSalary;

    const rules = salary.policy?.rules ?? [];
    const overtimeMinutes = attendance?.overtimeMinutes ?? 0;
    const unpaidLeaveDays = attendance?.unpaidLeaveDays ?? 0;
    const ruleResult = this.applyPolicyRules(basic, gross, rules, overtimeMinutes, unpaidLeaveDays);

    const { pfEmployee, pfEmployer } = this.calculatePf(basic);
    const { esiEmployee, esiEmployer } = this.calculateEsi(gross);
    const pt = this.calculatePt(salary.ptState ?? '', gross);
    const tds = this.calculateTds(salary.tdsRegime, gross);

    const totalDeductions = pfEmployee + esiEmployee + pt + tds + ruleResult.totalDeductions;
    const netSalary = gross + ruleResult.totalAllowances - totalDeductions;

    const breakdowns: PayrollBreakdownItem[] = [
      ...ruleResult.breakdowns,
      { ruleName: 'PF Employee', ruleType: RuleType.DEDUCTION, appliesTo: 'basic', amount: pfEmployee },
      { ruleName: 'PF Employer', ruleType: RuleType.ALLOWANCE, appliesTo: 'basic', amount: pfEmployer },
      { ruleName: 'ESI Employee', ruleType: RuleType.DEDUCTION, appliesTo: 'gross', amount: esiEmployee },
      { ruleName: 'ESI Employer', ruleType: RuleType.ALLOWANCE, appliesTo: 'gross', amount: esiEmployer },
      { ruleName: 'Professional Tax', ruleType: RuleType.DEDUCTION, appliesTo: 'gross', amount: pt },
      { ruleName: 'TDS', ruleType: RuleType.DEDUCTION, appliesTo: 'gross', amount: tds },
    ];

    return {
      basicSalary: basic,
      grossSalary: gross,
      pfEmployee,
      pfEmployer,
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

  calculateEsi(grossPaise: number): { esiEmployee: number; esiEmployer: number } {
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

  calculateTds(regime: TdsRegime, monthlyGrossPaise: number): number {
    const annualGross = monthlyGrossPaise * 12;
    const standardDeduction = regime === TdsRegime.NEW ? 7500000 : 5000000;
    const taxableIncome = Math.max(0, annualGross - standardDeduction);

    const slabs = regime === TdsRegime.NEW ? NEW_REGIME_SLABS_FY2026 : OLD_REGIME_SLABS_FY2026;
    const annualTax = this.computeSlabTax(taxableIncome, slabs);

    if (regime === TdsRegime.NEW && taxableIncome <= NEW_REGIME_REBATE_LIMIT_PAISE) {
      return 0;
    }

    const cess = Math.floor((annualTax * 4) / 100);
    const totalAnnualTax = annualTax + cess;
    return Math.floor(totalAnnualTax / 12);
  }

  applyPolicyRules(
    basicPaise: number,
    grossPaise: number,
    rules: Array<{ name: string; ruleType: RuleType; appliesTo: string; isPercentage: boolean; value: number }>,
    overtimeMinutes: number = 0,
    unpaidLeaveDays: number = 0,
  ): { totalAllowances: number; totalDeductions: number; breakdowns: PayrollBreakdownItem[] } {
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
        const base = rule.appliesTo === 'basic' ? basicPaise : rule.appliesTo === 'gross' ? grossPaise : 0;
        amount = Math.floor((base * rule.value) / 10000);
      } else {
        amount = rule.value;
      }

      if (rule.ruleType === RuleType.ALLOWANCE) {
        totalAllowances += amount;
      } else {
        totalDeductions += amount;
      }

      breakdowns.push({ ruleName: rule.name, ruleType: rule.ruleType, appliesTo: rule.appliesTo, amount });
    }

    return { totalAllowances, totalDeductions, breakdowns };
  }

  // ─── Phase 6: Public compliance helpers ──────────────────

  calculatePF(basicPaise: number): { employeeContribution: number; employerContribution: number } {
    const PF_CAP_PAISE = 1500000; // ₹15,000
    const pfBasis = Math.min(basicPaise, PF_CAP_PAISE);
    const contribution = Math.round(pfBasis * 0.12);
    return { employeeContribution: contribution, employerContribution: contribution };
  }

  calculateESI(grossPaise: number): { employeeContribution: number; employerContribution: number; applicable: boolean } {
    const ESI_GROSS_LIMIT_PAISE = 2100000; // ₹21,000
    if (grossPaise > ESI_GROSS_LIMIT_PAISE) {
      return { employeeContribution: 0, employerContribution: 0, applicable: false };
    }
    return {
      employeeContribution: Math.round(grossPaise * 0.0075),
      employerContribution: Math.round(grossPaise * 0.0325),
      applicable: true,
    };
  }

  calculatePT(grossPaise: number, state: string): number {
    const PT_SLABS_V2: Record<string, { threshold: number; amount: number }[]> = {
      KA: [{ threshold: 1500000, amount: 20000 }],
      MH: [
        { threshold: 750000, amount: 17500 },
        { threshold: 1000000, amount: 20000 },
      ],
      AP: [{ threshold: 1500000, amount: 20000 }],
      TN: [{ threshold: 2100000, amount: 18200 }],
    };
    const slabs = PT_SLABS_V2[state] ?? [];
    for (const slab of [...slabs].reverse()) {
      if (grossPaise > slab.threshold) return slab.amount;
    }
    return 0;
  }

  calculateNetSalary(params: {
    grossPaise: number;
    basicPaise: number;
    state: string;
    annualTDSPaise: number;
  }): { netPaise: number; employeePF: number; employerPF: number; employeeESI: number; employerESI: number; pt: number; tds: number } {
    const { grossPaise, basicPaise, state, annualTDSPaise } = params;
    const pf = this.calculatePF(basicPaise);
    const esi = this.calculateESI(grossPaise);
    const pt = this.calculatePT(grossPaise, state);
    const tds = Math.round(annualTDSPaise / 12);
    const netPaise = grossPaise - pf.employeeContribution - esi.employeeContribution - pt - tds;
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
