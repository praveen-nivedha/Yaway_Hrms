import { Injectable, NotFoundException, ConflictException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { AttendanceVerificationService } from './attendance-verification.service';
import { CreateOfficeNetworkDto } from './dto/create-office-network.dto';
import { UpdateOfficeNetworkDto } from './dto/update-office-network.dto';
import { CreateOfficeLocationDto } from './dto/create-office-location.dto';
import { UpdateOfficeLocationDto } from './dto/update-office-location.dto';
import { CreateKioskDeviceDto } from './dto/create-kiosk-device.dto';
import { UpdateKioskDeviceDto } from './dto/update-kiosk-device.dto';
import { CheckinDto } from './dto/checkin.dto';
import { AttendanceMode, AttendanceStatus } from '@prisma/client';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class AttendanceService {
  constructor(
    private prisma: PrismaService,
    private httpService: HttpService,
    private config: ConfigService,
    private verificationService: AttendanceVerificationService,
  ) {}

  // --- OfficeNetwork ---

  async findAllNetworks(organizationId: string) {
    return this.prisma.officeNetwork.findMany({ where: { organizationId } });
  }

  async createNetwork(organizationId: string, dto: CreateOfficeNetworkDto) {
    return this.prisma.officeNetwork.create({ data: { ...dto, organizationId } });
  }

  async updateNetwork(id: string, organizationId: string, dto: UpdateOfficeNetworkDto) {
    const existing = await this.prisma.officeNetwork.findFirst({ where: { id, organizationId } });
    if (!existing) throw new NotFoundException('Office network not found');
    return this.prisma.officeNetwork.update({ where: { id }, data: dto });
  }

  async removeNetwork(id: string, organizationId: string) {
    const existing = await this.prisma.officeNetwork.findFirst({ where: { id, organizationId } });
    if (!existing) throw new NotFoundException('Office network not found');
    return this.prisma.officeNetwork.delete({ where: { id } });
  }

  // --- OfficeLocation ---

  async findAllLocations(organizationId: string) {
    return this.prisma.officeLocation.findMany({ where: { organizationId } });
  }

  async createLocation(organizationId: string, dto: CreateOfficeLocationDto) {
    return this.prisma.officeLocation.create({ data: { ...dto, organizationId } });
  }

  async updateLocation(id: string, organizationId: string, dto: UpdateOfficeLocationDto) {
    const existing = await this.prisma.officeLocation.findFirst({ where: { id, organizationId } });
    if (!existing) throw new NotFoundException('Office location not found');
    return this.prisma.officeLocation.update({ where: { id }, data: dto });
  }

  async removeLocation(id: string, organizationId: string) {
    const existing = await this.prisma.officeLocation.findFirst({ where: { id, organizationId } });
    if (!existing) throw new NotFoundException('Office location not found');
    return this.prisma.officeLocation.delete({ where: { id } });
  }

  // --- KioskDevice ---

  async findAllKiosks(organizationId: string) {
    return this.prisma.kioskDevice.findMany({ where: { organizationId } });
  }

  async createKiosk(organizationId: string, dto: CreateKioskDeviceDto) {
    const existing = await this.prisma.kioskDevice.findUnique({ where: { deviceToken: dto.deviceToken } });
    if (existing) throw new ConflictException('Device token already registered');
    return this.prisma.kioskDevice.create({ data: { ...dto, organizationId } });
  }

  async updateKiosk(id: string, organizationId: string, dto: UpdateKioskDeviceDto) {
    const existing = await this.prisma.kioskDevice.findFirst({ where: { id, organizationId } });
    if (!existing) throw new NotFoundException('Kiosk device not found');
    return this.prisma.kioskDevice.update({ where: { id }, data: dto });
  }

  async removeKiosk(id: string, organizationId: string) {
    const existing = await this.prisma.kioskDevice.findFirst({ where: { id, organizationId } });
    if (!existing) throw new NotFoundException('Kiosk device not found');
    return this.prisma.kioskDevice.delete({ where: { id } });
  }

  // --- Check-in / Check-out ---

  async checkIn(userId: string, organizationId: string, dto: CheckinDto, ip: string) {
    const employee = await this.prisma.employee.findFirst({
      where: { organizationId, user: { id: userId } },
      include: { department: true },
    });
    if (!employee) throw new BadRequestException('No employee profile found for this user');

    const mode: AttendanceMode = employee.attendanceMode;

    const verification = await this.verificationService.verify(employee.id, organizationId, mode, {
      ip,
      lat: dto.lat,
      lng: dto.lng,
      deviceToken: dto.deviceToken,
    });

    if (!verification.allowed) {
      throw new ForbiddenException(verification.reason ?? 'Attendance verification failed');
    }

    const faceServiceUrl = this.config.get<string>('FACE_SERVICE_URL', 'http://face-service:8000');
    let faceConfidence = 0;
    try {
      const faceRes = await firstValueFrom(
        this.httpService.post(`${faceServiceUrl}/face/verify`, {
          employeeId: employee.id,
          image: dto.faceImage,
        }),
      );
      faceConfidence = faceRes.data?.confidence ?? 0;
      if (!faceRes.data?.match) throw new ForbiddenException('Face verification failed');
    } catch (err: any) {
      if (err.status === 403) throw err;
      throw new ForbiddenException('Face service unavailable or verification failed');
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

  async checkOut(userId: string, organizationId: string, dto: CheckinDto, ip: string) {
    const employee = await this.prisma.employee.findFirst({
      where: { organizationId, user: { id: userId } },
    });
    if (!employee) throw new BadRequestException('No employee profile found for this user');

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const existing = await this.prisma.attendanceDay.findUnique({
      where: { employeeId_date: { employeeId: employee.id, date: today } },
    });
    if (!existing || !existing.checkIn) throw new BadRequestException('No check-in record found for today');

    const checkOutTime = new Date();
    const workedMinutes = Math.floor((checkOutTime.getTime() - existing.checkIn.getTime()) / 60000);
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

  async getMonthlyRecords(userId: string, organizationId: string, monthStr: string, role: string, targetEmployeeId?: string) {
    const [year, month] = monthStr.split('-').map(Number);
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0);

    const isHr = ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER', 'DEPT_HEAD'].includes(role);

    let employeeId: string | undefined;
    if (isHr && targetEmployeeId) {
      employeeId = targetEmployeeId;
    } else if (!isHr) {
      const emp = await this.prisma.employee.findFirst({ where: { organizationId, user: { id: userId } } });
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
