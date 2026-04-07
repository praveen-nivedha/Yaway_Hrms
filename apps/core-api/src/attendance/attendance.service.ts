import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { AttendanceVerificationService } from './attendance-verification.service';
import { FaceService } from '../face/face.service';
import { CreateOfficeNetworkDto } from './dto/create-office-network.dto';
import { UpdateOfficeNetworkDto } from './dto/update-office-network.dto';
import { CreateOfficeLocationDto } from './dto/create-office-location.dto';
import { UpdateOfficeLocationDto } from './dto/update-office-location.dto';
import { CreateKioskDeviceDto } from './dto/create-kiosk-device.dto';
import { UpdateKioskDeviceDto } from './dto/update-kiosk-device.dto';
import { CheckinDto } from './dto/checkin.dto';
import { AttendanceMode, AttendanceStatus, CorrectionStatus, EmployeeStatus } from '@prisma/client';
import { CreateCorrectionDto } from './dto/create-correction.dto';
import { ReviewCorrectionDto } from './dto/review-correction.dto';

@Injectable()
export class AttendanceService {
  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
    private verificationService: AttendanceVerificationService,
    private faceService: FaceService,
  ) {}

  // --- OfficeNetwork ---

  async findAllNetworks(organizationId: string) {
    return this.prisma.officeNetwork.findMany({ where: { organizationId } });
  }

  async createNetwork(organizationId: string, dto: CreateOfficeNetworkDto) {
    return this.prisma.officeNetwork.create({
      data: { ...dto, organizationId },
    });
  }

  async updateNetwork(
    id: string,
    organizationId: string,
    dto: UpdateOfficeNetworkDto,
  ) {
    const existing = await this.prisma.officeNetwork.findFirst({
      where: { id, organizationId },
    });
    if (!existing) throw new NotFoundException('Office network not found');
    return this.prisma.officeNetwork.update({ where: { id }, data: dto });
  }

  async removeNetwork(id: string, organizationId: string) {
    const existing = await this.prisma.officeNetwork.findFirst({
      where: { id, organizationId },
    });
    if (!existing) throw new NotFoundException('Office network not found');
    return this.prisma.officeNetwork.delete({ where: { id } });
  }

  // --- OfficeLocation ---

  async findAllLocations(organizationId: string) {
    return this.prisma.officeLocation.findMany({ where: { organizationId } });
  }

  async createLocation(organizationId: string, dto: CreateOfficeLocationDto) {
    return this.prisma.officeLocation.create({
      data: { ...dto, organizationId },
    });
  }

  async updateLocation(
    id: string,
    organizationId: string,
    dto: UpdateOfficeLocationDto,
  ) {
    const existing = await this.prisma.officeLocation.findFirst({
      where: { id, organizationId },
    });
    if (!existing) throw new NotFoundException('Office location not found');
    return this.prisma.officeLocation.update({ where: { id }, data: dto });
  }

  async removeLocation(id: string, organizationId: string) {
    const existing = await this.prisma.officeLocation.findFirst({
      where: { id, organizationId },
    });
    if (!existing) throw new NotFoundException('Office location not found');
    return this.prisma.officeLocation.delete({ where: { id } });
  }

  // --- KioskDevice ---

  async findAllKiosks(organizationId: string) {
    return this.prisma.kioskDevice.findMany({ where: { organizationId } });
  }

  async createKiosk(organizationId: string, dto: CreateKioskDeviceDto) {
    const existing = await this.prisma.kioskDevice.findUnique({
      where: { deviceToken: dto.deviceToken },
    });
    if (existing)
      throw new ConflictException('Device token already registered');
    return this.prisma.kioskDevice.create({ data: { ...dto, organizationId } });
  }

  async updateKiosk(
    id: string,
    organizationId: string,
    dto: UpdateKioskDeviceDto,
  ) {
    const existing = await this.prisma.kioskDevice.findFirst({
      where: { id, organizationId },
    });
    if (!existing) throw new NotFoundException('Kiosk device not found');
    return this.prisma.kioskDevice.update({ where: { id }, data: dto });
  }

  async removeKiosk(id: string, organizationId: string) {
    const existing = await this.prisma.kioskDevice.findFirst({
      where: { id, organizationId },
    });
    if (!existing) throw new NotFoundException('Kiosk device not found');
    return this.prisma.kioskDevice.delete({ where: { id } });
  }

  // --- Check-in / Check-out ---

  async checkIn(
    userId: string,
    organizationId: string,
    dto: CheckinDto,
    ip: string,
  ) {
    const employee = await this.prisma.employee.findFirst({
      where: { organizationId, user: { id: userId } },
      include: { department: true },
    });
    if (!employee)
      throw new BadRequestException('No employee profile found for this user');

    const mode: AttendanceMode = employee.attendanceMode;

    const verification = await this.verificationService.verify(
      employee.id,
      organizationId,
      mode,
      {
        ip,
        lat: dto.lat,
        lng: dto.lng,
        deviceToken: dto.deviceToken,
      },
    );

    if (!verification.allowed) {
      throw new ForbiddenException(
        verification.reason ?? 'Attendance verification failed',
      );
    }

    let faceConfidence: number | null = null;
    if (dto.faceImage) {
      if (!employee.faceEncoding) {
        throw new BadRequestException(
          'Employee face not registered. Ask HR to register your face first.',
        );
      }
      const { matched, confidence } = await this.faceService.verify(
        dto.faceImage,
        employee.faceEncoding,
      );
      if (!matched) {
        throw new UnauthorizedException(
          `Face verification failed (confidence: ${confidence})`,
        );
      }
      faceConfidence = confidence;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return this.prisma.attendanceDay.upsert({
      where: { employeeId_date: { employeeId: employee.id, date: today } },
      update: {
        checkIn: new Date(),
        status: AttendanceStatus.PRESENT,
        checkInMode: mode,
        checkInIp: dto.lat === undefined ? ip : null,
        checkInLat: dto.lat ?? null,
        checkInLng: dto.lng ?? null,
        checkInDeviceId: dto.deviceToken ?? null,
        faceConfidence,
      },
      create: {
        organizationId,
        employeeId: employee.id,
        date: today,
        checkIn: new Date(),
        status: AttendanceStatus.PRESENT,
        checkInMode: mode,
        checkInIp: dto.lat === undefined ? ip : null,
        checkInLat: dto.lat ?? null,
        checkInLng: dto.lng ?? null,
        checkInDeviceId: dto.deviceToken ?? null,
        faceConfidence,
      },
    });
  }

  async checkOut(userId: string, organizationId: string) {
    const employee = await this.prisma.employee.findFirst({
      where: { organizationId, user: { id: userId } },
    });
    if (!employee)
      throw new BadRequestException('No employee profile found for this user');

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const existing = await this.prisma.attendanceDay.findUnique({
      where: { employeeId_date: { employeeId: employee.id, date: today } },
    });
    if (!existing || !existing.checkIn)
      throw new BadRequestException('No check-in record found for today');

    const checkOutTime = new Date();
    const workedMinutes = Math.floor(
      (checkOutTime.getTime() - existing.checkIn.getTime()) / 60000,
    );
    const overtimeMinutes = Math.max(0, workedMinutes - 540);

    return this.prisma.attendanceDay.update({
      where: { id: existing.id },
      data: { checkOut: checkOutTime, workedMinutes, overtimeMinutes },
    });
  }

  async getTodayRecord(userId: string, organizationId: string) {
    const employee = await this.prisma.employee.findFirst({
      where: { organizationId, user: { id: userId } },
    });
    if (!employee) throw new BadRequestException('No employee profile found');

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return this.prisma.attendanceDay.findUnique({
      where: { employeeId_date: { employeeId: employee.id, date: today } },
    });
  }

  async getTodayStats(organizationId: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const records = await this.prisma.attendanceDay.findMany({
      where: { organizationId, date: today },
      select: { status: true },
    });
    const present = records.filter(
      (r) => r.status === AttendanceStatus.PRESENT,
    ).length;
    const onLeave = records.filter(
      (r) => r.status === AttendanceStatus.ON_LEAVE,
    ).length;
    const absent = records.filter(
      (r) => r.status === AttendanceStatus.ABSENT,
    ).length;
    return { present, absent, onLeave };
  }

  // ─── Phase 6: Verification helpers ──────────────────────

  verifyIpWhitelist(
    clientIp: string,
    networks: { ipRangeStart: string; ipRangeEnd: string }[],
  ): boolean {
    try {
      const ipToNum = (ip: string) =>
        ip
          .split('.')
          .reduce((acc, oct) => (acc << 8) + parseInt(oct, 10), 0) >>> 0;
      const clientNum = ipToNum(clientIp);
      return networks.some((net) => {
        const start = ipToNum(net.ipRangeStart);
        const end = ipToNum(net.ipRangeEnd);
        return clientNum >= start && clientNum <= end;
      });
    } catch {
      return false;
    }
  }

  verifyGeoFence(
    lat: number,
    lng: number,
    locations: { latitude: number; longitude: number; radiusMeters: number }[],
  ): boolean {
    return locations.some((loc) => {
      const dist = this.haversineMeters(lat, lng, loc.latitude, loc.longitude);
      return dist <= loc.radiusMeters;
    });
  }

  private haversineMeters(
    lat1: number,
    lng1: number,
    lat2: number,
    lng2: number,
  ): number {
    const R = 6371000;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLng = ((lng2 - lng1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  async verifyKioskDevice(
    organizationId: string,
    deviceToken: string,
  ): Promise<boolean> {
    const device = await this.prisma.kioskDevice.findFirst({
      where: { organizationId, deviceToken, isActive: true },
    });
    return device !== null;
  }

  async submitCorrection(
    userId: string,
    organizationId: string,
    dto: CreateCorrectionDto,
  ) {
    const employee = await this.prisma.employee.findFirst({
      where: { organizationId, user: { id: userId } },
    });
    if (!employee) throw new BadRequestException('No employee profile found');

    return this.prisma.attendanceCorrection.create({
      data: {
        organizationId,
        employeeId: employee.id,
        date: new Date(dto.date),
        requestedCheckIn: dto.requestedCheckIn ? new Date(dto.requestedCheckIn) : undefined,
        requestedCheckOut: dto.requestedCheckOut ? new Date(dto.requestedCheckOut) : undefined,
        reason: dto.reason,
      },
    });
  }

  async listCorrections(organizationId: string, status?: string) {
    return this.prisma.attendanceCorrection.findMany({
      where: {
        organizationId,
        ...(status ? { status: status as CorrectionStatus } : {}),
      },
      include: {
        employee: { select: { firstName: true, lastName: true, employeeCode: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async reviewCorrection(
    id: string,
    reviewerId: string,
    organizationId: string,
    dto: ReviewCorrectionDto,
  ) {
    const correction = await this.prisma.attendanceCorrection.findFirst({
      where: { id, organizationId },
    });
    if (!correction) throw new NotFoundException('Correction request not found');
    if (correction.status !== CorrectionStatus.PENDING) {
      throw new BadRequestException('Correction has already been reviewed');
    }

    const reviewer = await this.prisma.employee.findFirst({
      where: { organizationId, user: { id: reviewerId } },
    });

    const updated = await this.prisma.attendanceCorrection.update({
      where: { id },
      data: {
        status: dto.status,
        reviewedById: reviewer?.id,
        reviewedAt: new Date(),
        reviewNote: dto.reviewNote,
      },
    });

    if (dto.status === CorrectionStatus.APPROVED) {
      const workedMs =
        correction.requestedCheckIn && correction.requestedCheckOut
          ? new Date(correction.requestedCheckOut).getTime() -
            new Date(correction.requestedCheckIn).getTime()
          : 0;

      await this.prisma.attendanceDay.updateMany({
        where: {
          employeeId: correction.employeeId,
          date: correction.date,
        },
        data: {
          ...(correction.requestedCheckIn ? { checkIn: correction.requestedCheckIn } : {}),
          ...(correction.requestedCheckOut ? { checkOut: correction.requestedCheckOut } : {}),
          ...(workedMs > 0
            ? {
                workedMinutes: Math.floor(workedMs / 60000),
                status: AttendanceStatus.PRESENT,
              }
            : {}),
        },
      });
    }

    return updated;
  }

  async autoMarkAbsent(organizationId: string, dateStr?: string) {
    const date = dateStr ? new Date(dateStr) : new Date();
    date.setHours(0, 0, 0, 0);

    const employees = await this.prisma.employee.findMany({
      where: { organizationId, status: EmployeeStatus.ACTIVE },
      select: { id: true, attendanceMode: true },
    });

    let marked = 0;
    for (const emp of employees) {
      const existing = await this.prisma.attendanceDay.findUnique({
        where: { employeeId_date: { employeeId: emp.id, date } },
      });
      if (!existing) {
        await this.prisma.attendanceDay.create({
          data: {
            organizationId,
            employeeId: emp.id,
            date,
            status: AttendanceStatus.ABSENT,
            checkInMode: emp.attendanceMode,
          },
        });
        marked++;
      }
    }

    return { marked, date: date.toISOString().split('T')[0] };
  }

  async getMonthlyRecords(
    userId: string,
    organizationId: string,
    monthStr: string,
    role: string,
    targetEmployeeId?: string,
  ) {
    const [year, month] = monthStr.split('-').map(Number);
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0);

    const isHr = [
      'SUPER_ADMIN',
      'HR_ADMIN',
      'HR_MANAGER',
      'DEPT_HEAD',
    ].includes(role);

    let employeeId: string | undefined;
    if (isHr && targetEmployeeId) {
      employeeId = targetEmployeeId;
    } else if (!isHr) {
      const emp = await this.prisma.employee.findFirst({
        where: { organizationId, user: { id: userId } },
      });
      if (!emp) throw new BadRequestException('No employee profile found');
      employeeId = emp.id;
    }

    return this.prisma.attendanceDay.findMany({
      where: {
        organizationId,
        ...(employeeId ? { employeeId } : {}),
        date: { gte: startDate, lte: endDate },
      },
      orderBy: [{ employeeId: 'asc' }, { date: 'asc' }],
    });
  }
}
