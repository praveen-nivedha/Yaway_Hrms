import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { OffboardEmployeeDto } from './dto/offboard-employee.dto';
import { OnboardEmployeeDto } from './dto/onboard-employee.dto';
import { ReinstateEmployeeDto } from './dto/reinstate-employee.dto';
import { SetEmployeeRoleDto } from './dto/set-employee-role.dto';
import { UpdateEmployeeStatusDto } from './dto/update-employee-status.dto';
import { UpdateEmployeeDto } from './dto/update-employee.dto';
import {
  AttendanceMode,
  EmployeeStatus,
  Role,
  SeparationType,
  SettlementStatus,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { FaceService } from '../face/face.service';

@Injectable()
export class EmployeesService {
  constructor(
    private prisma: PrismaService,
    private faceService: FaceService,
  ) {}

  async findAll(
    organizationId: string,
    departmentId?: string,
    status?: EmployeeStatus,
  ) {
    return this.prisma.employee.findMany({
      where: {
        organizationId,
        ...(departmentId ? { departmentId } : {}),
        ...(status ? { status } : {}),
      },
      include: {
        department: { select: { name: true, code: true } },
        user: { select: { email: true, role: true, isActive: true } },
        separations: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: {
            reassignReportsTo: {
              select: {
                id: true,
                employeeCode: true,
                firstName: true,
                lastName: true,
              },
            },
          },
        },
      },
      orderBy: { firstName: 'asc' },
    });
  }

  async findByUserId(userId: string, organizationId: string) {
    return this.prisma.employee.findFirst({
      where: { organizationId, user: { id: userId } },
      select: { id: true },
    });
  }

  async findOne(id: string, organizationId: string) {
    const employee = await this.prisma.employee.findFirst({
      where: { id, organizationId },
      include: {
        department: true,
        user: { select: { email: true, role: true, isActive: true } },
      },
    });
    if (!employee) throw new NotFoundException('Employee not found');
    return employee;
  }

  async create(organizationId: string, dto: CreateEmployeeDto) {
    this.assertKioskAssignmentAllowed(dto.attendanceMode);

    return this.createEmployeeRecord(organizationId, dto);
  }

  async onboard(organizationId: string, dto: OnboardEmployeeDto) {
    if (dto.attendanceMode === AttendanceMode.KIOSK && !dto.faceImageBase64) {
      throw new BadRequestException(
        'Face registration is required before an employee can be onboarded with kiosk attendance.',
      );
    }

    const { faceImageBase64, ...createDto } = dto;
    const initialAttendanceMode =
      dto.attendanceMode === AttendanceMode.KIOSK
        ? AttendanceMode.IP_WHITELIST
        : dto.attendanceMode;

    const employee = await this.createEmployeeRecord(organizationId, {
      ...createDto,
      attendanceMode: initialAttendanceMode,
    });

    if (dto.attendanceMode !== AttendanceMode.KIOSK || !faceImageBase64) {
      return employee;
    }

    try {
      const encoding = await this.faceService.register(employee.id, faceImageBase64);
      return this.prisma.employee.update({
        where: { id: employee.id },
        data: {
          faceEncoding: encoding,
          attendanceMode: AttendanceMode.KIOSK,
        },
      });
    } catch (error) {
      await this.prisma.$transaction(async (tx) => {
        await tx.user.deleteMany({ where: { employeeId: employee.id } });
        await tx.employee.delete({ where: { id: employee.id } });
      });
      throw error;
    }
  }

  async update(id: string, organizationId: string, dto: UpdateEmployeeDto) {
    const employee = await this.findOne(id, organizationId);
    this.assertKioskAssignmentAllowed(dto.attendanceMode, employee.faceEncoding);

    await this.assertNoDuplicateIdentifiers(
      organizationId,
      {
        aadharNumber: dto.aadharNumber,
        panNumber: dto.panNumber,
        pfNumber: dto.pfNumber,
        esiNumber: dto.esiNumber,
        bankAccountNo: dto.bankAccountNo,
      },
      id,
    );

    const { joiningDate, probationEndDate, dateOfBirth, ...rest } = dto;
    return this.prisma.employee.update({
      where: { id },
      data: {
        ...rest,
        ...(joiningDate ? { joiningDate: new Date(joiningDate) } : {}),
        ...(probationEndDate ? { probationEndDate: new Date(probationEndDate) } : {}),
        ...(dateOfBirth ? { dateOfBirth: new Date(dateOfBirth) } : {}),
      },
    });
  }

  async registerFace(id: string, organizationId: string, imageBase64: string) {
    await this.findOne(id, organizationId);
    const encoding = await this.faceService.register(id, imageBase64);
    await this.prisma.employee.update({
      where: { id },
      data: { faceEncoding: encoding },
    });
    return { success: true, message: 'Face registered successfully' };
  }

  async deleteFace(id: string, organizationId: string) {
    await this.findOne(id, organizationId);
    await this.prisma.employee.update({
      where: { id },
      data: { faceEncoding: null },
    });
    return { success: true, message: 'Face removed successfully' };
  }

  async setRole(
    id: string,
    organizationId: string,
    actorRole: Role,
    dto: SetEmployeeRoleDto,
  ) {
    const employee = await this.prisma.employee.findFirst({
      where: { id, organizationId },
      include: { user: true },
    });
    if (!employee) throw new NotFoundException('Employee not found');
    if (!employee.user)
      throw new NotFoundException(
        'Employee does not have a linked user account',
      );

    this.assertRoleChangeAllowed(actorRole, dto.role);

    const updatedUser = await this.prisma.user.update({
      where: { id: employee.user.id },
      data: { role: dto.role },
      select: {
        id: true,
        email: true,
        role: true,
        employeeId: true,
        organizationId: true,
        isActive: true,
      },
    });

    return updatedUser;
  }

  async getOrgTree(organizationId: string) {
    const employees = await this.prisma.employee.findMany({
      where: { organizationId, status: 'ACTIVE' },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        employeeCode: true,
        managerId: true,
        department: { select: { name: true } },
        user: { select: { role: true } },
      },
    });

    const map = new Map<string, any>();
    employees.forEach((e) => map.set(e.id, { ...e, reports: [] }));

    const roots: any[] = [];
    employees.forEach((e) => {
      if (e.managerId && map.has(e.managerId)) {
        map.get(e.managerId).reports.push(map.get(e.id));
      } else {
        roots.push(map.get(e.id));
      }
    });

    return roots;
  }

  async getDirectReports(employeeId: string, organizationId: string) {
    const employee = await this.prisma.employee.findFirst({
      where: { id: employeeId, organizationId },
    });
    if (!employee) throw new NotFoundException('Employee not found');

    return this.prisma.employee.findMany({
      where: { organizationId, managerId: employeeId },
      include: {
        department: { select: { name: true } },
        user: { select: { role: true } },
      },
    });
  }

  private assertRoleChangeAllowed(actorRole: Role, targetRole: Role) {
    if (actorRole === Role.SUPER_ADMIN) {
      return;
    }

    if (actorRole === Role.HR_ADMIN) {
      const hrAdminAssignableRoles: Role[] = [
        Role.HR_MANAGER,
        Role.DEPT_HEAD,
        Role.EMPLOYEE,
      ];
      if (hrAdminAssignableRoles.includes(targetRole)) {
        return;
      }
      throw new ForbiddenException(
        'HR admins can assign only HR_MANAGER, DEPT_HEAD, or EMPLOYEE roles',
      );
    }

    throw new ForbiddenException('You are not allowed to assign roles');
  }

  private async assertNoDuplicateIdentifiers(
    organizationId: string,
    fields: { aadharNumber?: string; panNumber?: string; pfNumber?: string; esiNumber?: string; bankAccountNo?: string },
    excludeEmployeeId?: string,
  ) {
    const checks: Array<{ label: string; field: string; value: string }> = [];
    if (fields.aadharNumber) checks.push({ label: 'Aadhaar number', field: 'aadharNumber', value: fields.aadharNumber });
    if (fields.panNumber) checks.push({ label: 'PAN number', field: 'panNumber', value: fields.panNumber });
    if (fields.pfNumber) checks.push({ label: 'PF number', field: 'pfNumber', value: fields.pfNumber });
    if (fields.esiNumber) checks.push({ label: 'ESI number', field: 'esiNumber', value: fields.esiNumber });
    if (fields.bankAccountNo) checks.push({ label: 'Bank account number', field: 'bankAccountNo', value: fields.bankAccountNo });

    for (const check of checks) {
      const conflict = await this.prisma.employee.findFirst({
        where: {
          organizationId,
          [check.field]: check.value,
          ...(excludeEmployeeId ? { id: { not: excludeEmployeeId } } : {}),
        },
        select: { employeeCode: true, firstName: true, lastName: true },
      });
      if (conflict) {
        throw new ConflictException(
          `${check.label} '${check.value}' is already assigned to ${conflict.firstName} ${conflict.lastName} (${conflict.employeeCode})`,
        );
      }
    }
  }

  private async createEmployeeRecord(
    organizationId: string,
    dto: CreateEmployeeDto,
  ) {
    const { password, ...employeeData } = dto;

    const existing = await this.prisma.employee.findUnique({
      where: {
        organizationId_employeeCode: {
          organizationId,
          employeeCode: dto.employeeCode,
        },
      },
    });
    if (existing) {
      throw new ConflictException(
        `Employee code '${dto.employeeCode}' already exists`,
      );
    }

    await this.assertNoDuplicateIdentifiers(organizationId, {
      aadharNumber: dto.aadharNumber,
      panNumber: dto.panNumber,
      pfNumber: dto.pfNumber,
      esiNumber: dto.esiNumber,
      bankAccountNo: dto.bankAccountNo,
    });

    const passwordHash = await bcrypt.hash(password, 10);

    return this.prisma.$transaction(async (tx) => {
      const { probationEndDate, ...restEmployeeData } = employeeData;
      const employee = await tx.employee.create({
        data: {
          ...restEmployeeData,
          organizationId,
          joiningDate: new Date(dto.joiningDate),
          ...(probationEndDate
            ? { probationEndDate: new Date(probationEndDate) }
            : {}),
        },
      });
      await tx.user.create({
        data: {
          organizationId,
          email: dto.email ?? `${dto.employeeCode.toLowerCase()}@internal`,
          passwordHash,
          role: Role.EMPLOYEE,
          employeeId: employee.id,
        },
      });
      return employee;
    });
  }

  async getOffboardingContext(id: string, organizationId: string) {
    const employee = await this.findOne(id, organizationId);

    const [directReports, eligibleManagers, latestSeparation] = await Promise.all([
      this.prisma.employee.findMany({
        where: { organizationId, managerId: id },
        select: {
          id: true,
          employeeCode: true,
          firstName: true,
          lastName: true,
          status: true,
          department: { select: { name: true } },
        },
        orderBy: { firstName: 'asc' },
      }),
      this.prisma.employee.findMany({
        where: {
          organizationId,
          id: { not: id },
          status: EmployeeStatus.ACTIVE,
        },
        select: {
          id: true,
          employeeCode: true,
          firstName: true,
          lastName: true,
          department: { select: { name: true } },
        },
        orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
      }),
      this.prisma.employeeSeparation.findFirst({
        where: { organizationId, employeeId: id },
        orderBy: { createdAt: 'desc' },
        include: {
          reassignReportsTo: {
            select: {
              id: true,
              employeeCode: true,
              firstName: true,
              lastName: true,
            },
          },
          initiatedByUser: {
            select: {
              id: true,
              email: true,
            },
          },
        },
      }),
    ]);

    const settlementPreview = await this.buildSettlementPreview(
      employee.id,
      organizationId,
      latestSeparation?.effectiveDate ?? new Date(),
    );

    return {
      employee,
      directReports,
      eligibleManagers,
      latestSeparation,
      settlementPreview,
    };
  }

  async listSeparations(
    organizationId: string,
    type?: SeparationType,
    settlementStatus?: SettlementStatus,
  ) {
    return this.prisma.employeeSeparation.findMany({
      where: {
        organizationId,
        ...(type ? { type } : {}),
        ...(settlementStatus ? { settlementStatus } : {}),
      },
      include: {
        employee: {
          select: {
            id: true,
            employeeCode: true,
            firstName: true,
            lastName: true,
            status: true,
            department: { select: { name: true } },
          },
        },
        reassignReportsTo: {
          select: {
            id: true,
            employeeCode: true,
            firstName: true,
            lastName: true,
          },
        },
        initiatedByUser: {
          select: {
            id: true,
            email: true,
          },
        },
        reinstatedByUser: {
          select: {
            id: true,
            email: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async offboard(
    id: string,
    organizationId: string,
    actorUserId: string,
    dto: OffboardEmployeeDto,
  ) {
    const employee = await this.prisma.employee.findFirst({
      where: { id, organizationId },
      include: { user: true },
    });
    if (!employee) {
      throw new NotFoundException('Employee not found');
    }

    if (!dto.reason.trim()) {
      throw new BadRequestException('Offboarding reason is required.');
    }

    if (dto.accessRevoked === false) {
      throw new BadRequestException(
        'Employee access must be revoked during offboarding.',
      );
    }

    if (
      dto.lastWorkingDate &&
      new Date(dto.lastWorkingDate) < new Date(dto.effectiveDate)
    ) {
      throw new BadRequestException(
        'Last working date cannot be earlier than the effective date.',
      );
    }

    const directReports = await this.prisma.employee.findMany({
      where: { organizationId, managerId: id },
      select: { id: true },
    });

    if (directReports.length > 0 && !dto.reassignReportsToEmployeeId) {
      throw new BadRequestException(
        'Reassign direct reports before completing offboarding.',
      );
    }

    if (dto.reassignReportsToEmployeeId) {
      await this.assertValidReassignmentTarget(
        organizationId,
        id,
        dto.reassignReportsToEmployeeId,
      );
    }

    const targetStatus = this.mapSeparationTypeToEmployeeStatus(dto.type);
    const settlementStatus = dto.settlementStatus ?? SettlementStatus.PENDING;

    return this.prisma.$transaction(async (tx) => {
      if (dto.reassignReportsToEmployeeId && directReports.length > 0) {
        await tx.employee.updateMany({
          where: { organizationId, managerId: id },
          data: { managerId: dto.reassignReportsToEmployeeId },
        });
      }

      if (employee.user) {
        await tx.user.update({
          where: { id: employee.user.id },
          data: {
            isActive: false,
            refreshToken: null,
          },
        });
      }

      const latestSeparation = await tx.employeeSeparation.findFirst({
        where: { organizationId, employeeId: id },
        orderBy: { createdAt: 'desc' },
      });

      const separationData = {
        organizationId,
        employeeId: id,
        type: dto.type,
        effectiveDate: new Date(dto.effectiveDate),
        lastWorkingDate: dto.lastWorkingDate
          ? new Date(dto.lastWorkingDate)
          : null,
        reason: dto.reason.trim(),
        clearanceNotes: dto.clearanceNotes?.trim() || null,
        settlementStatus,
        settlementNotes: dto.settlementNotes?.trim() || null,
        accessRevoked: true,
        assetsReturned: dto.assetsReturned ?? false,
        knowledgeTransferNotes: dto.knowledgeTransferNotes?.trim() || null,
        reassignReportsToEmployeeId: dto.reassignReportsToEmployeeId ?? null,
        initiatedByUserId: actorUserId,
        completedAt: new Date(),
      };

      const shouldUpdateLatestSeparation =
        (employee.status === EmployeeStatus.RESIGNED ||
          employee.status === EmployeeStatus.TERMINATED) &&
        !!latestSeparation;

      const separation = shouldUpdateLatestSeparation
        ? await tx.employeeSeparation.update({
            where: { id: latestSeparation.id },
            data: separationData,
            include: {
              reassignReportsTo: {
                select: {
                  id: true,
                  employeeCode: true,
                  firstName: true,
                  lastName: true,
                },
              },
            },
          })
        : await tx.employeeSeparation.create({
            data: separationData,
            include: {
              reassignReportsTo: {
                select: {
                  id: true,
                  employeeCode: true,
                  firstName: true,
                  lastName: true,
                },
              },
            },
          });

      const updatedEmployee = await tx.employee.update({
        where: { id },
        data: { status: targetStatus },
        include: {
          department: { select: { name: true, code: true } },
          user: { select: { email: true, role: true, isActive: true } },
        },
      });

      return {
        employee: updatedEmployee,
        separation,
      };
    });
  }

  async reinstate(
    id: string,
    organizationId: string,
    actorUserId: string,
    dto: ReinstateEmployeeDto,
  ) {
    if (!dto.reason.trim()) {
      throw new BadRequestException('Reinstatement reason is required.');
    }

    const employee = await this.prisma.employee.findFirst({
      where: { id, organizationId },
      include: { user: true },
    });
    if (!employee) {
      throw new NotFoundException('Employee not found');
    }

    if (
      employee.status !== EmployeeStatus.RESIGNED &&
      employee.status !== EmployeeStatus.TERMINATED
    ) {
      throw new BadRequestException(
        'Only resigned or terminated employees can be reinstated.',
      );
    }

    const latestSeparation = await this.prisma.employeeSeparation.findFirst({
      where: { organizationId, employeeId: id },
      orderBy: { createdAt: 'desc' },
    });
    if (!latestSeparation) {
      throw new BadRequestException(
        'No separation record found for this employee.',
      );
    }
    if (latestSeparation.reinstatedAt) {
      throw new BadRequestException(
        'This separation record has already been reinstated.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      if (employee.user) {
        await tx.user.update({
          where: { id: employee.user.id },
          data: {
            isActive: true,
            refreshToken: null,
          },
        });
      }

      await tx.employeeSeparation.update({
        where: { id: latestSeparation.id },
        data: {
          reinstatedAt: dto.effectiveDate ? new Date(dto.effectiveDate) : new Date(),
          reinstatementReason: dto.reason.trim(),
          reinstatedByUserId: actorUserId,
        },
      });

      return tx.employee.update({
        where: { id },
        data: { status: EmployeeStatus.ACTIVE },
        include: {
          department: { select: { name: true, code: true } },
          user: { select: { email: true, role: true, isActive: true } },
          separations: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            include: {
              reassignReportsTo: {
                select: {
                  id: true,
                  employeeCode: true,
                  firstName: true,
                  lastName: true,
                },
              },
              reinstatedByUser: {
                select: {
                  id: true,
                  email: true,
                },
              },
            },
          },
        },
      });
    });
  }

  async updateStatus(
    id: string,
    organizationId: string,
    dto: UpdateEmployeeStatusDto,
  ) {
    const employee = await this.prisma.employee.findFirst({
      where: { id, organizationId },
      include: { user: true },
    });
    if (!employee) {
      throw new NotFoundException('Employee not found');
    }

    if (
      dto.status === EmployeeStatus.TERMINATED ||
      dto.status === EmployeeStatus.RESIGNED
    ) {
      throw new BadRequestException(
        'Use the dedicated offboarding flow for resigned or terminated employees.',
      );
    }

    if (
      employee.status === EmployeeStatus.TERMINATED ||
      employee.status === EmployeeStatus.RESIGNED
    ) {
      throw new BadRequestException(
        'This employee is already offboarded. Use a dedicated reinstatement flow before changing operational status.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      if (employee.user) {
        await tx.user.update({
          where: { id: employee.user.id },
          data: {
            isActive: dto.status === EmployeeStatus.ACTIVE,
          },
        });
      }

      return tx.employee.update({
        where: { id },
        data: { status: dto.status },
        include: {
          department: { select: { name: true, code: true } },
          user: { select: { email: true, role: true, isActive: true } },
        },
      });
    });
  }

  private async assertValidReassignmentTarget(
    organizationId: string,
    employeeId: string,
    reassignReportsToEmployeeId: string,
  ) {
    if (reassignReportsToEmployeeId === employeeId) {
      throw new BadRequestException(
        'Direct reports cannot be reassigned to the same employee being offboarded.',
      );
    }

    const reassignmentTarget = await this.prisma.employee.findFirst({
      where: {
        id: reassignReportsToEmployeeId,
        organizationId,
        status: EmployeeStatus.ACTIVE,
      },
      select: { id: true },
    });
    if (!reassignmentTarget) {
      throw new BadRequestException(
        'Reassignment target must be an active employee in the same organization.',
      );
    }
  }

  private mapSeparationTypeToEmployeeStatus(type: SeparationType) {
    return type === SeparationType.RESIGNED
      ? EmployeeStatus.RESIGNED
      : EmployeeStatus.TERMINATED;
  }

  private async buildSettlementPreview(
    employeeId: string,
    organizationId: string,
    effectiveDate: Date,
  ) {
    const year = effectiveDate.getFullYear();
    const finalPayrollMonth = effectiveDate.getMonth() + 1;

    const [salary, balances, leaveTypes, pendingAdvances] = await Promise.all([
      this.prisma.employeeSalary.findUnique({
        where: { employeeId },
        select: {
          basicSalary: true,
          grossSalary: true,
        },
      }),
      this.prisma.leaveBalance.findMany({
        where: { employeeId, organizationId, year },
        select: {
          remaining: true,
          leaveTypeId: true,
        },
      }),
      this.prisma.leaveType.findMany({
        where: { organizationId },
        select: {
          id: true,
          name: true,
          code: true,
          encashmentRate: true,
        },
      }),
      this.prisma.salaryAdvance.findMany({
        where: {
          employeeId,
          organizationId,
          status: 'APPROVED',
        },
        select: {
          amount: true,
          deductedMonths: true,
          totalMonths: true,
        },
      }),
    ]);

    const leaveTypeMap = new Map(leaveTypes.map((type) => [type.id, type]));
    const leaveEncashments = balances
      .map((balance) => {
        const leaveType = leaveTypeMap.get(balance.leaveTypeId);
        const amountPaise =
          balance.remaining > 0 && leaveType?.encashmentRate
            ? balance.remaining * leaveType.encashmentRate
            : 0;
        return {
          leaveTypeId: balance.leaveTypeId,
          leaveTypeName: leaveType?.name ?? leaveType?.code ?? balance.leaveTypeId,
          remainingDays: balance.remaining,
          amountPaise,
        };
      })
      .filter((entry) => entry.remainingDays > 0 || entry.amountPaise > 0);

    const totalLeaveEncashmentPaise = leaveEncashments.reduce(
      (sum, entry) => sum + entry.amountPaise,
      0,
    );
    const pendingAdvanceRecoveryPaise = pendingAdvances.reduce((sum, advance) => {
      const perMonth = Math.floor(advance.amount / advance.totalMonths);
      const remainingMonths = Math.max(
        0,
        advance.totalMonths - advance.deductedMonths,
      );
      return sum + perMonth * remainingMonths;
    }, 0);

    return {
      salary: salary
        ? {
            basicSalaryPaise: salary.basicSalary,
            grossSalaryPaise: salary.grossSalary,
          }
        : null,
      finalPayrollMonth,
      finalPayrollYear: year,
      leaveEncashments,
      totalLeaveEncashmentPaise,
      pendingAdvanceRecoveryPaise,
      projectedSettlementPaise:
        totalLeaveEncashmentPaise - pendingAdvanceRecoveryPaise,
    };
  }

  private assertKioskAssignmentAllowed(
    attendanceMode?: AttendanceMode,
    faceEncoding?: string | null,
  ) {
    if (attendanceMode !== AttendanceMode.KIOSK) {
      return;
    }

    if (!faceEncoding) {
      throw new BadRequestException(
        'Kiosk attendance can be assigned only after face registration. Register the employee face first, then switch attendance mode to KIOSK.',
      );
    }
  }
}
