import { BadRequestException } from '@nestjs/common';
import { LeaveService } from './leave.service';

const mockPrisma = {
  leaveBalance: {
    findFirst: jest.fn(),
    update: jest.fn(),
    findUnique: jest.fn(),
    upsert: jest.fn(),
  },
  leaveType: {
    findFirst: jest.fn(),
    findMany: jest.fn(),
    findUnique: jest.fn(),
  },
  leaveRequest: {
    create: jest.fn(),
    findFirst: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
    findMany: jest.fn(),
  },
  holiday: { findMany: jest.fn() },
  employee: { findFirst: jest.fn(), findUnique: jest.fn() },
  workweekPolicy: { findMany: jest.fn() },
  attendanceDay: { upsert: jest.fn() },
  $transaction: jest.fn(),
};

const mockNotifications = { publish: jest.fn() };

describe('LeaveService — Balance Logic', () => {
  let service: LeaveService;

  beforeEach(() => {
    service = new (LeaveService as any)(mockPrisma, mockNotifications);
    jest.clearAllMocks();
  });

  describe('countBusinessDays', () => {
    it('counts Mon–Fri correctly', () => {
      // Mon Apr 6 to Fri Apr 10, 2026 = 5 days
      expect(
        service.countBusinessDays(
          new Date('2026-04-06'),
          new Date('2026-04-10'),
          [],
        ),
      ).toBe(5);
    });

    it('excludes holidays', () => {
      expect(
        service.countBusinessDays(
          new Date('2026-04-06'),
          new Date('2026-04-10'),
          [new Date('2026-04-08')],
        ),
      ).toBe(4);
    });

    it('returns 0 for Sat–Sun', () => {
      expect(
        service.countBusinessDays(
          new Date('2026-04-04'),
          new Date('2026-04-05'),
          [],
        ),
      ).toBe(0);
    });
  });

  describe('deductLeaveBalance', () => {
    it('deducts days and updates used/remaining', async () => {
      mockPrisma.leaveBalance.findFirst.mockResolvedValue({
        id: 'lb-1',
        remaining: 12,
        used: 3,
      });
      mockPrisma.leaveBalance.update.mockResolvedValue({});
      await service.deductLeaveBalance('emp-1', 'lt-1', 2026, 3);
      expect(mockPrisma.leaveBalance.update).toHaveBeenCalledWith({
        where: { id: 'lb-1' },
        data: { used: 6, remaining: 9 },
      });
    });

    it('throws BadRequestException when insufficient balance', async () => {
      mockPrisma.leaveBalance.findFirst.mockResolvedValue({
        id: 'lb-1',
        remaining: 2,
        used: 10,
      });
      await expect(
        service.deductLeaveBalance('emp-1', 'lt-1', 2026, 5),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
