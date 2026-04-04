import { Controller, Get, Post, Patch, Delete, Put, Body, Param, Query, UseGuards, Req } from '@nestjs/common';
import { LeaveService } from './leave.service';
import { CreateLeaveTypeDto } from './dto/create-leave-type.dto';
import { UpdateLeaveTypeDto } from './dto/update-leave-type.dto';
import { CreateLeaveRequestDto } from './dto/create-leave-request.dto';
import { RejectLeaveDto } from './dto/reject-leave.dto';
import { CreateHolidayDto } from './dto/create-holiday.dto';
import { SetWorkweekPolicyDto } from './dto/create-workweek-policy.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';

@Controller('leave')
@UseGuards(JwtAuthGuard, RolesGuard)
export class LeaveController {
  constructor(private readonly leaveService: LeaveService) {}

  @Get('types') findAllTypes(@Req() req: any) { return this.leaveService.findAllTypes(req.user.organizationId); }
  @Post('types') @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN) createType(@Body() dto: CreateLeaveTypeDto, @Req() req: any) { return this.leaveService.createType(req.user.organizationId, dto); }
  @Patch('types/:id') @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN) updateType(@Param('id') id: string, @Body() dto: UpdateLeaveTypeDto, @Req() req: any) { return this.leaveService.updateType(id, req.user.organizationId, dto); }
  @Delete('types/:id') @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN) removeType(@Param('id') id: string, @Req() req: any) { return this.leaveService.removeType(id, req.user.organizationId); }

  @Get('holidays') findAllHolidays(@Query('year') year: string | undefined, @Req() req: any) { return this.leaveService.findAllHolidays(req.user.organizationId, year ? Number(year) : undefined); }
  @Post('holidays') @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN) createHoliday(@Body() dto: CreateHolidayDto, @Req() req: any) { return this.leaveService.createHoliday(req.user.organizationId, dto); }
  @Delete('holidays/:id') @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN) removeHoliday(@Param('id') id: string, @Req() req: any) { return this.leaveService.removeHoliday(id, req.user.organizationId); }

  @Get('workweek') getWorkweek(@Req() req: any) { return this.leaveService.getWorkweekPolicy(req.user.organizationId); }
  @Put('workweek') @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN) setWorkweek(@Body() dto: SetWorkweekPolicyDto, @Req() req: any) { return this.leaveService.setWorkweekPolicy(req.user.organizationId, dto); }

  @Post('request') submitRequest(@Body() dto: CreateLeaveRequestDto, @Req() req: any) { return this.leaveService.submitRequest(req.user.id, req.user.organizationId, dto); }
  @Get('requests') findAllRequests(@Req() req: any) { return this.leaveService.findAllRequests(req.user.id, req.user.organizationId, req.user.role); }
  @Patch('requests/:id/approve') @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER) approveRequest(@Param('id') id: string, @Req() req: any) { return this.leaveService.approveRequest(id, req.user.id, req.user.organizationId); }
  @Patch('requests/:id/reject') @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER) rejectRequest(@Param('id') id: string, @Body() dto: RejectLeaveDto, @Req() req: any) { return this.leaveService.rejectRequest(id, req.user.organizationId, dto); }

  @Get('balances') getBalances(@Req() req: any) { return this.leaveService.getBalances(req.user.id, req.user.organizationId); }
}
