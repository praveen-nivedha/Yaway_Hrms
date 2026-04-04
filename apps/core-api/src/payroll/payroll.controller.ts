import {
  Controller, Get, Post, Patch, Delete, Body, Param, Query, UseGuards, Req,
} from '@nestjs/common';
import { PayrollService } from './payroll.service';
import { CreatePayrollPolicyDto } from './dto/create-payroll-policy.dto';
import { SetEmployeeSalaryDto } from './dto/set-employee-salary.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';

@Controller('payroll')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PayrollController {
  constructor(private readonly payrollService: PayrollService) {}

  // --- Policies ---

  @Get('policies')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  findAllPolicies(@Req() req: any) {
    return this.payrollService.findAllPolicies(req.user.organizationId);
  }

  @Get('policies/:id')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  findOnePolicy(@Param('id') id: string, @Req() req: any) {
    return this.payrollService.findOnePolicy(id, req.user.organizationId);
  }

  @Post('policies')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  createPolicy(@Body() dto: CreatePayrollPolicyDto, @Req() req: any) {
    return this.payrollService.createPolicy(req.user.organizationId, dto);
  }

  @Patch('policies/:id')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  updatePolicy(@Param('id') id: string, @Body() dto: Partial<CreatePayrollPolicyDto>, @Req() req: any) {
    return this.payrollService.updatePolicy(id, req.user.organizationId, dto);
  }

  @Delete('policies/:id')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  removePolicy(@Param('id') id: string, @Req() req: any) {
    return this.payrollService.removePolicy(id, req.user.organizationId);
  }

  // --- Employee Salary ---

  @Post('salary/:employeeId')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  setEmployeeSalary(
    @Param('employeeId') employeeId: string,
    @Body() dto: SetEmployeeSalaryDto,
    @Req() req: any,
  ) {
    return this.payrollService.setEmployeeSalary(employeeId, req.user.organizationId, dto);
  }

  @Get('salary/:employeeId')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  getEmployeeSalary(@Param('employeeId') employeeId: string, @Req() req: any) {
    return this.payrollService.getEmployeeSalary(employeeId, req.user.organizationId);
  }

  // --- Generate ---

  @Post('generate/all')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  generateAll(@Query('month') monthStr: string, @Req() req: any) {
    const [year, month] = monthStr.split('-').map(Number);
    return this.payrollService.generatePayrollForAll(req.user.organizationId, month, year);
  }

  @Post('generate')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  generateOne(
    @Query('month') monthStr: string,
    @Query('employeeId') employeeId: string,
    @Req() req: any,
  ) {
    const [year, month] = monthStr.split('-').map(Number);
    return this.payrollService.generatePayroll(employeeId, req.user.organizationId, month, year);
  }

  @Get(':employeeId')
  getPayroll(
    @Param('employeeId') employeeId: string,
    @Query('month') monthStr: string,
    @Req() req: any,
  ) {
    const [year, month] = monthStr.split('-').map(Number);
    return this.payrollService.getGeneratedPayroll(employeeId, req.user.organizationId, month, year);
  }

  @Patch(':id/approve')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  approvePayroll(@Param('id') id: string, @Req() req: any) {
    return this.payrollService.approvePayroll(id, req.user.organizationId);
  }
}
