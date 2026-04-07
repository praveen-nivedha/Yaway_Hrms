import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { SetEmployeeRoleDto } from './dto/set-employee-role.dto';
import { UpdateEmployeeDto } from './dto/update-employee.dto';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { FaceService } from '../face/face.service';

@Injectable()
export class EmployeesService {
  constructor(
    private prisma: PrismaService,
    private faceService: FaceService,
  ) {}

  async findAll(organizationId: string, departmentId?: string) {
    return this.prisma.employee.findMany({
      where: { organizationId, ...(departmentId ? { departmentId } : {}) },
      include: {
        department: { select: { name: true, code: true } },
        user: { select: { email: true, role: true, isActive: true } },
      },
      orderBy: { firstName: 'asc' },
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
    const { password, ...employeeData } = dto;

    const existing = await this.prisma.employee.findUnique({
      where: {
        organizationId_employeeCode: {
          organizationId,
          employeeCode: dto.employeeCode,
        },
      },
    });
    if (existing)
      throw new ConflictException(
        `Employee code '${dto.employeeCode}' already exists`,
      );

    const passwordHash = await bcrypt.hash(password, 10);

    return this.prisma.$transaction(async (tx) => {
      const { probationEndDate, ...restEmployeeData } = employeeData;
      const employee = await tx.employee.create({
        data: {
          ...restEmployeeData,
          organizationId,
          joiningDate: new Date(dto.joiningDate),
          ...(probationEndDate ? { probationEndDate: new Date(probationEndDate) } : {}),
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

  async update(id: string, organizationId: string, dto: UpdateEmployeeDto) {
    await this.findOne(id, organizationId);
    const { joiningDate, probationEndDate, ...rest } = dto;
    return this.prisma.employee.update({
      where: { id },
      data: {
        ...rest,
        ...(joiningDate ? { joiningDate: new Date(joiningDate) } : {}),
        ...(probationEndDate ? { probationEndDate: new Date(probationEndDate) } : {}),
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
}
