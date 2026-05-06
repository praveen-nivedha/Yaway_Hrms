import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AttendanceMode } from '@prisma/client';

export interface VerificationMeta {
  ip?: string;
  lat?: number;
  lng?: number;
  deviceToken?: string;
}

export interface VerificationResult {
  allowed: boolean;
  reason?: string;
}

@Injectable()
export class AttendanceVerificationService {
  constructor(private prisma: PrismaService) {}

  async verify(
    employeeId: string,
    organizationId: string,
    mode: AttendanceMode,
    meta: VerificationMeta,
  ): Promise<VerificationResult> {
    switch (mode) {
      case AttendanceMode.IP_WHITELIST:
        return this.verifyIp(organizationId, meta.ip);
      case AttendanceMode.GEO_FENCE:
        return this.verifyGeo(organizationId, meta.lat, meta.lng);
      case AttendanceMode.KIOSK:
        return this.verifyKiosk(organizationId, meta.deviceToken);
      default:
        return { allowed: false, reason: 'Unknown attendance mode' };
    }
  }

  private async verifyIp(
    organizationId: string,
    ip?: string,
  ): Promise<VerificationResult> {
    if (!ip)
      return {
        allowed: false,
        reason: 'IP address is required for IP_WHITELIST mode',
      };

    const networks = await this.prisma.officeNetwork.findMany({
      where: { organizationId, isActive: true },
    });
    if (networks.length === 0)
      return {
        allowed: false,
        reason: 'No office networks configured for this organisation',
      };

    const ipNum = this.ipToNumber(ip);
    if (ipNum === null)
      return { allowed: false, reason: 'Invalid IP address format' };

    const inRange = networks.some((network) => {
      const start = this.ipToNumber(network.ipRangeStart);
      const end = this.ipToNumber(network.ipRangeEnd);
      return start !== null && end !== null && ipNum >= start && ipNum <= end;
    });

    if (!inRange)
      return {
        allowed: false,
        reason: `IP address ${ip} is not within any allowed office network range`,
      };
    return { allowed: true };
  }

  private async verifyGeo(
    organizationId: string,
    lat?: number,
    lng?: number,
  ): Promise<VerificationResult> {
    if (lat === undefined || lng === undefined)
      return {
        allowed: false,
        reason: 'Latitude and longitude are required for GEO_FENCE mode',
      };

    const locations = await this.prisma.officeLocation.findMany({
      where: { organizationId, isActive: true },
    });
    if (locations.length === 0)
      return {
        allowed: false,
        reason: 'No office locations configured for this organisation',
      };

    const withinFence = locations.some(
      (loc) =>
        this.haversineDistance(lat, lng, loc.latitude, loc.longitude) <=
        loc.radiusMeters,
    );
    if (!withinFence)
      return {
        allowed: false,
        reason:
          'Current location is outside all permitted office geo-fence zones',
      };
    return { allowed: true };
  }

  private async verifyKiosk(
    organizationId: string,
    deviceToken?: string,
  ): Promise<VerificationResult> {
    if (!deviceToken)
      return {
        allowed: false,
        reason: 'Device token is required for KIOSK mode',
      };

    const device = await this.prisma.kioskDevice.findFirst({
      where: { organizationId, deviceToken },
    });
    if (!device)
      return {
        allowed: false,
        reason: 'Device token not registered in this organisation',
      };
    if (!device.isActive)
      return { allowed: false, reason: 'Kiosk device is disabled' };
    return { allowed: true };
  }

  private normalizeIp(ip: string): string {
    if (ip === '::1') return '127.0.0.1';
    if (ip.startsWith('::ffff:')) return ip.slice(7);
    return ip;
  }

  private ipToNumber(ip: string): number | null {
    const parts = this.normalizeIp(ip).split('.');
    if (parts.length !== 4) return null;
    let num = 0;
    for (const part of parts) {
      const octet = parseInt(part, 10);
      if (isNaN(octet) || octet < 0 || octet > 255) return null;
      num = (num << 8) + octet;
    }
    return num >>> 0;
  }

  private haversineDistance(
    lat1: number,
    lng1: number,
    lat2: number,
    lng2: number,
  ): number {
    const R = 6371000;
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
}
