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
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { ExpensesService } from './expenses.service';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { UpdateExpenseDto } from './dto/update-expense.dto';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';

@ApiTags('Expenses')
@ApiBearerAuth()
@Controller('expenses')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ExpensesController {
  constructor(private readonly expensesService: ExpensesService) {}

  @Post()
  create(@Body() dto: CreateExpenseDto, @Req() req: AuthenticatedRequest) {
    return this.expensesService.create(
      req.user.id,
      req.user.organizationId,
      dto,
      req.user.role,
    );
  }

  @Get()
  findAll(
    @Query('month') month: string | undefined,
    @Query('status') status: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    const isHr = (
      [Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER] as Role[]
    ).includes(req.user.role as Role);
    return isHr
      ? this.expensesService.findAll(req.user.organizationId, month, status)
      : this.expensesService.findOwnExpenses(
          req.user.id,
          req.user.organizationId,
          month,
          status,
        );
  }

  @Get('export/csv')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  async exportCsv(
    @Query('status') status: string | undefined,
    @Req() req: AuthenticatedRequest,
    @Res() res: Response,
  ) {
    const expenses = await this.expensesService.findAllWithEmployee(
      req.user.organizationId,
      status,
    );

    const header = 'Date,Employee,Category,Amount (Rs),Status,Description\n';
    const rows = (expenses as any[])
      .map((e) => {
        const emp = e.employee
          ? `${e.employee.firstName} ${e.employee.lastName}`
          : '';
        const date = new Date(e.date).toLocaleDateString('en-IN');
        const amount = (e.amount / 100).toFixed(2);
        const desc = (e.description ?? '').replace(/,/g, ';');
        return `${date},"${emp}",${e.category},${amount},${e.status},"${desc}"`;
      })
      .join('\n');

    const csv = header + rows;
    res.set({
      'Content-Type': 'text/csv',
      'Content-Disposition': `attachment; filename="expenses-${Date.now()}.csv"`,
    });
    res.send(csv);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.expensesService.findOne(id, req.user.organizationId);
  }

  @Patch(':id/approve')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  approve(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.expensesService.approve(
      id,
      req.user.id,
      req.user.organizationId,
    );
  }

  @Patch(':id/reject')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.HR_MANAGER)
  reject(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.expensesService.reject(id, req.user.organizationId);
  }

  @Patch(':id/reimburse')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  reimburse(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.expensesService.reimburse(id, req.user.organizationId);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateExpenseDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.expensesService.update(id, req.user.organizationId, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.expensesService.remove(id, req.user.organizationId);
  }
}
