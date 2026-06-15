import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateLeaveTypeDto } from './dto/create-leave-type.dto';
import { UpdateLeaveTypeDto } from './dto/update-leave-type.dto';
import { CreateLeaveRequestDto } from './dto/create-leave-request.dto';
import { RejectLeaveDto } from './dto/reject-leave.dto';
import { CreateHolidayDto } from './dto/create-holiday.dto';
import { SetWorkweekPolicyDto } from './dto/create-workweek-policy.dto';
import { EncashLeaveDto } from './dto/encash-leave.dto';
import { AttendanceStatus, EmployeeStatus, LeaveStatus, Prisma } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class LeaveService {
  constructor(
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
  ) {}

  // --- LeaveType CRUD ---
  async findAllTypes(organizationId: string) {
    return this.prisma.leaveType.findMany({
      where: { organizationId },
      orderBy: { code: 'asc' },
    });
  }

  async createType(organizationId: string, dto: CreateLeaveTypeDto) {
    return this.prisma.leaveType.create({ data: { ...dto, organizationId } });
  }

  async updateType(
    id: string,
    organizationId: string,
    dto: UpdateLeaveTypeDto,
  ) {
    const existing = await this.prisma.leaveType.findFirst({
      where: { id, organizationId },
    });
    if (!existing) throw new NotFoundException('Leave type not found');
    return this.prisma.leaveType.update({ where: { id }, data: dto });
  }

  async removeType(id: string, organizationId: string) {
    const existing = await this.prisma.leaveType.findFirst({
      where: { id, organizationId },
    });
    if (!existing) throw new NotFoundException('Leave type not found');
    return this.prisma.leaveType.delete({ where: { id } });
  }

  // --- Holiday CRUD ---
  async findAllHolidays(organizationId: string, year?: number) {
    const where: Prisma.HolidayWhereInput = { organizationId };
    if (year) {
      where.date = { gte: new Date(year, 0, 1), lte: new Date(year, 11, 31) };
    }
    return this.prisma.holiday.findMany({ where, orderBy: { date: 'asc' } });
  }

  async createHoliday(organizationId: string, dto: CreateHolidayDto) {
    const date = new Date(dto.date);
    const existing = await this.prisma.holiday.findFirst({
      where: { organizationId, date },
    });
    if (existing)
      throw new BadRequestException(`A holiday already exists on ${dto.date}`);
    return this.prisma.holiday.create({
      data: { ...dto, date, organizationId },
    });
  }

  async removeHoliday(id: string, organizationId: string) {
    const existing = await this.prisma.holiday.findFirst({
      where: { id, organizationId },
    });
    if (!existing) throw new NotFoundException('Holiday not found');
    return this.prisma.holiday.delete({ where: { id } });
  }

  // --- WorkweekPolicy ---
  async getWorkweekPolicy(organizationId: string) {
    return this.prisma.workweekPolicy.findMany({
      where: { organizationId },
      orderBy: { dayOfWeek: 'asc' },
    });
  }

  async setWorkweekPolicy(organizationId: string, dto: SetWorkweekPolicyDto) {
    await this.prisma.$transaction(
      dto.days.map((day) =>
        this.prisma.workweekPolicy.upsert({
          where: {
            organizationId_dayOfWeek: {
              organizationId,
              dayOfWeek: day.dayOfWeek,
            },
          },
          update: { isWorkday: day.isWorkday },
          create: {
            organizationId,
            dayOfWeek: day.dayOfWeek,
            isWorkday: day.isWorkday,
          },
        }),
      ),
    );
    return this.getWorkweekPolicy(organizationId);
  }

  // --- LeaveRequest ---
  async submitRequest(
    userId: string,
    organizationId: string,
    dto: CreateLeaveRequestDto,
  ) {
    const employee = await this.prisma.employee.findFirst({
      where: { organizationId, user: { id: userId } },
    });
    if (!employee) throw new BadRequestException('No employee profile found');
    this.assertEmployeeLeaveEligibility(employee.status);

    const leaveType = await this.prisma.leaveType.findFirst({
      where: { id: dto.leaveTypeId, organizationId },
    });
    if (!leaveType) throw new NotFoundException('Leave type not found');

    // blockOnProbation check
    if (leaveType.blockOnProbation) {
      const empRecord = await this.prisma.employee.findUnique({ where: { id: employee.id } });
      if (empRecord?.probationEndDate && new Date() < empRecord.probationEndDate) {
        throw new BadRequestException(
          `${leaveType.code} leave is not available during probation period (ends ${empRecord.probationEndDate.toISOString().split('T')[0]})`,
        );
      }
    }

    const start = new Date(dto.startDate);
    const end = new Date(dto.endDate);
    if (end < start)
      throw new BadRequestException('endDate must be on or after startDate');

    // minAdvanceNotice check
    if (leaveType.minAdvanceNoticeDays > 0) {
      const advanceDays = Math.floor((start.getTime() - Date.now()) / 86400000);
      if (advanceDays < leaveType.minAdvanceNoticeDays) {
        throw new BadRequestException(
          `${leaveType.code} requires at least ${leaveType.minAdvanceNoticeDays} days advance notice`,
        );
      }
    }

    const totalDays = await this.calculateWorkingDays(
      organizationId,
      start,
      end,
    );

    // maxConsecutiveDays check
    if (leaveType.maxConsecutiveDays && totalDays > leaveType.maxConsecutiveDays) {
      throw new BadRequestException(
        `${leaveType.code} cannot exceed ${leaveType.maxConsecutiveDays} consecutive days`,
      );
    }

    const year = start.getFullYear();
    const balance = await this.prisma.leaveBalance.findUnique({
      where: {
        employeeId_leaveTypeId_year: {
          employeeId: employee.id,
          leaveTypeId: dto.leaveTypeId,
          year,
        },
      },
    });
    const effectiveRemaining = balance?.remaining ?? leaveType.maxDaysPerYear;
    if (leaveType.isPaid && effectiveRemaining < totalDays) {
      throw new BadRequestException(
        `Insufficient ${leaveType.code} balance. Available: ${effectiveRemaining} days`,
      );
    }

    return this.prisma.leaveRequest.create({
      data: {
        organizationId,
        employeeId: employee.id,
        leaveTypeId: dto.leaveTypeId,
        startDate: start,
        endDate: end,
        totalDays,
        reason: dto.reason,
        status: LeaveStatus.PENDING,
      },
      include: { leaveType: true },
    });
  }

  async findAllRequests(
    userId: string,
    organizationId: string,
    role: string,
    status?: string,
    targetEmployeeId?: string,
  ) {
    const isHr = [
      'SUPER_ADMIN',
      'HR_ADMIN',
      'HR_MANAGER',
      'DEPT_HEAD',
    ].includes(role);
    const statusFilter = status ? { status: status as LeaveStatus } : {};

    // If a specific employeeId is passed (e.g. "My Leave" for HR users), always filter by it
    if (targetEmployeeId) {
      return this.prisma.leaveRequest.findMany({
        where: { organizationId, employeeId: targetEmployeeId, ...statusFilter },
        include: { leaveType: true },
        orderBy: { createdAt: 'desc' },
      });
    }

    if (isHr) {
      return this.prisma.leaveRequest.findMany({
        where: { organizationId, ...statusFilter },
        include: { employee: true, leaveType: true },
        orderBy: { createdAt: 'desc' },
      });
    }
    const employee = await this.prisma.employee.findFirst({
      where: { organizationId, user: { id: userId } },
    });
    if (!employee) return [];
    return this.prisma.leaveRequest.findMany({
      where: { organizationId, employeeId: employee.id, ...statusFilter },
      include: { leaveType: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async approveRequest(id: string, approverId: string, organizationId: string) {
    const leaveReq = await this.prisma.leaveRequest.findFirst({
      where: { id, organizationId },
    });
    if (!leaveReq) throw new NotFoundException('Leave request not found');
    if (leaveReq.status !== LeaveStatus.PENDING)
      throw new BadRequestException('Leave request is not in PENDING status');

    const approverEmployee = await this.prisma.employee.findFirst({
      where: { organizationId, user: { id: approverId } },
    });

    const year = leaveReq.startDate.getFullYear();

    const leaveType = await this.prisma.leaveType.findUnique({ where: { id: leaveReq.leaveTypeId } });

    // Atomically claim PENDING status and deduct balance in one transaction.
    // updateMany with a status condition acts as an optimistic lock — only one
    // concurrent approval succeeds; the second sees count=0 and throws.
    const updated = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.leaveRequest.updateMany({
        where: { id, organizationId, status: LeaveStatus.PENDING },
        data: {
          status: LeaveStatus.APPROVED,
          approvedById: approverEmployee?.id ?? null,
          approvedAt: new Date(),
        },
      });
      if (claimed.count === 0) {
        throw new ConflictException('Leave request has already been processed');
      }

      const defaultAllocated = leaveType?.maxDaysPerYear ?? leaveReq.totalDays;

      await tx.leaveBalance.upsert({
        where: {
          employeeId_leaveTypeId_year: {
            employeeId: leaveReq.employeeId,
            leaveTypeId: leaveReq.leaveTypeId,
            year,
          },
        },
        update: {
          used: { increment: leaveReq.totalDays },
          remaining: { decrement: leaveReq.totalDays },
        },
        create: {
          organizationId,
          employeeId: leaveReq.employeeId,
          leaveTypeId: leaveReq.leaveTypeId,
          year,
          allocated: defaultAllocated,
          used: leaveReq.totalDays,
          remaining: defaultAllocated - leaveReq.totalDays,
        },
      });

      return tx.leaveRequest.findUnique({ where: { id } });
    });

    await this.createOnLeaveAttendanceRecords(
      organizationId,
      leaveReq.employeeId,
      leaveReq.startDate,
      leaveReq.endDate,
    );

    // Notify employee of approval
    const emp = await this.prisma.employee.findUnique({
      where: { id: leaveReq.employeeId },
      include: { user: true },
    });
    const lt = await this.prisma.leaveType.findUnique({
      where: { id: leaveReq.leaveTypeId },
    });
    if (emp?.user?.email) {
      await this.notificationsService
        .publish(
          organizationId,
          emp.id,
          'LEAVE_APPROVED',
          'EMAIL',
          { email: emp.user.email, name: `${emp.firstName} ${emp.lastName}` },
          {
            leaveType: lt?.name ?? leaveReq.leaveTypeId,
            startDate: leaveReq.startDate.toISOString().split('T')[0],
            endDate: leaveReq.endDate.toISOString().split('T')[0],
            totalDays: leaveReq.totalDays,
          },
        )
        .catch(() => {}); // fire-and-forget, don't fail the approval
    }

    return updated;
  }

  async rejectRequest(id: string, organizationId: string, dto: RejectLeaveDto) {
    const leaveReq = await this.prisma.leaveRequest.findFirst({
      where: { id, organizationId },
    });
    if (!leaveReq) throw new NotFoundException('Leave request not found');
    if (leaveReq.status !== LeaveStatus.PENDING)
      throw new BadRequestException('Leave request is not in PENDING status');

    const updated = await this.prisma.leaveRequest.update({
      where: { id },
      data: { status: LeaveStatus.REJECTED, rejectionNote: dto.rejectionNote },
    });

    const emp = await this.prisma.employee.findUnique({
      where: { id: leaveReq.employeeId },
      include: { user: true },
    });
    const lt = await this.prisma.leaveType.findUnique({ where: { id: leaveReq.leaveTypeId } });
    if (emp?.user?.email) {
      await this.notificationsService
        .publish(
          organizationId,
          emp.id,
          'LEAVE_REJECTED',
          'EMAIL',
          { email: emp.user.email, name: `${emp.firstName} ${emp.lastName}` },
          {
            leaveType: lt?.name ?? leaveReq.leaveTypeId,
            startDate: leaveReq.startDate.toISOString().split('T')[0],
            endDate: leaveReq.endDate.toISOString().split('T')[0],
            totalDays: leaveReq.totalDays,
            rejectionNote: dto.rejectionNote ?? '',
          },
        )
        .catch(() => {});
    }

    return updated;
  }

  /**
   * Year-end leave carryforward.
   * Call this on Jan 1 (via cron or admin trigger).
   * Carries forward remaining balance up to the type's carryForwardLimit (or 30 days max).
   */
  /**
   * Year-end leave carryforward. Run on Jan 1 (or via admin trigger).
   * Carries forward remaining balance (capped at 30 days) to the next year.
   * Indian Labour Code: max carryforward is typically 30 days.
   */
  async carryForwardLeaveBalances(organizationId: string, fromYear: number) {
    const toYear = fromYear + 1;
    const MAX_CARRY = 30;

    const balances = await this.prisma.leaveBalance.findMany({
      where: { organizationId, year: fromYear },
    });

    let processed = 0;
    for (const balance of balances) {
      const carryAmount = Math.min(balance.remaining, MAX_CARRY);
      if (carryAmount <= 0) continue;

      await this.prisma.leaveBalance.upsert({
        where: {
          employeeId_leaveTypeId_year: {
            employeeId: balance.employeeId,
            leaveTypeId: balance.leaveTypeId,
            year: toYear,
          },
        },
        update: {
          allocated: { increment: carryAmount },
          remaining: { increment: carryAmount },
        },
        create: {
          organizationId,
          employeeId: balance.employeeId,
          leaveTypeId: balance.leaveTypeId,
          year: toYear,
          allocated: carryAmount,
          used: 0,
          remaining: carryAmount,
        },
      });
      processed++;
    }

    return { processed, toYear };
  }

  async getBalances(userId: string, organizationId: string) {
    const employee = await this.prisma.employee.findFirst({
      where: { organizationId, user: { id: userId } },
    });
    if (!employee) return [];
    const year = new Date().getFullYear();

    const [types, rows] = await Promise.all([
      this.prisma.leaveType.findMany({ where: { organizationId }, orderBy: { code: 'asc' } }),
      this.prisma.leaveBalance.findMany({
        where: { organizationId, employeeId: employee.id, year },
        include: { leaveType: true },
      }),
    ]);

    const rowMap = new Map(rows.map((r) => [r.leaveTypeId, r]));

    return types.map((type) => {
      const row = rowMap.get(type.id);
      if (row) return row;
      // No balance row yet — show type defaults so card always appears
      return {
        id: null,
        organizationId,
        employeeId: employee.id,
        leaveTypeId: type.id,
        year,
        allocated: type.maxDaysPerYear,
        used: 0,
        remaining: type.maxDaysPerYear,
        leaveType: type,
      };
    });
  }

  // ─── Phase 6: Business day counting & balance deduction ──

  countBusinessDays(startDate: Date, endDate: Date, holidays: Date[]): number {
    const holidayStrings = new Set(
      holidays.map((d) => d.toISOString().slice(0, 10)),
    );
    let count = 0;
    const current = new Date(startDate);
    while (current <= endDate) {
      const day = current.getDay();
      const dateStr = current.toISOString().slice(0, 10);
      if (day !== 0 && day !== 6 && !holidayStrings.has(dateStr)) {
        count++;
      }
      current.setDate(current.getDate() + 1);
    }
    return count;
  }

  async deductLeaveBalance(
    employeeId: string,
    leaveTypeId: string,
    year: number,
    days: number,
  ): Promise<void> {
    const balance = await this.prisma.leaveBalance.findFirst({
      where: { employeeId, leaveTypeId, year },
    });
    if (!balance || balance.remaining < days) {
      throw new BadRequestException(
        `Insufficient leave balance. Available: ${balance?.remaining ?? 0}, Requested: ${days}`,
      );
    }
    await this.prisma.leaveBalance.update({
      where: { id: balance.id },
      data: {
        used: balance.used + days,
        remaining: balance.remaining - days,
      },
    });
  }

  // --- Helpers ---
  private async calculateWorkingDays(
    organizationId: string,
    start: Date,
    end: Date,
  ): Promise<number> {
    const workweek = await this.prisma.workweekPolicy.findMany({
      where: { organizationId },
    });
    const holidays = await this.prisma.holiday.findMany({
      where: {
        organizationId,
        isOptional: false,
        date: { gte: start, lte: end },
      },
    });
    const holidayDates = new Set(
      holidays.map((h) => h.date.toISOString().split('T')[0]),
    );
    const workdays = new Set(
      workweek.filter((w) => w.isWorkday).map((w) => w.dayOfWeek),
    );

    let count = 0;
    const cursor = new Date(start);
    while (cursor <= end) {
      const dayOfWeek = cursor.getDay();
      const dateStr = cursor.toISOString().split('T')[0];
      if (
        workdays.size === 0
          ? dayOfWeek >= 1 && dayOfWeek <= 5
          : workdays.has(dayOfWeek)
      ) {
        if (!holidayDates.has(dateStr)) count++;
      }
      cursor.setDate(cursor.getDate() + 1);
    }
    return count;
  }

  async encashLeave(
    userId: string,
    organizationId: string,
    dto: EncashLeaveDto,
  ) {
    const employee = await this.prisma.employee.findFirst({
      where: { organizationId, user: { id: userId } },
    });
    if (!employee) throw new BadRequestException('No employee profile found');
    this.assertEmployeeLeaveEligibility(employee.status);

    const leaveType = await this.prisma.leaveType.findFirst({
      where: { id: dto.leaveTypeId, organizationId },
    });
    if (!leaveType) throw new NotFoundException('Leave type not found');
    if (!leaveType.encashmentRate) {
      throw new BadRequestException(`${leaveType.code} is not eligible for encashment`);
    }

    const year = new Date().getFullYear();
    const balance = await this.prisma.leaveBalance.findUnique({
      where: {
        employeeId_leaveTypeId_year: {
          employeeId: employee.id,
          leaveTypeId: dto.leaveTypeId,
          year,
        },
      },
    });

    if (!balance || balance.remaining < dto.days) {
      throw new BadRequestException(
        `Insufficient balance. Available: ${balance?.remaining ?? 0} days`,
      );
    }

    const encashmentAmountPaise = leaveType.encashmentRate * dto.days;

    await this.prisma.leaveBalance.update({
      where: {
        employeeId_leaveTypeId_year: {
          employeeId: employee.id,
          leaveTypeId: dto.leaveTypeId,
          year,
        },
      },
      data: {
        used: { increment: dto.days },
        remaining: { decrement: dto.days },
      },
    });

    return {
      encashedDays: dto.days,
      amountPaise: encashmentAmountPaise,
      amountRupees: encashmentAmountPaise / 100,
      leaveType: leaveType.code,
    };
  }

  private assertEmployeeLeaveEligibility(status: EmployeeStatus) {
    if (
      status === EmployeeStatus.RESIGNED ||
      status === EmployeeStatus.TERMINATED
    ) {
      throw new BadRequestException(
        'Offboarded employees cannot submit or encash leave. Contact HR.',
      );
    }
  }

  private async createOnLeaveAttendanceRecords(
    organizationId: string,
    employeeId: string,
    start: Date,
    end: Date,
  ) {
    const employee = await this.prisma.employee.findUnique({
      where: { id: employeeId },
    });
    if (!employee) return;
    const cursor = new Date(start);
    while (cursor <= end) {
      const date = new Date(cursor.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) + 'T00:00:00.000Z');

      // Don't overwrite an existing check-in record (e.g. retroactive leave on a day
      // the employee already clocked in — preserve the attendance data).
      const existing = await this.prisma.attendanceDay.findUnique({
        where: { employeeId_date: { employeeId, date } },
        select: { checkIn: true },
      });
      if (existing?.checkIn) {
        cursor.setDate(cursor.getDate() + 1);
        continue;
      }

      await this.prisma.attendanceDay.upsert({
        where: { employeeId_date: { employeeId, date } },
        update: { status: AttendanceStatus.ON_LEAVE },
        create: {
          organizationId,
          employeeId,
          date,
          status: AttendanceStatus.ON_LEAVE,
          checkInMode: employee.attendanceMode,
        },
      });
      cursor.setDate(cursor.getDate() + 1);
    }
  }
}
