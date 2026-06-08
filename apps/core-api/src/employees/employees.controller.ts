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
  ForbiddenException,
} from '@nestjs/common';
import { EmployeesService } from './employees.service';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { OffboardEmployeeDto } from './dto/offboard-employee.dto';
import { OnboardEmployeeDto } from './dto/onboard-employee.dto';
import { ReinstateEmployeeDto } from './dto/reinstate-employee.dto';
import { SetEmployeeRoleDto } from './dto/set-employee-role.dto';
import { UpdateEmployeeStatusDto } from './dto/update-employee-status.dto';
import { UpdateEmployeeDto } from './dto/update-employee.dto';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { EmployeeStatus, Role, SeparationType, SettlementStatus } from '@prisma/client';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';

@ApiTags('Employees')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('employees')
export class EmployeesController {
  constructor(private employeesService: EmployeesService) {}

  @Get()
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER, Role.DEPT_HEAD)
  findAll(
    @Req() req: AuthenticatedRequest,
    @Query('departmentId') departmentId?: string,
    @Query('status') status?: EmployeeStatus,
  ) {
    return this.employeesService.findAll(
      req.user.organizationId,
      departmentId,
      status,
    );
  }

  @Get('tree')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER, Role.DEPT_HEAD, Role.EMPLOYEE)
  getOrgTree(@Req() req: AuthenticatedRequest) {
    return this.employeesService.getOrgTree(req.user.organizationId);
  }

  @Get('offboarding/records')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  getSeparationRecords(
    @Req() req: AuthenticatedRequest,
    @Query('type') type?: SeparationType,
    @Query('settlementStatus') settlementStatus?: SettlementStatus,
  ) {
    return this.employeesService.listSeparations(
      req.user.organizationId,
      type,
      settlementStatus,
    );
  }

  @Get(':id/reports')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER, Role.DEPT_HEAD)
  getDirectReports(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.employeesService.getDirectReports(id, req.user.organizationId);
  }

  @Get(':id/offboarding')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  getOffboarding(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.employeesService.getOffboardingContext(
      id,
      req.user.organizationId,
    );
  }

  @Get(':id')
  async findOne(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    const isAdminRole = (
      [Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER, Role.DEPT_HEAD] as Role[]
    ).includes(req.user.role as Role);

    if (!isAdminRole) {
      // EMPLOYEE role may only fetch their own record
      const self = await this.employeesService.findByUserId(
        req.user.id,
        req.user.organizationId,
      );
      if (!self || self.id !== id) {
        throw new ForbiddenException('You can only view your own employee record');
      }
    }

    return this.employeesService.findOne(id, req.user.organizationId);
  }

  @Post()
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateEmployeeDto) {
    return this.employeesService.create(req.user.organizationId, dto);
  }

  @Post('onboard')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  onboard(
    @Req() req: AuthenticatedRequest,
    @Body() dto: OnboardEmployeeDto,
  ) {
    return this.employeesService.onboard(req.user.organizationId, dto);
  }

  @Patch(':id')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  update(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateEmployeeDto,
  ) {
    return this.employeesService.update(id, req.user.organizationId, dto);
  }

  @Patch(':id/status')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  updateStatus(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateEmployeeStatusDto,
  ) {
    return this.employeesService.updateStatus(
      id,
      req.user.organizationId,
      dto,
    );
  }

  @Post(':id/offboarding')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  offboard(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Body() dto: OffboardEmployeeDto,
  ) {
    return this.employeesService.offboard(
      id,
      req.user.organizationId,
      req.user.id,
      dto,
    );
  }

  @Post(':id/reinstate')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  reinstate(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Body() dto: ReinstateEmployeeDto,
  ) {
    return this.employeesService.reinstate(
      id,
      req.user.organizationId,
      req.user.id,
      dto,
    );
  }

  @Patch(':id/role')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  setRole(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Body() dto: SetEmployeeRoleDto,
  ) {
    return this.employeesService.setRole(
      id,
      req.user.organizationId,
      req.user.role,
      dto,
    );
  }

  @Post(':id/face')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  async registerFace(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Body() body: { imageBase64: string },
  ) {
    return this.employeesService.registerFace(
      id,
      req.user.organizationId,
      body.imageBase64,
    );
  }

  @Delete(':id/face')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  async deleteFace(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.employeesService.deleteFace(id, req.user.organizationId);
  }
}
