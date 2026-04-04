import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards, Req } from '@nestjs/common';
import { EmployeesService } from './employees.service';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { UpdateEmployeeDto } from './dto/update-employee.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('employees')
export class EmployeesController {
  constructor(private employeesService: EmployeesService) {}

  @Get()
  findAll(@Req() req: any, @Query('departmentId') departmentId?: string) {
    return this.employeesService.findAll(req.user.organizationId, departmentId);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: any) {
    return this.employeesService.findOne(id, req.user.organizationId);
  }

  @Post()
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  create(@Req() req: any, @Body() dto: CreateEmployeeDto) {
    return this.employeesService.create(req.user.organizationId, dto);
  }

  @Patch(':id')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  update(@Param('id') id: string, @Req() req: any, @Body() dto: UpdateEmployeeDto) {
    return this.employeesService.update(id, req.user.organizationId, dto);
  }

  @Post(':id/face')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  async registerFace(
    @Param('id') id: string,
    @Req() req: any,
    @Body() body: { imageBase64: string },
  ) {
    return this.employeesService.registerFace(id, req.user.organizationId, body.imageBase64);
  }
}
