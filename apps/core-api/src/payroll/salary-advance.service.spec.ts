import { BadRequestException } from '@nestjs/common';
import { SalaryAdvanceService } from './salary-advance.service';

const mockPrisma = {
  employee: {
    findFirst: jest.fn(),
  },
  salaryAdvance: {
    create: jest.fn(),
    findMany: jest.fn(),
    findFirst: jest.fn(),
    update: jest.fn(),
  },
};

describe('SalaryAdvanceService', () => {
  let service: SalaryAdvanceService;

  beforeEach(() => {
    service = new SalaryAdvanceService(mockPrisma as any);
    jest.clearAllMocks();
  });

  describe('requestAdvance', () => {
    it('rejects requests from offboarded employees', async () => {
      mockPrisma.employee.findFirst.mockResolvedValue({
        id: 'emp-1',
        status: 'TERMINATED',
      });

      await expect(
        service.requestAdvance('user-1', 'org-1', {
          amount: 100000,
          reason: 'Emergency',
          deductFromMonth: 4,
          deductFromYear: 2026,
          totalMonths: 2,
        }),
      ).rejects.toThrow(BadRequestException);

      expect(mockPrisma.salaryAdvance.create).not.toHaveBeenCalled();
    });

    it('creates an advance request for active employees', async () => {
      mockPrisma.employee.findFirst.mockResolvedValue({
        id: 'emp-1',
        status: 'ACTIVE',
      });
      mockPrisma.salaryAdvance.create.mockResolvedValue({
        id: 'adv-1',
        employeeId: 'emp-1',
      });

      const result = await service.requestAdvance('user-1', 'org-1', {
        amount: 100000,
        reason: 'Emergency',
        deductFromMonth: 4,
        deductFromYear: 2026,
        totalMonths: 2,
      });

      expect(result).toEqual({
        id: 'adv-1',
        employeeId: 'emp-1',
      });
      expect(mockPrisma.salaryAdvance.create).toHaveBeenCalledWith({
        data: {
          organizationId: 'org-1',
          employeeId: 'emp-1',
          amount: 100000,
          reason: 'Emergency',
          deductFromMonth: 4,
          deductFromYear: 2026,
          totalMonths: 2,
        },
      });
    });
  });
});
