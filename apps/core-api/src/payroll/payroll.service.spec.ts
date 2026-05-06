import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PayrollService } from './payroll.service';

const mockPrisma = {
  employee: {
    findFirst: jest.fn(),
    findMany: jest.fn(),
  },
  employeeSeparation: {
    findFirst: jest.fn(),
  },
  generatedPayroll: {
    upsert: jest.fn(),
    findUnique: jest.fn(),
    findMany: jest.fn(),
    findFirst: jest.fn(),
    update: jest.fn(),
  },
  salaryBreakdown: {
    deleteMany: jest.fn(),
    createMany: jest.fn(),
  },
  payrollPolicy: {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  employeeSalary: {
    upsert: jest.fn(),
    findUnique: jest.fn(),
    findMany: jest.fn(),
  },
  $transaction: jest.fn(),
};

const mockCalculationService = {
  calculate: jest.fn(),
};

describe('PayrollService', () => {
  let service: PayrollService;

  beforeEach(() => {
    service = new PayrollService(
      mockPrisma as any,
      mockCalculationService as any,
      { generatePayslip: jest.fn() } as any,
    );
    jest.clearAllMocks();
  });

  describe('generatePayroll', () => {
    it('throws when the employee does not exist', async () => {
      mockPrisma.employee.findFirst.mockResolvedValue(null);

      await expect(
        service.generatePayroll('emp-1', 'org-1', 4, 2026),
      ).rejects.toThrow(NotFoundException);
    });

    it('blocks payroll periods after separation', async () => {
      mockPrisma.employee.findFirst.mockResolvedValue({
        id: 'emp-1',
        organizationId: 'org-1',
      });
      mockPrisma.employeeSeparation.findFirst.mockResolvedValue({
        effectiveDate: new Date('2026-04-08T00:00:00.000Z'),
        reinstatedAt: null,
      });

      await expect(
        service.generatePayroll('emp-1', 'org-1', 5, 2026),
      ).rejects.toThrow(BadRequestException);

      expect(mockCalculationService.calculate).not.toHaveBeenCalled();
    });

    it('allows final eligible payroll month for separated employees', async () => {
      mockPrisma.employee.findFirst.mockResolvedValue({
        id: 'emp-1',
        organizationId: 'org-1',
      });
      mockPrisma.employeeSeparation.findFirst.mockResolvedValue({
        effectiveDate: new Date('2026-04-08T00:00:00.000Z'),
        reinstatedAt: null,
      });
      mockCalculationService.calculate.mockResolvedValue({
        basicSalary: 1000,
        grossSalary: 2000,
        netSalary: 1500,
        pfEmployee: 0,
        pfEmployer: 0,
        esiEmployee: 0,
        esiEmployer: 0,
        pt: 0,
        tds: 0,
        breakdowns: [],
      });
      mockPrisma.generatedPayroll.upsert.mockResolvedValue({ id: 'pay-1' });
      mockPrisma.generatedPayroll.findUnique.mockResolvedValue({
        id: 'pay-1',
        employeeId: 'emp-1',
        breakdowns: [],
      });
      mockPrisma.$transaction.mockImplementation(async (callback: any) =>
        callback(mockPrisma),
      );

      const result = await service.generatePayroll('emp-1', 'org-1', 4, 2026);

      expect(result).toEqual({
        id: 'pay-1',
        employeeId: 'emp-1',
        breakdowns: [],
      });
      expect(mockCalculationService.calculate).toHaveBeenCalledWith(
        'emp-1',
        'org-1',
        4,
        2026,
      );
    });
  });
});
