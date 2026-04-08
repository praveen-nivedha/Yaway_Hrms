import { Test, TestingModule } from '@nestjs/testing';
import { AttendanceVerificationService } from './attendance-verification.service';
import { PrismaService } from '../prisma/prisma.service';
import { AttendanceMode } from '@prisma/client';

const mockPrisma = {
  officeNetwork: {
    findMany: jest.fn(),
  },
  officeLocation: {
    findMany: jest.fn(),
  },
  kioskDevice: {
    findFirst: jest.fn(),
  },
};

describe('AttendanceVerificationService', () => {
  let service: AttendanceVerificationService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AttendanceVerificationService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<AttendanceVerificationService>(
      AttendanceVerificationService,
    );
    jest.clearAllMocks();
  });

  // --- IP_WHITELIST ---

  describe('IP_WHITELIST mode', () => {
    it('should allow when IP is within range', async () => {
      mockPrisma.officeNetwork.findMany.mockResolvedValue([
        {
          ipRangeStart: '192.168.1.1',
          ipRangeEnd: '192.168.1.254',
          isActive: true,
        },
      ]);
      const result = await service.verify(
        'emp1',
        'org1',
        AttendanceMode.IP_WHITELIST,
        { ip: '192.168.1.100' },
      );
      expect(result.allowed).toBe(true);
    });

    it('should deny when IP is outside all ranges', async () => {
      mockPrisma.officeNetwork.findMany.mockResolvedValue([
        {
          ipRangeStart: '192.168.1.1',
          ipRangeEnd: '192.168.1.10',
          isActive: true,
        },
      ]);
      const result = await service.verify(
        'emp1',
        'org1',
        AttendanceMode.IP_WHITELIST,
        { ip: '10.0.0.1' },
      );
      expect(result.allowed).toBe(false);
      expect(result.reason).toContain('10.0.0.1');
    });

    it('should deny when no IP provided', async () => {
      mockPrisma.officeNetwork.findMany.mockResolvedValue([
        {
          ipRangeStart: '192.168.1.1',
          ipRangeEnd: '192.168.1.254',
          isActive: true,
        },
      ]);
      const result = await service.verify(
        'emp1',
        'org1',
        AttendanceMode.IP_WHITELIST,
        {},
      );
      expect(result.allowed).toBe(false);
      expect(result.reason).toContain('IP address is required');
    });

    it('should deny when no networks configured', async () => {
      mockPrisma.officeNetwork.findMany.mockResolvedValue([]);
      const result = await service.verify(
        'emp1',
        'org1',
        AttendanceMode.IP_WHITELIST,
        { ip: '192.168.1.100' },
      );
      expect(result.allowed).toBe(false);
      expect(result.reason).toContain('No office networks configured');
    });
  });

  // --- GEO_FENCE ---

  describe('GEO_FENCE mode', () => {
    it('should allow when coordinates are within fence radius', async () => {
      // Office at lat=12.9716, lng=77.5946, radius=200m
      mockPrisma.officeLocation.findMany.mockResolvedValue([
        {
          latitude: 12.9716,
          longitude: 77.5946,
          radiusMeters: 200,
          isActive: true,
        },
      ]);
      // Same point — distance = 0
      const result = await service.verify(
        'emp1',
        'org1',
        AttendanceMode.GEO_FENCE,
        { lat: 12.9716, lng: 77.5946 },
      );
      expect(result.allowed).toBe(true);
    });

    it('should deny when coordinates are outside fence radius', async () => {
      mockPrisma.officeLocation.findMany.mockResolvedValue([
        {
          latitude: 12.9716,
          longitude: 77.5946,
          radiusMeters: 50,
          isActive: true,
        },
      ]);
      // ~1.5 km away
      const result = await service.verify(
        'emp1',
        'org1',
        AttendanceMode.GEO_FENCE,
        { lat: 12.985, lng: 77.605 },
      );
      expect(result.allowed).toBe(false);
      expect(result.reason).toContain('outside all permitted');
    });

    it('should deny when lat/lng not provided', async () => {
      mockPrisma.officeLocation.findMany.mockResolvedValue([
        {
          latitude: 12.9716,
          longitude: 77.5946,
          radiusMeters: 200,
          isActive: true,
        },
      ]);
      const result = await service.verify(
        'emp1',
        'org1',
        AttendanceMode.GEO_FENCE,
        {},
      );
      expect(result.allowed).toBe(false);
      expect(result.reason).toContain('Latitude and longitude are required');
    });

    it('should deny when no locations configured', async () => {
      mockPrisma.officeLocation.findMany.mockResolvedValue([]);
      const result = await service.verify(
        'emp1',
        'org1',
        AttendanceMode.GEO_FENCE,
        { lat: 12.9716, lng: 77.5946 },
      );
      expect(result.allowed).toBe(false);
      expect(result.reason).toContain('No office locations configured');
    });
  });

  // --- KIOSK ---

  describe('KIOSK mode', () => {
    it('should allow when device token is valid and active', async () => {
      mockPrisma.kioskDevice.findFirst.mockResolvedValue({
        deviceToken: 'tok-abc',
        isActive: true,
      });
      const result = await service.verify(
        'emp1',
        'org1',
        AttendanceMode.KIOSK,
        { deviceToken: 'tok-abc' },
      );
      expect(result.allowed).toBe(true);
    });

    it('should deny when device token not registered', async () => {
      mockPrisma.kioskDevice.findFirst.mockResolvedValue(null);
      const result = await service.verify(
        'emp1',
        'org1',
        AttendanceMode.KIOSK,
        { deviceToken: 'unknown-tok' },
      );
      expect(result.allowed).toBe(false);
      expect(result.reason).toContain('not registered');
    });

    it('should deny when device is inactive', async () => {
      mockPrisma.kioskDevice.findFirst.mockResolvedValue({
        deviceToken: 'tok-abc',
        isActive: false,
      });
      const result = await service.verify(
        'emp1',
        'org1',
        AttendanceMode.KIOSK,
        { deviceToken: 'tok-abc' },
      );
      expect(result.allowed).toBe(false);
      expect(result.reason).toContain('disabled');
    });

    it('should deny when no device token provided', async () => {
      const result = await service.verify(
        'emp1',
        'org1',
        AttendanceMode.KIOSK,
        {},
      );
      expect(result.allowed).toBe(false);
      expect(result.reason).toContain('Device token is required');
    });
  });

  // --- Unknown mode ---

  describe('Unknown mode', () => {
    it('should deny for unknown attendance mode', async () => {
      const result = await service.verify(
        'emp1',
        'org1',
        'UNKNOWN_MODE' as AttendanceMode,
        {},
      );
      expect(result.allowed).toBe(false);
      expect(result.reason).toContain('Unknown attendance mode');
    });
  });
});
