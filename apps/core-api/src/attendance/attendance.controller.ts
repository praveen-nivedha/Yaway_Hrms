import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseGuards, Req } from '@nestjs/common';
import { AttendanceService } from './attendance.service';
import { CreateOfficeNetworkDto } from './dto/create-office-network.dto';
import { UpdateOfficeNetworkDto } from './dto/update-office-network.dto';
import { CreateOfficeLocationDto } from './dto/create-office-location.dto';
import { UpdateOfficeLocationDto } from './dto/update-office-location.dto';
import { CreateKioskDeviceDto } from './dto/create-kiosk-device.dto';
import { UpdateKioskDeviceDto } from './dto/update-kiosk-device.dto';
import { CheckinDto } from './dto/checkin.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';

@Controller('attendance')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Get('networks')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  findAllNetworks(@Req() req: any) { return this.attendanceService.findAllNetworks(req.user.organizationId); }

  @Post('networks')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  createNetwork(@Body() dto: CreateOfficeNetworkDto, @Req() req: any) { return this.attendanceService.createNetwork(req.user.organizationId, dto); }

  @Patch('networks/:id')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  updateNetwork(@Param('id') id: string, @Body() dto: UpdateOfficeNetworkDto, @Req() req: any) { return this.attendanceService.updateNetwork(id, req.user.organizationId, dto); }

  @Delete('networks/:id')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  removeNetwork(@Param('id') id: string, @Req() req: any) { return this.attendanceService.removeNetwork(id, req.user.organizationId); }

  @Get('locations')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  findAllLocations(@Req() req: any) { return this.attendanceService.findAllLocations(req.user.organizationId); }

  @Post('locations')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  createLocation(@Body() dto: CreateOfficeLocationDto, @Req() req: any) { return this.attendanceService.createLocation(req.user.organizationId, dto); }

  @Patch('locations/:id')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  updateLocation(@Param('id') id: string, @Body() dto: UpdateOfficeLocationDto, @Req() req: any) { return this.attendanceService.updateLocation(id, req.user.organizationId, dto); }

  @Delete('locations/:id')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  removeLocation(@Param('id') id: string, @Req() req: any) { return this.attendanceService.removeLocation(id, req.user.organizationId); }

  @Get('kiosks')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  findAllKiosks(@Req() req: any) { return this.attendanceService.findAllKiosks(req.user.organizationId); }

  @Post('kiosks')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  createKiosk(@Body() dto: CreateKioskDeviceDto, @Req() req: any) { return this.attendanceService.createKiosk(req.user.organizationId, dto); }

  @Patch('kiosks/:id')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  updateKiosk(@Param('id') id: string, @Body() dto: UpdateKioskDeviceDto, @Req() req: any) { return this.attendanceService.updateKiosk(id, req.user.organizationId, dto); }

  @Delete('kiosks/:id')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  removeKiosk(@Param('id') id: string, @Req() req: any) { return this.attendanceService.removeKiosk(id, req.user.organizationId); }

  @Post('checkin')
  checkIn(@Body() dto: CheckinDto, @Req() req: any) {
    const ip: string = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ?? req.ip;
    return this.attendanceService.checkIn(req.user.id, req.user.organizationId, dto, ip);
  }

  @Post('checkout')
  checkOut(@Body() dto: CheckinDto, @Req() req: any) {
    const ip: string = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ?? req.ip;
    return this.attendanceService.checkOut(req.user.id, req.user.organizationId, dto, ip);
  }

  @Get('today')
  getToday(@Req() req: any) { return this.attendanceService.getTodayRecord(req.user.id, req.user.organizationId); }

  @Get('month')
  getMonth(@Query('month') month: string, @Query('employeeId') employeeId: string | undefined, @Req() req: any) {
    return this.attendanceService.getMonthlyRecords(req.user.id, req.user.organizationId, month, req.user.role, employeeId);
  }
}
