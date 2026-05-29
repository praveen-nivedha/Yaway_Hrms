import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateDepartmentDto } from './dto/create-department.dto';
import { UpdateDepartmentDto } from './dto/update-department.dto';
import { Role } from '@prisma/client';

@Injectable()
export class DepartmentsService {
  constructor(private prisma: PrismaService) {}

  async findAll(organizationId: string) {
    const departments = await this.prisma.department.findMany({
      where: { organizationId },
      orderBy: { name: 'asc' },
    });

    const headIds = departments.map((d) => d.headEmployeeId).filter(Boolean) as string[];
    const headMap = new Map<string, { id: string; firstName: string; lastName: string; employeeCode: string }>();

    if (headIds.length > 0) {
      const heads = await this.prisma.employee.findMany({
        where: { id: { in: headIds } },
        select: { id: true, firstName: true, lastName: true, employeeCode: true },
      });
      heads.forEach((h) => headMap.set(h.id, h));
    }

    return departments.map((d) => ({
      ...d,
      headEmployee: d.headEmployeeId ? (headMap.get(d.headEmployeeId) ?? null) : null,
    }));
  }

  async findOne(id: string, organizationId: string) {
    const dept = await this.prisma.department.findFirst({
      where: { id, organizationId },
    });
    if (!dept) throw new NotFoundException('Department not found');
    return dept;
  }

  async create(organizationId: string, dto: CreateDepartmentDto) {
    const existing = await this.prisma.department.findUnique({
      where: { organizationId_code: { organizationId, code: dto.code } },
    });
    if (existing)
      throw new ConflictException(
        `Department code '${dto.code}' already exists`,
      );
    return this.prisma.department.create({ data: { ...dto, organizationId } });
  }

  async update(id: string, organizationId: string, dto: UpdateDepartmentDto) {
    await this.findOne(id, organizationId);
    if (dto.headEmployeeId) {
      const headEmployee = await this.prisma.employee.findFirst({
        where: { id: dto.headEmployeeId, organizationId, departmentId: id },
        select: { id: true, user: { select: { id: true, role: true } } },
      });
      if (!headEmployee) {
        throw new NotFoundException(
          'Department head must be an employee in this department',
        );
      }

      if (headEmployee.user?.role === Role.EMPLOYEE) {
        await this.prisma.user.update({
          where: { id: headEmployee.user.id },
          data: { role: Role.DEPT_HEAD },
        });
      }
    }

    return this.prisma.department.update({ where: { id }, data: dto });
  }

  async remove(id: string, organizationId: string) {
    await this.findOne(id, organizationId);
    return this.prisma.department.delete({ where: { id } });
  }
}
