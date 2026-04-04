import { Test, TestingModule } from '@nestjs/testing';
import { PayrollCalculationService } from './payroll-calculation.service';
import { PrismaService } from '../prisma/prisma.service';
import { TdsRegime, RuleType } from '@prisma/client';

const mockPrisma = {
  employeeSalary: { findUnique: jest.fn() },
  monthlyAttendanceSummary: { findUnique: jest.fn() },
};

describe('PayrollCalculationService', () => {
  let service: PayrollCalculationService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PayrollCalculationService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<PayrollCalculationService>(PayrollCalculationService);
    jest.clearAllMocks();
  });

  const baseEmployee = {
    employeeId: 'emp-1',
    organizationId: 'org-1',
    basicSalary: 3000000,
    grossSalary: 5000000,
    tdsRegime: TdsRegime.NEW,
    ptState: 'MH',
    payrollPolicyId: null,
    policy: null,
  };

  describe('Provident Fund (PF)', () => {
    it('calculates PF at 12% of basic when basic <= ₹15,000', () => {
      const pf = service.calculatePf(1200000);
      expect(pf.pfEmployee).toBe(144000);
      expect(pf.pfEmployer).toBe(144000);
    });

    it('caps PF basic at ₹15,000 when basic exceeds cap', () => {
      const pf = service.calculatePf(3000000);
      expect(pf.pfEmployee).toBe(180000);
      expect(pf.pfEmployer).toBe(180000);
    });

    it('uses exact basic at cap boundary', () => {
      const pf = service.calculatePf(1500000);
      expect(pf.pfEmployee).toBe(180000);
    });
  });

  describe('Employee State Insurance (ESI)', () => {
    it('calculates ESI when gross <= ₹21,000', () => {
      const esi = service.calculateEsi(2000000);
      expect(esi.esiEmployee).toBe(15000);
      expect(esi.esiEmployer).toBe(65000);
    });

    it('ESI is zero when gross > ₹21,000', () => {
      const esi = service.calculateEsi(2500000);
      expect(esi.esiEmployee).toBe(0);
      expect(esi.esiEmployer).toBe(0);
    });

    it('applies ESI at ₹21,000 boundary', () => {
      const esi = service.calculateEsi(2100000);
      expect(esi.esiEmployee).toBe(15750);
      expect(esi.esiEmployer).toBe(68250);
    });

    it('ESI is zero just above ₹21,000', () => {
      const esi = service.calculateEsi(2100001);
      expect(esi.esiEmployee).toBe(0);
    });
  });

  describe('Professional Tax (PT)', () => {
    it('MH PT: gross >= ₹10,000 → ₹200/month', () => {
      expect(service.calculatePt('MH', 1000000)).toBe(20000);
    });

    it('KA PT: gross >= ₹15,000 → ₹200/month', () => {
      expect(service.calculatePt('KA', 1500000)).toBe(20000);
    });

    it('TN PT: gross >= ₹21,000 → positive', () => {
      expect(service.calculatePt('TN', 2500000)).toBeGreaterThan(0);
    });

    it('returns 0 for unknown state', () => {
      expect(service.calculatePt('XX', 5000000)).toBe(0);
    });

    it('returns 0 below MH threshold', () => {
      expect(service.calculatePt('MH', 500000)).toBe(0);
    });
  });

  describe('TDS (New Regime)', () => {
    it('returns 0 when annual taxable <= ₹7L (87A rebate)', () => {
      expect(service.calculateTds(TdsRegime.NEW, 300000)).toBe(0);
    });

    it('returns a non-negative number for higher income', () => {
      const tds = service.calculateTds(TdsRegime.NEW, 100000);
      expect(typeof tds).toBe('number');
      expect(tds).toBeGreaterThanOrEqual(0);
    });
  });

  describe('applyPolicyRules', () => {
    it('adds a fixed allowance', () => {
      const rules = [{ name: 'HRA', ruleType: RuleType.ALLOWANCE, appliesTo: 'fixed', isPercentage: false, value: 100000 }];
      const result = service.applyPolicyRules(3000000, 5000000, rules, 0);
      expect(result.totalAllowances).toBe(100000);
      expect(result.totalDeductions).toBe(0);
    });

    it('adds a percentage-of-basic allowance', () => {
      const rules = [{ name: 'HRA', ruleType: RuleType.ALLOWANCE, appliesTo: 'basic', isPercentage: true, value: 4000 }];
      const result = service.applyPolicyRules(3000000, 5000000, rules, 0);
      expect(result.totalAllowances).toBe(1200000);
    });

    it('applies a deduction rule', () => {
      const rules = [{ name: 'Advance', ruleType: RuleType.DEDUCTION, appliesTo: 'fixed', isPercentage: false, value: 500000 }];
      const result = service.applyPolicyRules(3000000, 5000000, rules, 0);
      expect(result.totalDeductions).toBe(500000);
    });
  });

  describe('calculate()', () => {
    it('produces a complete payroll breakdown', async () => {
      mockPrisma.employeeSalary.findUnique.mockResolvedValue({
        ...baseEmployee,
        policy: {
          rules: [{ name: 'HRA', ruleType: RuleType.ALLOWANCE, appliesTo: 'basic', isPercentage: true, value: 4000 }],
        },
      });
      mockPrisma.monthlyAttendanceSummary.findUnique.mockResolvedValue({
        presentDays: 22, absentDays: 0, paidLeaveDays: 1, unpaidLeaveDays: 0,
        workedMinutes: 11880, overtimeMinutes: 0,
      });

      const result = await service.calculate('emp-1', 'org-1', 4, 2026);

      expect(result.basicSalary).toBe(3000000);
      expect(result.grossSalary).toBe(5000000);
      expect(result.pfEmployee).toBe(180000);
      expect(result.esiEmployee).toBe(0);
      expect(result.pt).toBe(20000);
      expect(result.netSalary).toBe(
        5000000 - result.pfEmployee - result.esiEmployee - result.pt - result.tds
        + result.totalAllowances - result.totalDeductions,
      );
      expect(Array.isArray(result.breakdowns)).toBe(true);
    });
  });
});
