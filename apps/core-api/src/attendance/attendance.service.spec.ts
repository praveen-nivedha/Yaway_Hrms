import { createHash } from 'crypto';
import { AttendanceService } from './attendance.service';
import { AttendanceMode, AttendanceStatus, EmployeeStatus } from '@prisma/client';

const mockPrisma = {
  kioskDevice: { findFirst: jest.fn(), update: jest.fn() },
  kioskSession: {
    findFirst: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
    create: jest.fn(),
  },
  employee: { findFirst: jest.fn(), findUnique: jest.fn() },
  shiftAssignment: { findFirst: jest.fn() },
  officeNetwork: { findMany: jest.fn() },
  officeLocation: { findMany: jest.fn() },
  auditLog: { create: jest.fn() },
  attendanceDay: {
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    upsert: jest.fn(),
    findUnique: jest.fn(),
  },
  $transaction: jest.fn(),
};

const mockVerificationService = { verify: jest.fn() };
const mockFaceService = { verify: jest.fn() };

function kioskSecretHash(secret: string) {
  return createHash('sha256').update(secret).digest('hex');
}

describe('AttendanceService', () => {
  let service: AttendanceService;

  beforeEach(() => {
    service = new (AttendanceService as any)(
      mockPrisma,
      mockVerificationService,
      mockFaceService,
    );
    jest.clearAllMocks();
    mockPrisma.$transaction.mockImplementation(async (input: any) => {
      if (typeof input === 'function') {
        return input(mockPrisma);
      }
      return Promise.all(input);
    });
  });

  describe('verifyIpWhitelist', () => {
    it('returns true when IP is within range', () => {
      const networks = [
        { ipRangeStart: '192.168.1.1', ipRangeEnd: '192.168.1.255' },
      ];
      expect(service.verifyIpWhitelist('192.168.1.45', networks)).toBe(true);
    });

    it('returns false when IP is outside all ranges', () => {
      const networks = [
        { ipRangeStart: '192.168.1.1', ipRangeEnd: '192.168.1.255' },
      ];
      expect(service.verifyIpWhitelist('10.0.0.1', networks)).toBe(false);
    });
  });

  describe('verifyGeoFence', () => {
    it('returns true when GPS is within radius', () => {
      const locs = [
        { latitude: 12.9716, longitude: 77.5946, radiusMeters: 200 },
      ];
      expect(service.verifyGeoFence(12.9725, 77.5946, locs)).toBe(true);
    });

    it('returns false when GPS is outside radius', () => {
      const locs = [
        { latitude: 12.9716, longitude: 77.5946, radiusMeters: 200 },
      ];
      expect(service.verifyGeoFence(12.99, 77.5946, locs)).toBe(false);
    });
  });

  describe('verifyKioskDevice', () => {
    it('returns true for valid active kiosk', async () => {
      mockPrisma.kioskDevice.findFirst.mockResolvedValue({
        id: 'k1',
        isActive: true,
      });
      expect(await service.verifyKioskDevice('org-1', 'valid-token')).toBe(
        true,
      );
    });

    it('returns false when kiosk not found', async () => {
      mockPrisma.kioskDevice.findFirst.mockResolvedValue(null);
      expect(await service.verifyKioskDevice('org-1', 'bad-token')).toBe(false);
    });
  });

  describe('shared kiosk rules', () => {
    it('blocks self-service check-in for kiosk-mode employees', async () => {
      mockPrisma.employee.findFirst.mockResolvedValue({
        id: 'emp-1',
        attendanceMode: AttendanceMode.KIOSK,
        faceEncoding: 'enc-1',
      });

      await expect(
        service.checkIn('user-1', 'org-1', {}, '10.0.0.1'),
      ).rejects.toThrow(/approved kiosk device/i);
    });

    it('returns kiosk readiness guidance for employees without face registration', async () => {
      mockPrisma.kioskSession.findUnique.mockResolvedValue({
        id: 'session-1',
        clientDeviceId: 'android-kiosk-1',
        sessionSecretHash: kioskSecretHash('session-secret'),
        revokedAt: null,
        expiresAt: new Date('2099-01-01T00:00:00.000Z'),
        kioskDevice: {
          id: 'k-1',
          label: 'Front Desk',
          organizationId: 'org-1',
          registeredAt: new Date(),
          isActive: true,
        },
      });
      mockPrisma.employee.findFirst.mockResolvedValue({
        id: 'emp-1',
        employeeCode: 'EMP001',
        firstName: 'Test',
        lastName: 'Employee',
        department: { name: 'Operations' },
        status: EmployeeStatus.ACTIVE,
        attendanceMode: AttendanceMode.KIOSK,
        faceEncoding: null,
        user: { isActive: true },
      });

      await expect(
        service.getKioskEmployee(
          'session-1',
          'session-secret',
          'android-kiosk-1',
          'EMP001',
        ),
      ).resolves.toMatchObject({
        kioskReady: false,
        guidance: expect.stringMatching(/face registration/i),
      });
    });

    it('records kiosk checkout after a successful face match', async () => {
      mockPrisma.kioskSession.findUnique.mockResolvedValue({
        id: 'session-1',
        clientDeviceId: 'android-kiosk-1',
        sessionSecretHash: kioskSecretHash('session-secret'),
        revokedAt: null,
        expiresAt: new Date('2099-01-01T00:00:00.000Z'),
        kioskDevice: {
          id: 'k-1',
          label: 'Front Desk',
          organizationId: 'org-1',
          registeredAt: new Date(),
          isActive: true,
        },
      });
      mockPrisma.employee.findFirst.mockResolvedValue({
        id: 'emp-1',
        employeeCode: 'EMP001',
        firstName: 'Test',
        lastName: 'Employee',
        status: EmployeeStatus.ACTIVE,
        attendanceMode: AttendanceMode.KIOSK,
        faceEncoding: 'enc-1',
        user: { isActive: true },
        department: { name: 'Operations' },
      });
      mockFaceService.verify.mockResolvedValue({
        matched: true,
        confidence: 0.98,
      });
      mockPrisma.attendanceDay.findUnique.mockResolvedValue({
        id: 'att-1',
        checkIn: new Date('2026-04-08T09:00:00.000Z'),
        checkOut: null,
      });
      mockPrisma.attendanceDay.update.mockResolvedValue({
        id: 'att-1',
        status: AttendanceStatus.PRESENT,
        workedMinutes: 120,
        checkIn: new Date('2026-04-08T09:00:00.000Z'),
        checkOut: new Date('2026-04-08T11:00:00.000Z'),
      });
      mockPrisma.shiftAssignment.findFirst.mockResolvedValue(null);
      mockPrisma.auditLog.create.mockResolvedValue({});

      await expect(
        service.submitKioskAttendance(
          {
            sessionId: 'session-1',
            sessionSecret: 'session-secret',
            clientDeviceId: 'android-kiosk-1',
            employeeCode: 'EMP001',
            faceImage: 'data:image/jpeg;base64,abc1234567890',
            action: 'CHECK_OUT',
          },
          '10.0.0.2',
          'android-webview',
        ),
      ).resolves.toMatchObject({
        action: 'CHECK_OUT',
        employee: { employeeCode: 'EMP001' },
      });
      expect(mockFaceService.verify).toHaveBeenCalled();
      expect(mockPrisma.attendanceDay.update).toHaveBeenCalled();
    });
  });
});
