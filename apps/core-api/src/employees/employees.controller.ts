import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { EmployeesService } from './employees.service';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { SetEmployeeRoleDto } from './dto/set-employee-role.dto';
import { UpdateEmployeeDto } from './dto/update-employee.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('employees')
export class EmployeesController {
  constructor(private employeesService: EmployeesService) {}

  @Get()
  findAll(
    @Req() req: AuthenticatedRequest,
    @Query('departmentId') departmentId?: string,
  ) {
    return this.employeesService.findAll(req.user.organizationId, departmentId);
  }

  @Get('tree')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER, Role.DEPT_HEAD)
  getOrgTree(@Req() req: AuthenticatedRequest) {
    return this.employeesService.getOrgTree(req.user.organizationId);
  }

  @Get(':id/reports')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER, Role.DEPT_HEAD)
  getDirectReports(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.employeesService.getDirectReports(id, req.user.organizationId);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.employeesService.findOne(id, req.user.organizationId);
  }

  @Post()
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateEmployeeDto) {
    return this.employeesService.create(req.user.organizationId, dto);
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
}
