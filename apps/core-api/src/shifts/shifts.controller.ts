import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ShiftsService } from './shifts.service';
import { CreateShiftTypeDto } from './dto/create-shift-type.dto';
import { UpdateShiftTypeDto } from './dto/update-shift-type.dto';
import { CreateShiftAssignmentDto } from './dto/create-shift-assignment.dto';
import { UpdateShiftAssignmentDto } from './dto/update-shift-assignment.dto';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';

@ApiTags('Shifts')
@ApiBearerAuth()
@Controller('shifts')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ShiftsController {
  constructor(private readonly shiftsService: ShiftsService) {}

  @Get('types')
  findAllTypes(@Req() req: AuthenticatedRequest) {
    return this.shiftsService.findAllTypes(req.user.organizationId);
  }

  @Get('types/:id')
  findOneType(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.shiftsService.findOneType(id, req.user.organizationId);
  }

  @Post('types')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  createType(
    @Body() dto: CreateShiftTypeDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.shiftsService.createType(req.user.organizationId, dto);
  }

  @Patch('types/:id')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  updateType(
    @Param('id') id: string,
    @Body() dto: UpdateShiftTypeDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.shiftsService.updateType(id, req.user.organizationId, dto);
  }

  @Delete('types/:id')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  removeType(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.shiftsService.removeType(id, req.user.organizationId);
  }

  @Get('assignments')
  findAllAssignments(@Req() req: AuthenticatedRequest) {
    return this.shiftsService.findAllAssignments(req.user.organizationId);
  }

  @Post('assignments')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  createAssignment(
    @Body() dto: CreateShiftAssignmentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.shiftsService.createAssignment(req.user.organizationId, dto);
  }

  @Patch('assignments/:id')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  updateAssignment(
    @Param('id') id: string,
    @Body() dto: UpdateShiftAssignmentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.shiftsService.updateAssignment(
      id,
      req.user.organizationId,
      dto,
    );
  }

  @Delete('assignments/:id')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  removeAssignment(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.shiftsService.removeAssignment(id, req.user.organizationId);
  }

  @Get('employee/:id')
  getEmployeeShift(
    @Param('id') employeeId: string,
    @Query('date') date: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.shiftsService.getEmployeeShiftOnDate(
      employeeId,
      req.user.organizationId,
      date,
    );
  }
}
