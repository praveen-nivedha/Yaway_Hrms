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
  BadRequestException,
} from '@nestjs/common';
import { PayrollService } from './payroll.service';
import { SalaryAdvanceService } from './salary-advance.service';
import { CreatePayrollPolicyDto } from './dto/create-payroll-policy.dto';
import { SetEmployeeSalaryDto } from './dto/set-employee-salary.dto';
import { CreateSalaryAdvanceDto } from './dto/create-salary-advance.dto';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';

@ApiTags('Payroll')
@ApiBearerAuth()
@Controller('payroll')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PayrollController {
  constructor(
    private readonly payrollService: PayrollService,
    private readonly salaryAdvanceService: SalaryAdvanceService,
  ) {}

  // --- Policies ---

  @Get('policies')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  findAllPolicies(@Req() req: AuthenticatedRequest) {
    return this.payrollService.findAllPolicies(req.user.organizationId);
  }

  @Get('policies/:id')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  findOnePolicy(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.payrollService.findOnePolicy(id, req.user.organizationId);
  }

  @Post('policies')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  createPolicy(
    @Body() dto: CreatePayrollPolicyDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.payrollService.createPolicy(req.user.organizationId, dto);
  }

  @Patch('policies/:id')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  updatePolicy(
    @Param('id') id: string,
    @Body() dto: Partial<CreatePayrollPolicyDto>,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.payrollService.updatePolicy(id, req.user.organizationId, dto);
  }

  @Delete('policies/:id')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  removePolicy(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.payrollService.removePolicy(id, req.user.organizationId);
  }

  // --- All Salaries (for HR) ---

  @Get('salaries')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  findAllSalaries(@Req() req: AuthenticatedRequest) {
    return this.payrollService.findAllSalaries(req.user.organizationId);
  }

  // --- My payrolls (for employee) ---

  @Get('my')
  getMyPayrolls(@Req() req: AuthenticatedRequest) {
    return this.payrollService.getMyPayrolls(
      req.user.id,
      req.user.organizationId,
    );
  }

  @Get('payslip/:id/url')
  getPayslipUrl(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.payrollService.getPayslipUrl(id, req.user.id, req.user.organizationId);
  }

  // --- All generated payrolls ---

  @Get('generated')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  getAllPayrolls(
    @Query('month') monthStr: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const [year, month] = (monthStr ?? '').split('-').map(Number);
    return this.payrollService.getAllGeneratedPayrolls(
      req.user.organizationId,
      month || undefined,
      year || undefined,
    );
  }

  // --- Employee Salary ---

  @Post('salary/:employeeId')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  setEmployeeSalary(
    @Param('employeeId') employeeId: string,
    @Body() dto: SetEmployeeSalaryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.payrollService.setEmployeeSalary(
      employeeId,
      req.user.organizationId,
      dto,
    );
  }

  @Get('salary/:employeeId')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  getEmployeeSalary(
    @Param('employeeId') employeeId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.payrollService.getEmployeeSalary(
      employeeId,
      req.user.organizationId,
    );
  }

  // --- Generate ---

  @Post('generate/all')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  generateAll(
    @Query('month') monthStr: string,
    @Req() req: AuthenticatedRequest,
  ) {
    if (!monthStr)
      throw new BadRequestException(
        'month query parameter is required (format: YYYY-MM)',
      );
    const [year, month] = monthStr.split('-').map(Number);
    return this.payrollService.generatePayrollForAll(
      req.user.organizationId,
      month,
      year,
    );
  }

  @Post('generate')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  generateOne(
    @Query('month') monthStr: string,
    @Query('employeeId') employeeId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    if (!monthStr)
      throw new BadRequestException(
        'month query parameter is required (format: YYYY-MM)',
      );
    if (!employeeId)
      throw new BadRequestException('employeeId query parameter is required');
    const [year, month] = monthStr.split('-').map(Number);
    return this.payrollService.generatePayroll(
      employeeId,
      req.user.organizationId,
      month,
      year,
    );
  }

  // --- Salary Advances ---

  @Post('advance')
  @Roles(Role.EMPLOYEE, Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER, Role.DEPT_HEAD)
  requestAdvance(
    @Body() dto: CreateSalaryAdvanceDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.salaryAdvanceService.requestAdvance(
      req.user.id,
      req.user.organizationId,
      dto,
    );
  }

  @Get('advances/my')
  @Roles(Role.EMPLOYEE, Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER, Role.DEPT_HEAD)
  myAdvances(@Req() req: AuthenticatedRequest) {
    return this.salaryAdvanceService.getMyAdvances(req.user.id, req.user.organizationId);
  }

  @Get('advances')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  listAdvances(
    @Req() req: AuthenticatedRequest,
    @Query('employeeId') employeeId?: string,
  ) {
    return this.salaryAdvanceService.findAll(req.user.organizationId, employeeId);
  }

  @Patch('advances/:id/approve')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  approveAdvance(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.salaryAdvanceService.approve(id, req.user.id, req.user.organizationId);
  }

  @Patch('advances/:id/reject')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  rejectAdvance(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.salaryAdvanceService.reject(id, req.user.organizationId);
  }

  @Get(':employeeId')
  getPayroll(
    @Param('employeeId') employeeId: string,
    @Query('month') monthStr: string,
    @Req() req: AuthenticatedRequest,
  ) {
    if (!monthStr)
      throw new BadRequestException(
        'month query parameter is required (format: YYYY-MM)',
      );
    const [year, month] = monthStr.split('-').map(Number);
    return this.payrollService.getGeneratedPayroll(
      employeeId,
      req.user.organizationId,
      month,
      year,
    );
  }

  @Patch(':id/approve')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  approvePayroll(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.payrollService.approvePayroll(id, req.user.organizationId);
  }
}
