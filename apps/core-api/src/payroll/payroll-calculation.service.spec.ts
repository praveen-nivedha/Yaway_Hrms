import { PayrollCalculationService } from './payroll-calculation.service';

describe('PayrollCalculationService — Indian Compliance Calculations', () => {
  let service: PayrollCalculationService;

  beforeEach(() => {
    service = new (PayrollCalculationService as any)({});
  });

  describe('calculatePF', () => {
    it('caps PF basis at ₹15,000 (1500000 paise) when basic > cap', () => {
      const result = service.calculatePF(2000000); // ₹20,000
      expect(result.employeeContribution).toBe(180000); // 12% of 1500000
      expect(result.employerContribution).toBe(180000);
    });

    it('uses actual basic when basic <= ₹15,000', () => {
      const result = service.calculatePF(1000000); // ₹10,000
      expect(result.employeeContribution).toBe(120000); // 12% of 1000000
      expect(result.employerContribution).toBe(120000);
    });
  });

  describe('calculateESI', () => {
    it('applies ESI when gross <= ₹21,000', () => {
      const result = service.calculateESI(1800000); // ₹18,000
      expect(result.employeeContribution).toBe(13500); // 0.75%
      expect(result.employerContribution).toBe(58500); // 3.25%
      expect(result.applicable).toBe(true);
    });

    it('skips ESI when gross > ₹21,000', () => {
      const result = service.calculateESI(2200000); // ₹22,000
      expect(result.employeeContribution).toBe(0);
      expect(result.employerContribution).toBe(0);
      expect(result.applicable).toBe(false);
    });
  });

  describe('calculatePT', () => {
    it('returns ₹200 PT for Karnataka when gross > ₹15,000', () => {
      expect(service.calculatePT(2000000, 'KA')).toBe(20000);
    });

    it('returns ₹200 PT for Karnataka when gross >= ₹15,000', () => {
      expect(service.calculatePT(1500000, 'KA')).toBe(20000);
    });

    it('returns 0 PT for unknown state', () => {
      expect(service.calculatePT(5000000, 'XX')).toBe(0);
    });
  });

  describe('calculateNetSalary', () => {
    it('net = gross - employeePF - employeeESI - PT (ESI not applicable above ₹21k)', () => {
      // gross=₹25,000, basic=₹12,500, KA state, no TDS
      // PF = 12% * 1250000 = 150000
      // ESI = 0 (gross > 21000)
      // PT = 20000 (KA, gross > 15000)
      // net = 2500000 - 150000 - 0 - 20000 - 0 = 2330000
      const result = service.calculateNetSalary({
        grossPaise: 2500000,
        basicPaise: 1250000,
        state: 'KA',
        annualTDSPaise: 0,
      });
      expect(result.netPaise).toBe(2330000);
      expect(result.employeePF).toBe(150000);
      expect(result.employeeESI).toBe(0);
      expect(result.pt).toBe(20000);
    });
  });
});
