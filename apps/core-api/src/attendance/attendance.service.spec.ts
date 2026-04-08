import { AttendanceService } from './attendance.service';

const mockPrisma = {
  kioskDevice: { findFirst: jest.fn() },
  employee: { findFirst: jest.fn(), findUnique: jest.fn() },
  officeNetwork: { findMany: jest.fn() },
  officeLocation: { findMany: jest.fn() },
  attendanceDay: {
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    upsert: jest.fn(),
    findUnique: jest.fn(),
  },
};

const mockConfig = { get: jest.fn() };
const mockVerificationService = { verify: jest.fn() };
const mockFaceService = { verify: jest.fn() };

describe('AttendanceService — 3-Mode Verification', () => {
  let service: AttendanceService;

  beforeEach(() => {
    service = new (AttendanceService as any)(
      mockPrisma,
      mockConfig,
      mockVerificationService,
      mockFaceService,
    );
    jest.clearAllMocks();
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
      // Office at 12.9716, 77.5946 radius 200m; employee ~100m north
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
});
