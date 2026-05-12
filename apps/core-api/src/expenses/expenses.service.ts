import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { UpdateExpenseDto } from './dto/update-expense.dto';
import { ExpenseStatus, Prisma } from '@prisma/client';

@Injectable()
export class ExpensesService {
  constructor(private prisma: PrismaService) {}

  async create(
    userId: string,
    organizationId: string,
    dto: CreateExpenseDto,
    role: string,
  ) {
    const isHr = ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER'].includes(role);
    let employeeId: string | null = dto.employeeId ?? null;

    if (!isHr) {
      const emp = await this.prisma.employee.findFirst({
        where: { organizationId, user: { id: userId } },
      });
      if (!emp) throw new BadRequestException('No employee profile found');
      employeeId = emp.id;
    }

    return this.prisma.expense.create({
      data: {
        organizationId,
        employeeId,
        category: dto.category,
        amount: dto.amount,
        date: new Date(dto.date),
        description: dto.description,
        receiptUrl: dto.receiptUrl,
      },
    });
  }

  async findAll(organizationId: string, monthStr?: string, status?: string) {
    const where: Prisma.ExpenseWhereInput = { organizationId };
    if (monthStr) {
      const [year, month] = monthStr.split('-').map(Number);
      where.date = {
        gte: new Date(year, month - 1, 1),
        lte: new Date(year, month, 0),
      };
    }
    if (status) where.status = status as ExpenseStatus;
    return this.prisma.expense.findMany({ where, orderBy: { date: 'desc' } });
  }

  async findOwnExpenses(userId: string, organizationId: string, monthStr?: string, status?: string) {
    const employee = await this.prisma.employee.findFirst({
      where: { organizationId, user: { id: userId } },
      select: { id: true },
    });
    if (!employee) return [];

    const where: Prisma.ExpenseWhereInput = {
      organizationId,
      employeeId: employee.id,
    };
    if (monthStr) {
      const [year, month] = monthStr.split('-').map(Number);
      where.date = {
        gte: new Date(year, month - 1, 1),
        lte: new Date(year, month, 0),
      };
    }
    if (status) where.status = status as ExpenseStatus;
    return this.prisma.expense.findMany({ where, orderBy: { date: 'desc' } });
  }

  async findOne(id: string, organizationId: string) {
    const expense = await this.prisma.expense.findFirst({
      where: { id, organizationId },
    });
    if (!expense) throw new NotFoundException('Expense not found');
    return expense;
  }

  async update(id: string, organizationId: string, dto: UpdateExpenseDto) {
    const expense = await this.findOne(id, organizationId);
    if (expense.status !== ExpenseStatus.PENDING) {
      throw new BadRequestException('Only PENDING expenses can be edited');
    }
    return this.prisma.expense.update({
      where: { id },
      data: {
        ...(dto.category && { category: dto.category }),
        ...(dto.amount !== undefined && { amount: dto.amount }),
        ...(dto.date && { date: new Date(dto.date) }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.receiptUrl !== undefined && { receiptUrl: dto.receiptUrl }),
      },
    });
  }

  async approve(id: string, approverId: string, organizationId: string) {
    const expense = await this.findOne(id, organizationId);
    if (expense.status !== ExpenseStatus.PENDING) {
      throw new BadRequestException('Only PENDING expenses can be approved');
    }
    const approverEmployee = await this.prisma.employee.findFirst({
      where: { organizationId, user: { id: approverId } },
    });
    return this.prisma.expense.update({
      where: { id },
      data: {
        status: ExpenseStatus.APPROVED,
        approvedById: approverEmployee?.id ?? null,
        approvedAt: new Date(),
      },
    });
  }

  async reject(id: string, organizationId: string) {
    const expense = await this.findOne(id, organizationId);
    if (expense.status !== ExpenseStatus.PENDING) {
      throw new BadRequestException('Only PENDING expenses can be rejected');
    }
    return this.prisma.expense.update({
      where: { id },
      data: { status: ExpenseStatus.REJECTED },
    });
  }

  async remove(id: string, organizationId: string) {
    const expense = await this.findOne(id, organizationId);
    if (expense.status !== ExpenseStatus.PENDING) {
      throw new BadRequestException('Only PENDING expenses can be deleted');
    }
    return this.prisma.expense.delete({ where: { id } });
  }

  async reimburse(id: string, organizationId: string) {
    const expense = await this.findOne(id, organizationId);
    if (expense.status !== ExpenseStatus.APPROVED) {
      throw new BadRequestException('Only APPROVED expenses can be reimbursed');
    }
    return this.prisma.expense.update({
      where: { id },
      data: {
        status: ExpenseStatus.REIMBURSED,
        reimbursedAt: new Date(),
      },
    });
  }

  async findAllWithEmployee(organizationId: string, status?: string) {
    const where: Prisma.ExpenseWhereInput = { organizationId };
    if (status) where.status = status as ExpenseStatus;
    return this.prisma.expense.findMany({
      where,
      include: {
        employee: { select: { firstName: true, lastName: true, employeeCode: true } },
        approvedBy: { select: { firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
