import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomBytes, timingSafeEqual } from 'crypto';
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
import { KioskAttendanceDto } from './dto/kiosk-attendance.dto';

const KIOSK_SESSION_TTL_DAYS = 30;

type SelfServiceEmployee = {
  id: string;
  attendanceMode: AttendanceMode;
  faceEncoding: string | null;
  department?: unknown;
};

type ActiveKioskRecord = {
  id: string;
  label: string;
  organizationId: string;
  registeredAt: Date;
  boundDeviceId: string | null;
  lastSeenAt: Date | null;
  lastIp: string | null;
  lastUserAgent: string | null;
};

@Injectable()
export class AttendanceService {
  constructor(
    private prisma: PrismaService,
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
    return this.prisma.kioskDevice.findMany({
      where: { organizationId },
      include: {
        sessions: {
          where: { revokedAt: null, expiresAt: { gt: new Date() } },
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { clientLabel: true },
        },
      },
    });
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

  async activateKiosk(
    deviceToken: string,
    clientDeviceId: string,
    clientLabel: string,
    ip?: string,
    userAgent?: string | null,
  ) {
    const kiosk = await this.requireActiveKiosk(deviceToken);
    const activeSession = await this.findActiveKioskSession(kiosk.id);

    if (
      activeSession &&
      activeSession.clientDeviceId !== clientDeviceId
    ) {
      throw new ForbiddenException(
        'This kiosk is already activated on another device. Ask HR to clear or rotate the kiosk before activating a new device.',
      );
    }

    const { sessionId, sessionSecret, expiresAt } =
      await this.issueKioskSession(
        kiosk,
        clientDeviceId,
        clientLabel,
        ip,
        userAgent,
      );

    return {
      id: kiosk.id,
      label: kiosk.label,
      registeredAt: kiosk.registeredAt,
      sessionId,
      sessionSecret,
      clientDeviceId,
      expiresAt,
    };
  }

  async getKioskSessionStatus(
    sessionId: string,
    sessionSecret: string,
    clientDeviceId: string,
    ip?: string,
    userAgent?: string | null,
  ) {
    const { kiosk, session } = await this.requireKioskSession(
      sessionId,
      sessionSecret,
      clientDeviceId,
      ip,
      userAgent,
    );

    return {
      id: kiosk.id,
      label: kiosk.label,
      registeredAt: kiosk.registeredAt,
      sessionId: session.id,
      clientDeviceId: session.clientDeviceId,
      expiresAt: session.expiresAt,
    };
  }

  async deactivateKioskSession(
    sessionId: string,
    sessionSecret: string,
    clientDeviceId: string,
    ip?: string,
    userAgent?: string | null,
  ) {
    const prisma = this.prisma as any;
    const { kiosk, session } = await this.requireKioskSession(
      sessionId,
      sessionSecret,
      clientDeviceId,
      ip,
      userAgent,
    );

    await prisma.$transaction([
      prisma.kioskSession.update({
        where: { id: session.id },
        data: { revokedAt: new Date(), lastSeenAt: new Date(), lastIp: ip ?? null, lastUserAgent: userAgent ?? null },
      }),
      prisma.kioskDevice.update({
        where: { id: kiosk.id },
        data: {
          boundDeviceId: null,
          lastSeenAt: new Date(),
          lastIp: ip ?? null,
          lastUserAgent: userAgent ?? null,
        },
      }),
    ]);

    return { success: true };
  }

  async getKioskEmployee(
    sessionId: string,
    sessionSecret: string,
    clientDeviceId: string,
    employeeCode: string,
    ip?: string,
    userAgent?: string | null,
  ) {
    const { kiosk } = await this.requireKioskSession(
      sessionId,
      sessionSecret,
      clientDeviceId,
      ip,
      userAgent,
    );
    const employee = await this.findEmployeeByCode(
      kiosk.organizationId,
      employeeCode,
    );

    const today = this.getAttendanceDate();
    const todayRecord = await this.prisma.attendanceDay.findUnique({
      where: { employeeId_date: { employeeId: employee.id, date: today } },
      select: { checkIn: true, checkOut: true },
    });

    const checkedIn = !!todayRecord?.checkIn && !todayRecord?.checkOut;
    const checkedOut = !!todayRecord?.checkOut;

    return {
      id: employee.id,
      employeeCode: employee.employeeCode,
      firstName: employee.firstName,
      lastName: employee.lastName,
      departmentName: employee.department?.name ?? null,
      kioskReady: this.isKioskReady(employee),
      guidance: this.getKioskGuidance(employee),
      todayStatus: checkedOut ? 'CHECKED_OUT' : checkedIn ? 'CHECKED_IN' : 'NOT_CHECKED_IN',
    };
  }

  async submitKioskAttendance(
    dto: KioskAttendanceDto,
    ip?: string,
    userAgent?: string | null,
  ) {
    const { kiosk } = await this.requireKioskSession(
      dto.sessionId,
      dto.sessionSecret,
      dto.clientDeviceId,
      ip,
      userAgent,
    );
    const employee = await this.findEmployeeByCode(
      kiosk.organizationId,
      dto.employeeCode,
    );

    this.assertKioskReady(employee);

    const { confidence } = await this.verifyEmployeeFace(
      employee.faceEncoding,
      dto.faceImage,
      true,
    );

    const today = this.getAttendanceDate();
    const currentRecord = await this.prisma.attendanceDay.findUnique({
      where: {
        employeeId_date: {
          employeeId: employee.id,
          date: today,
        },
      },
    });

    const attendance =
      dto.action === 'CHECK_IN'
        ? await this.completeKioskCheckIn(
            employee.id,
            kiosk.organizationId,
            kiosk.id,
            today,
            currentRecord,
            confidence,
            ip,
          )
        : await this.completeKioskCheckOut(employee.id, kiosk.organizationId, today, currentRecord);

    await this.prisma.auditLog
      .create({
        data: {
          organizationId: kiosk.organizationId,
          userId: `kiosk:${kiosk.id}`,
          action: dto.action,
          entity: 'AttendanceDay',
          entityId: attendance.id,
          changes: {
            employeeId: employee.id,
            employeeCode: employee.employeeCode,
            kioskDeviceId: kiosk.id,
            faceConfidence: confidence,
            status: attendance.status,
          },
          ip: ip ?? null,
        },
      })
      .catch(() => {});

    return {
      action: dto.action,
      message:
        dto.action === 'CHECK_IN'
          ? 'Check-in recorded successfully'
          : 'Check-out recorded successfully',
      employee: {
        id: employee.id,
        employeeCode: employee.employeeCode,
        firstName: employee.firstName,
        lastName: employee.lastName,
      },
      attendance,
      kiosk: {
        id: kiosk.id,
        label: kiosk.label,
      },
    };
  }

  // --- Check-in / Check-out ---

  async checkIn(
    userId: string,
    organizationId: string,
    dto: CheckinDto,
    ip: string,
  ) {
    const employee = await this.getSelfServiceEmployee(userId, organizationId, {
      includeDepartment: true,
    });
    const mode: AttendanceMode = employee.attendanceMode;

    this.assertSelfServiceAllowed(mode);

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

    const today = this.getAttendanceDate();

    const existing = await this.prisma.attendanceDay.findUnique({
      where: { employeeId_date: { employeeId: employee.id, date: today } },
    });
    if (existing?.checkIn && !existing?.checkOut) {
      throw new ConflictException('You are already checked in today');
    }
    if (existing?.checkOut) {
      throw new ConflictException('You have already completed attendance for today');
    }

    const faceConfidence = dto.faceImage
      ? (
          await this.verifyEmployeeFace(
            employee.faceEncoding,
            dto.faceImage,
            false,
          )
        ).confidence
      : null;

    const record = await this.prisma.attendanceDay.upsert({
      where: { employeeId_date: { employeeId: employee.id, date: today } },
      update: {
        checkIn: new Date(),
        status: AttendanceStatus.INCOMPLETE,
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
        status: AttendanceStatus.INCOMPLETE,
        checkInMode: mode,
        checkInIp: dto.lat === undefined ? ip : null,
        checkInLat: dto.lat ?? null,
        checkInLng: dto.lng ?? null,
        checkInDeviceId: dto.deviceToken ?? null,
        faceConfidence,
      },
    });

    if (mode === AttendanceMode.GEO_FENCE || mode === AttendanceMode.IP_WHITELIST) {
      this.prisma.auditLog.create({
        data: {
          organizationId,
          userId,
          action: 'CREATE',
          entity: 'Attendance',
          entityId: employee.id,
          changes: {
            event: 'CHECK_IN',
            mode,
            ...(mode === AttendanceMode.IP_WHITELIST ? { ip } : {}),
            ...(mode === AttendanceMode.GEO_FENCE && dto.lat !== undefined ? { lat: dto.lat, lng: dto.lng } : {}),
          },
          ip: ip ?? null,
        },
      }).catch(() => {});
    }

    return record;
  }

  async checkOut(userId: string, organizationId: string) {
    const employee = await this.getSelfServiceEmployee(userId, organizationId);
    this.assertSelfServiceAllowed(employee.attendanceMode);

    const today = this.getAttendanceDate();

    const existing = await this.prisma.attendanceDay.findUnique({
      where: { employeeId_date: { employeeId: employee.id, date: today } },
    });
    if (!existing || !existing.checkIn)
      throw new BadRequestException('No check-in record found for today');
    if (existing.checkOut) {
      throw new ConflictException('Attendance is already checked out for today');
    }

    const checkOutTime = new Date();
    const workedMinutes = this.calculateWorkedMinutes(existing.checkIn, checkOutTime);
    const shiftMinutes = await this.getEmployeeShiftMinutes(employee.id, organizationId, today);
    const overtimeMinutes = this.calculateOvertimeMinutes(workedMinutes, shiftMinutes);
    const status = workedMinutes >= shiftMinutes ? AttendanceStatus.PRESENT : AttendanceStatus.HALF_DAY;

    const record = await this.prisma.attendanceDay.update({
      where: { id: existing.id },
      data: { checkOut: checkOutTime, workedMinutes, overtimeMinutes, status },
    });

    const mode = employee.attendanceMode;
    if (mode === AttendanceMode.GEO_FENCE || mode === AttendanceMode.IP_WHITELIST) {
      this.prisma.auditLog.create({
        data: {
          organizationId,
          userId,
          action: 'UPDATE',
          entity: 'Attendance',
          entityId: employee.id,
          changes: {
            event: 'CHECK_OUT',
            mode,
            workedMinutes,
            status,
          },
          ip: null,
        },
      }).catch(() => {});
    }

    return record;
  }

  async getTodayRecord(userId: string, organizationId: string) {
    const employee = await this.prisma.employee.findFirst({
      where: { organizationId, user: { id: userId } },
    });
    if (!employee) throw new BadRequestException('No employee profile found');

    const today = new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) + 'T00:00:00.000Z');

    return this.prisma.attendanceDay.findUnique({
      where: { employeeId_date: { employeeId: employee.id, date: today } },
    });
  }

  async getTodayStats(organizationId: string) {
    const today = new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) + 'T00:00:00.000Z');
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

  private async findActiveKioskSession(kioskDeviceId: string) {
    const prisma = this.prisma as any;
    return prisma.kioskSession.findFirst({
      where: {
        kioskDeviceId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  private async issueKioskSession(
    kiosk: ActiveKioskRecord,
    clientDeviceId: string,
    clientLabel: string,
    ip?: string,
    userAgent?: string | null,
  ) {
    const prisma = this.prisma as any;
    const sessionSecret = randomBytes(32).toString('hex');
    const sessionSecretHash = this.hashKioskSecret(sessionSecret);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + KIOSK_SESSION_TTL_DAYS);

    const session = await prisma.$transaction(async (tx: any) => {
      await tx.kioskSession.updateMany({
        where: {
          kioskDeviceId: kiosk.id,
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      });

      const createdSession = await tx.kioskSession.create({
        data: {
          organizationId: kiosk.organizationId,
          kioskDeviceId: kiosk.id,
          clientDeviceId,
          clientLabel,
          sessionSecretHash,
          expiresAt,
          lastSeenAt: new Date(),
          lastIp: ip ?? null,
          lastUserAgent: userAgent ?? null,
        },
      });

      await tx.kioskDevice.update({
        where: { id: kiosk.id },
        data: {
          boundDeviceId: clientDeviceId,
          lastSeenAt: new Date(),
          lastIp: ip ?? null,
          lastUserAgent: userAgent ?? null,
        },
      });

      return createdSession;
    });

    return {
      sessionId: session.id,
      sessionSecret,
      expiresAt,
    };
  }

  private async requireKioskSession(
    sessionId: string,
    sessionSecret: string,
    clientDeviceId: string,
    ip?: string,
    userAgent?: string | null,
  ) {
    const prisma = this.prisma as any;
    const session = await prisma.kioskSession.findUnique({
      where: { id: sessionId },
      include: {
        kioskDevice: {
          select: {
            id: true,
            label: true,
            organizationId: true,
            registeredAt: true,
            isActive: true,
          },
        },
      },
    });

    if (!session || session.revokedAt || session.expiresAt <= new Date()) {
      throw new ForbiddenException(
        'This kiosk session has expired or has been revoked. Reactivate the kiosk device.',
      );
    }

    if (session.clientDeviceId !== clientDeviceId) {
      throw new ForbiddenException(
        'This kiosk session is bound to a different device. Reactivate the kiosk on this Android device.',
      );
    }

    if (!session.kioskDevice.isActive) {
      throw new ForbiddenException(
        'This kiosk device is not registered or has been disabled. Contact HR.',
      );
    }

    if (!this.kioskSecretsMatch(session.sessionSecretHash, sessionSecret)) {
      throw new ForbiddenException(
        'This kiosk session is invalid. Reactivate the kiosk device.',
      );
    }

    await prisma.$transaction([
      prisma.kioskSession.update({
        where: { id: session.id },
        data: {
          lastSeenAt: new Date(),
          lastIp: ip ?? null,
          lastUserAgent: userAgent ?? null,
        },
      }),
      prisma.kioskDevice.update({
        where: { id: session.kioskDevice.id },
        data: {
          boundDeviceId: clientDeviceId,
          lastSeenAt: new Date(),
          lastIp: ip ?? null,
          lastUserAgent: userAgent ?? null,
        },
      }),
    ]);

    return {
      session,
      kiosk: {
        id: session.kioskDevice.id,
        label: session.kioskDevice.label,
        organizationId: session.kioskDevice.organizationId,
        registeredAt: session.kioskDevice.registeredAt,
      },
    };
  }

  private async getSelfServiceEmployee(
    userId: string,
    organizationId: string,
    options?: { includeDepartment?: boolean },
  ): Promise<SelfServiceEmployee> {
    const employee = await this.prisma.employee.findFirst({
      where: { organizationId, user: { id: userId } },
      include: options?.includeDepartment ? { department: true } : undefined,
    });
    if (!employee) {
      throw new BadRequestException('No employee profile found for this user');
    }
    return employee;
  }

  private assertSelfServiceAllowed(mode: AttendanceMode) {
    if (mode === AttendanceMode.KIOSK) {
      throw new ForbiddenException(
        'Kiosk attendance must be completed from an approved kiosk device with face verification. Contact HR if you need help.',
      );
    }
  }

  private async requireActiveKiosk(deviceToken: string): Promise<ActiveKioskRecord> {
    const prisma = this.prisma as any;
    const kiosk = await prisma.kioskDevice.findFirst({
      where: { deviceToken, isActive: true },
      select: {
        id: true,
        label: true,
        organizationId: true,
        registeredAt: true,
        boundDeviceId: true,
        lastSeenAt: true,
        lastIp: true,
        lastUserAgent: true,
      },
    });
    if (!kiosk) {
      throw new ForbiddenException(
        'This kiosk device is not registered or has been disabled. Contact HR.',
      );
    }
    return kiosk;
  }

  private hashKioskSecret(secret: string) {
    return createHash('sha256').update(secret).digest('hex');
  }

  private kioskSecretsMatch(expectedHash: string, providedSecret: string) {
    const providedHash = this.hashKioskSecret(providedSecret);
    return timingSafeEqual(
      Buffer.from(expectedHash, 'utf8'),
      Buffer.from(providedHash, 'utf8'),
    );
  }

  private async findEmployeeByCode(organizationId: string, employeeCode: string) {
    const employee = await this.prisma.employee.findFirst({
      where: { organizationId, employeeCode },
      include: {
        department: { select: { name: true } },
        user: { select: { isActive: true } },
      },
    });
    if (!employee) {
      throw new NotFoundException('Employee code not found');
    }
    return employee;
  }

  private isKioskReady(employee: {
    status: EmployeeStatus;
    attendanceMode: AttendanceMode;
    faceEncoding: string | null;
    user: { isActive: boolean } | null;
  }) {
    return (
      employee.status === EmployeeStatus.ACTIVE &&
      employee.attendanceMode === AttendanceMode.KIOSK &&
      !!employee.faceEncoding &&
      employee.user?.isActive === true
    );
  }

  private getKioskGuidance(employee: {
    status: EmployeeStatus;
    attendanceMode: AttendanceMode;
    faceEncoding: string | null;
    user: { isActive: boolean } | null;
  }) {
    if (employee.status !== EmployeeStatus.ACTIVE) {
      return 'Employee is not active. Contact HR.';
    }
    if (employee.attendanceMode !== AttendanceMode.KIOSK) {
      return 'Employee is not assigned to kiosk attendance. Contact HR.';
    }
    if (employee.user?.isActive !== true) {
      return 'Employee login is inactive. Contact HR.';
    }
    if (!employee.faceEncoding) {
      return 'Face registration is required for kiosk attendance. Contact HR.';
    }
    return 'Ready for kiosk attendance.';
  }

  private assertKioskReady(employee: {
    status: EmployeeStatus;
    attendanceMode: AttendanceMode;
    faceEncoding: string | null;
    user: { isActive: boolean } | null;
  }) {
    if (employee.status !== EmployeeStatus.ACTIVE) {
      throw new ForbiddenException('Employee is not active. Contact HR.');
    }
    if (employee.attendanceMode !== AttendanceMode.KIOSK) {
      throw new ForbiddenException(
        'Employee is not assigned to kiosk attendance. Contact HR.',
      );
    }
    if (employee.user?.isActive !== true) {
      throw new ForbiddenException('Employee login is inactive. Contact HR.');
    }
    if (!employee.faceEncoding) {
      throw new ForbiddenException(
        'Face registration is required for kiosk attendance. Contact HR.',
      );
    }
  }

  private async verifyEmployeeFace(
    faceEncoding: string | null,
    faceImage: string | undefined,
    contactHrOnFailure: boolean,
  ) {
    if (!faceImage) {
      throw new BadRequestException(
        contactHrOnFailure
          ? 'Face scan is required for kiosk attendance. Contact HR if the kiosk camera is unavailable.'
          : 'Face image is required for verification.',
      );
    }

    if (!faceEncoding) {
      throw new BadRequestException(
        'Face registration is required for attendance verification. Contact HR.',
      );
    }

    const { matched, confidence } = await this.faceService.verify(
      faceImage,
      faceEncoding,
    );
    if (!matched) {
      throw new UnauthorizedException(
        contactHrOnFailure
          ? 'Face verification failed. Contact HR for assistance.'
          : `Face verification failed (confidence: ${confidence})`,
      );
    }

    return { confidence };
  }

  private async completeKioskCheckIn(
    employeeId: string,
    organizationId: string,
    kioskId: string,
    date: Date,
    currentRecord: {
      id: string;
      checkIn: Date | null;
      checkOut: Date | null;
      status: AttendanceStatus;
    } | null,
    faceConfidence: number,
    ip?: string,
  ) {
    if (currentRecord?.checkIn && !currentRecord.checkOut) {
      throw new ConflictException('Employee is already checked in today.');
    }
    if (currentRecord?.checkOut) {
      throw new ConflictException(
        'Attendance for today is already completed. Contact HR for corrections.',
      );
    }

    const checkInTime = new Date();
    return this.prisma.attendanceDay.upsert({
      where: { employeeId_date: { employeeId, date } },
      update: {
        checkIn: checkInTime,
        checkOut: null,
        workedMinutes: 0,
        overtimeMinutes: 0,
        status: AttendanceStatus.INCOMPLETE,
        checkInMode: AttendanceMode.KIOSK,
        checkInIp: ip ?? null,
        checkInLat: null,
        checkInLng: null,
        checkInDeviceId: kioskId,
        faceConfidence,
      },
      create: {
        organizationId,
        employeeId,
        date,
        checkIn: checkInTime,
        status: AttendanceStatus.INCOMPLETE,
        checkInMode: AttendanceMode.KIOSK,
        checkInIp: ip ?? null,
        checkInLat: null,
        checkInLng: null,
        checkInDeviceId: kioskId,
        faceConfidence,
      },
    });
  }

  private async completeKioskCheckOut(
    employeeId: string,
    organizationId: string,
    date: Date,
    currentRecord: {
      id: string;
      checkIn: Date | null;
      checkOut: Date | null;
    } | null,
  ) {
    if (!currentRecord?.checkIn) {
      throw new BadRequestException(
        'No kiosk check-in record found for today. Contact HR if this is incorrect.',
      );
    }
    if (currentRecord.checkOut) {
      throw new ConflictException('Employee is already checked out today.');
    }

    const checkOutTime = new Date();
    const workedMinutes = this.calculateWorkedMinutes(currentRecord.checkIn, checkOutTime);
    const shiftMinutes = await this.getEmployeeShiftMinutes(employeeId, organizationId, date);
    const overtimeMinutes = this.calculateOvertimeMinutes(workedMinutes, shiftMinutes);
    const status = workedMinutes >= shiftMinutes ? AttendanceStatus.PRESENT : AttendanceStatus.HALF_DAY;

    return this.prisma.attendanceDay.update({
      where: { id: currentRecord.id },
      data: { checkOut: checkOutTime, workedMinutes, overtimeMinutes, status },
    });
  }

  private getAttendanceDate() {
    // Get IST date as YYYY-MM-DD, then return midnight UTC of that date.
    // Prisma serialises @db.Date using UTC, so we must anchor to UTC midnight
    // of the correct IST calendar day — not setHours() which gives 18:30 UTC prev-day.
    const istDateStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    return new Date(istDateStr + 'T00:00:00.000Z');
  }

  private calculateWorkedMinutes(checkIn: Date, checkOut: Date) {
    return Math.max(0, Math.floor((checkOut.getTime() - checkIn.getTime()) / 60000));
  }

  private calculateOvertimeMinutes(workedMinutes: number, shiftMinutes: number) {
    return Math.max(0, workedMinutes - shiftMinutes);
  }

  private async getEmployeeShiftMinutes(
    employeeId: string,
    organizationId: string,
    date: Date,
  ): Promise<number> {
    const DEFAULT_SHIFT_MINUTES = 480; // 8 hours

    // Fetch employee's departmentId for department-level fallback
    const employee = await this.prisma.employee.findFirst({
      where: { id: employeeId, organizationId },
      select: { departmentId: true },
    });

    // Try employee-level assignment first, then department-level
    const assignment = await (this.prisma as any).shiftAssignment.findFirst({
      where: {
        organizationId,
        AND: [
          { effectiveFrom: { lte: date } },
          { OR: [{ effectiveTo: null }, { effectiveTo: { gte: date } }] },
          {
            OR: [
              { employeeId },
              ...(employee?.departmentId
                ? [{ departmentId: employee.departmentId, employeeId: null }]
                : []),
            ],
          },
        ],
      },
      include: { shiftType: { select: { totalHours: true } } },
      orderBy: [
        { employeeId: { sort: 'desc', nulls: 'last' } }, // employee-specific before department-level (nulls last)
        { effectiveFrom: 'desc' },
      ],
    });

    if (assignment?.shiftType?.totalHours) {
      return Math.round(assignment.shiftType.totalHours * 60);
    }

    return DEFAULT_SHIFT_MINUTES;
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
        requestedCheckIn: dto.requestedCheckIn
          ? new Date(`${dto.date}T${dto.requestedCheckIn}:00+05:30`)
          : undefined,
        requestedCheckOut: dto.requestedCheckOut
          ? new Date(`${dto.date}T${dto.requestedCheckOut}:00+05:30`)
          : undefined,
        reason: dto.reason,
      },
    });
  }

  async listMyCorrections(userId: string, organizationId: string) {
    const employee = await this.prisma.employee.findFirst({
      where: { organizationId, user: { id: userId } },
    });
    if (!employee) return [];
    return this.prisma.attendanceCorrection.findMany({
      where: { employeeId: employee.id, organizationId },
      orderBy: { createdAt: 'desc' },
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
      // Fetch existing record so we can use the stored time when only one side is corrected
      const existing = await this.prisma.attendanceDay.findUnique({
        where: { employeeId_date: { employeeId: correction.employeeId, date: correction.date } },
      });

      const effectiveCheckIn = correction.requestedCheckIn ?? existing?.checkIn ?? null;
      // Don't use an auto-closed checkout (INCOMPLETE record) to compute PRESENT status —
      // only carry forward the existing checkout if it was from a proper checkout.
      const effectiveCheckOut =
        correction.requestedCheckOut ??
        (existing?.status !== AttendanceStatus.INCOMPLETE ? existing?.checkOut : null) ??
        null;

      const workedMs =
        effectiveCheckIn && effectiveCheckOut
          ? new Date(effectiveCheckOut).getTime() - new Date(effectiveCheckIn).getTime()
          : 0;

      const shiftMinutes = await this.getEmployeeShiftMinutes(
        correction.employeeId,
        organizationId,
        correction.date,
      );

      const workedMinutes = workedMs > 0 ? Math.floor(workedMs / 60000) : 0;
      const overtimeMinutes = workedMs > 0 ? this.calculateOvertimeMinutes(workedMinutes, shiftMinutes) : 0;
      const status = workedMs > 0
        ? (workedMinutes >= shiftMinutes ? AttendanceStatus.PRESENT : AttendanceStatus.HALF_DAY)
        : AttendanceStatus.INCOMPLETE;

      await this.prisma.attendanceDay.upsert({
        where: { employeeId_date: { employeeId: correction.employeeId, date: correction.date } },
        create: {
          organizationId,
          employeeId: correction.employeeId,
          date: correction.date,
          checkIn: effectiveCheckIn ?? undefined,
          checkOut: effectiveCheckOut ?? undefined,
          workedMinutes,
          overtimeMinutes,
          status,
          checkInMode: AttendanceMode.KIOSK,
        },
        update: {
          ...(correction.requestedCheckIn ? { checkIn: correction.requestedCheckIn } : {}),
          ...(correction.requestedCheckOut ? { checkOut: correction.requestedCheckOut } : {}),
          workedMinutes,
          overtimeMinutes,
          status,
        },
      });
    }

    return updated;
  }

  async autoMarkAbsent(organizationId: string, dateStr?: string) {
    const resolvedDateStr = dateStr ?? new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const date = new Date(resolvedDateStr + 'T00:00:00.000Z');

    const holiday = await this.prisma.holiday.findFirst({
      where: { organizationId, date },
    });

    // Mandatory holiday — skip entirely, everyone is paid
    if (holiday && !holiday.isOptional) {
      return { marked: 0, date: date.toISOString().split('T')[0], skipped: 'holiday' };
    }

    const [employees, existing] = await Promise.all([
      this.prisma.employee.findMany({
        where: { organizationId, status: EmployeeStatus.ACTIVE },
        select: { id: true, attendanceMode: true },
      }),
      this.prisma.attendanceDay.findMany({
        where: { organizationId, date },
        select: { employeeId: true },
      }),
    ]);

    const existingSet = new Set(existing.map((r) => r.employeeId));
    const toProcess = employees.filter((emp) => !existingSet.has(emp.id));

    if (toProcess.length === 0) {
      return { marked: 0, date: date.toISOString().split('T')[0] };
    }

    // Optional holiday — try to consume leave balance per employee
    if (holiday?.isOptional) {
      const year = date.getFullYear();
      const LEAVE_PRIORITY = ['CL', 'EL', 'PL', 'SL'];
      let onLeave = 0;
      let absent = 0;

      for (const emp of toProcess) {
        const balances = await this.prisma.leaveBalance.findMany({
          where: { employeeId: emp.id, organizationId, year, remaining: { gt: 0 } },
          include: { leaveType: { select: { code: true } } },
        });

        balances.sort((a, b) => {
          const ai = LEAVE_PRIORITY.indexOf(a.leaveType.code);
          const bi = LEAVE_PRIORITY.indexOf(b.leaveType.code);
          return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
        });

        if (balances.length > 0) {
          const best = balances[0];
          await this.prisma.leaveBalance.update({
            where: { id: best.id },
            data: { used: { increment: 1 }, remaining: { decrement: 1 } },
          });
          await this.prisma.attendanceDay.create({
            data: { organizationId, employeeId: emp.id, date, status: AttendanceStatus.ON_LEAVE, checkInMode: emp.attendanceMode },
          });
          onLeave++;
        } else {
          // No leave balance — mark absent (LOP)
          await this.prisma.attendanceDay.create({
            data: { organizationId, employeeId: emp.id, date, status: AttendanceStatus.ABSENT, checkInMode: emp.attendanceMode },
          });
          absent++;
        }
      }

      return { marked: absent, onLeave, date: date.toISOString().split('T')[0], note: 'optional-holiday' };
    }

    // Regular working day — mark all as absent
    await this.prisma.attendanceDay.createMany({
      data: toProcess.map((emp) => ({
        organizationId,
        employeeId: emp.id,
        date,
        status: AttendanceStatus.ABSENT,
        checkInMode: emp.attendanceMode,
      })),
      skipDuplicates: true,
    });

    return { marked: toProcess.length, date: date.toISOString().split('T')[0] };
  }

  async getMonthlyRecords(
    userId: string,
    organizationId: string,
    monthStr: string,
    role: string,
    targetEmployeeId?: string,
  ) {
    if (!monthStr || !/^\d{4}-\d{2}$/.test(monthStr)) {
      throw new BadRequestException('month query param is required (format: YYYY-MM)');
    }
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
      include: {
        employee: { select: { firstName: true, lastName: true } },
      },
      orderBy: [{ employeeId: 'asc' }, { date: 'asc' }],
    });
  }

  async autoCheckout(organizationId: string) {
    const istDateStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const today = new Date(istDateStr + 'T00:00:00.000Z');
    const cutoff = new Date(istDateStr + 'T18:29:59.000Z'); // 23:59:59 IST = 18:29:59 UTC

    const openRecords = await this.prisma.attendanceDay.findMany({
      where: {
        organizationId,
        date: today,
        checkIn: { not: null },
        checkOut: null,
      },
      include: {
        employee: {
          select: { id: true, firstName: true, lastName: true, employeeCode: true },
          include: { user: { select: { id: true } } } as any,
        },
      },
    });

    if (openRecords.length === 0) return { updated: 0 };

    for (const record of openRecords) {
      const checkIn = record.checkIn!;
      const workedMinutes = Math.floor((cutoff.getTime() - checkIn.getTime()) / 60000);

      await this.prisma.attendanceDay.update({
        where: { id: record.id },
        data: {
          checkOut: cutoff,
          workedMinutes,
          status: AttendanceStatus.INCOMPLETE,
        },
      });
    }

    return { updated: openRecords.length, date: today.toISOString().split('T')[0] };
  }
}
