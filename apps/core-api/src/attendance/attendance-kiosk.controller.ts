import { Body, Controller, Post, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AttendanceService } from './attendance.service';
import { ActivateKioskDto } from './dto/activate-kiosk.dto';
import { KioskAttendanceDto } from './dto/kiosk-attendance.dto';
import { KioskEmployeeDto } from './dto/kiosk-employee.dto';
import { KioskSessionDto } from './dto/kiosk-session.dto';

@ApiTags('Attendance - Kiosk')
@Controller('attendance/kiosk')
export class AttendanceKioskController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Post('activate')
  activate(@Body() dto: ActivateKioskDto, @Req() req: Request) {
    const ip: string =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ??
      req.ip;
    const userAgentHeader = req.headers['user-agent'];
    const userAgent = Array.isArray(userAgentHeader)
      ? userAgentHeader[0]
      : userAgentHeader ?? null;
    return this.attendanceService.activateKiosk(
      dto.deviceToken,
      dto.clientDeviceId,
      dto.clientLabel,
      ip,
      userAgent,
    );
  }

  @Post('status')
  status(@Body() dto: KioskSessionDto, @Req() req: Request) {
    const ip: string =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ??
      req.ip;
    const userAgentHeader = req.headers['user-agent'];
    const userAgent = Array.isArray(userAgentHeader)
      ? userAgentHeader[0]
      : userAgentHeader ?? null;
    return this.attendanceService.getKioskSessionStatus(
      dto.sessionId,
      dto.sessionSecret,
      dto.clientDeviceId,
      ip,
      userAgent,
    );
  }

  @Post('deactivate')
  deactivate(@Body() dto: KioskSessionDto, @Req() req: Request) {
    const ip: string =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ??
      req.ip;
    const userAgentHeader = req.headers['user-agent'];
    const userAgent = Array.isArray(userAgentHeader)
      ? userAgentHeader[0]
      : userAgentHeader ?? null;
    return this.attendanceService.deactivateKioskSession(
      dto.sessionId,
      dto.sessionSecret,
      dto.clientDeviceId,
      ip,
      userAgent,
    );
  }

  @Post('employee')
  getEmployee(@Body() dto: KioskEmployeeDto, @Req() req: Request) {
    const ip: string =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ??
      req.ip;
    const userAgentHeader = req.headers['user-agent'];
    const userAgent = Array.isArray(userAgentHeader)
      ? userAgentHeader[0]
      : userAgentHeader ?? null;
    return this.attendanceService.getKioskEmployee(
      dto.sessionId,
      dto.sessionSecret,
      dto.clientDeviceId,
      dto.employeeCode,
      ip,
      userAgent,
    );
  }

  @Post('action')
  submitAttendance(@Body() dto: KioskAttendanceDto, @Req() req: Request) {
    const ip: string =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ??
      req.ip;
    const userAgentHeader = req.headers['user-agent'];
    const userAgent = Array.isArray(userAgentHeader)
      ? userAgentHeader[0]
      : userAgentHeader ?? null;
    return this.attendanceService.submitKioskAttendance(dto, ip, userAgent);
  }
}
