import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateShiftTypeDto } from './dto/create-shift-type.dto';
import { UpdateShiftTypeDto } from './dto/update-shift-type.dto';
import { CreateShiftAssignmentDto } from './dto/create-shift-assignment.dto';
import { UpdateShiftAssignmentDto } from './dto/update-shift-assignment.dto';

@Injectable()
export class ShiftsService {
  constructor(private prisma: PrismaService) {}

  async findAllTypes(organizationId: string) {
    return this.prisma.shiftType.findMany({
      where: { organizationId },
      orderBy: { name: 'asc' },
    });
  }

  async findOneType(id: string, organizationId: string) {
    const shift = await this.prisma.shiftType.findFirst({
      where: { id, organizationId },
    });
    if (!shift) throw new NotFoundException('Shift type not found');
    return shift;
  }

  async createType(organizationId: string, dto: CreateShiftTypeDto) {
    return this.prisma.shiftType.create({ data: { ...dto, organizationId } });
  }

  async updateType(
    id: string,
    organizationId: string,
    dto: UpdateShiftTypeDto,
  ) {
    await this.findOneType(id, organizationId);
    return this.prisma.shiftType.update({ where: { id }, data: dto });
  }

  async removeType(id: string, organizationId: string) {
    await this.findOneType(id, organizationId);
    return this.prisma.shiftType.delete({ where: { id } });
  }

  async findAllAssignments(organizationId: string) {
    return this.prisma.shiftAssignment.findMany({
      where: { organizationId },
      include: {
        shiftType: true,
        employee: { select: { id: true, firstName: true, lastName: true, employeeCode: true } },
      },
      orderBy: { effectiveFrom: 'desc' },
    });
  }

  async createAssignment(
    organizationId: string,
    dto: CreateShiftAssignmentDto,
  ) {
    if (!dto.employeeId && !dto.departmentId) {
      throw new BadRequestException(
        'Either employeeId or departmentId must be provided',
      );
    }
    await this.findOneType(dto.shiftTypeId, organizationId);
    return this.prisma.shiftAssignment.create({
      data: {
        organizationId,
        shiftTypeId: dto.shiftTypeId,
        employeeId: dto.employeeId ?? null,
        departmentId: dto.departmentId ?? null,
        effectiveFrom: new Date(dto.effectiveFrom),
        effectiveTo: dto.effectiveTo ? new Date(dto.effectiveTo) : null,
      },
      include: { shiftType: true },
    });
  }

  async updateAssignment(
    id: string,
    organizationId: string,
    dto: UpdateShiftAssignmentDto,
  ) {
    const existing = await this.prisma.shiftAssignment.findFirst({
      where: { id, organizationId },
    });
    if (!existing) throw new NotFoundException('Shift assignment not found');
    return this.prisma.shiftAssignment.update({
      where: { id },
      data: {
        ...(dto.shiftTypeId && { shiftTypeId: dto.shiftTypeId }),
        ...(dto.employeeId !== undefined && { employeeId: dto.employeeId }),
        ...(dto.departmentId !== undefined && {
          departmentId: dto.departmentId,
        }),
        ...(dto.effectiveFrom && {
          effectiveFrom: new Date(dto.effectiveFrom),
        }),
        ...(dto.effectiveTo !== undefined && {
          effectiveTo: dto.effectiveTo ? new Date(dto.effectiveTo) : null,
        }),
      },
      include: { shiftType: true },
    });
  }

  async removeAssignment(id: string, organizationId: string) {
    const existing = await this.prisma.shiftAssignment.findFirst({
      where: { id, organizationId },
    });
    if (!existing) throw new NotFoundException('Shift assignment not found');
    return this.prisma.shiftAssignment.delete({ where: { id } });
  }

  async getEmployeeShiftOnDate(
    employeeId: string,
    organizationId: string,
    date: string,
  ) {
    const targetDate = new Date(date);

    const employeeAssignment = await this.prisma.shiftAssignment.findFirst({
      where: {
        organizationId,
        employeeId,
        effectiveFrom: { lte: targetDate },
        OR: [{ effectiveTo: null }, { effectiveTo: { gte: targetDate } }],
      },
      include: { shiftType: true },
      orderBy: { effectiveFrom: 'desc' },
    });

    if (employeeAssignment) return employeeAssignment;

    const employee = await this.prisma.employee.findFirst({
      where: { id: employeeId, organizationId },
      select: { departmentId: true },
    });
    if (!employee) throw new NotFoundException('Employee not found');

    const deptAssignment = await this.prisma.shiftAssignment.findFirst({
      where: {
        organizationId,
        departmentId: employee.departmentId,
        effectiveFrom: { lte: targetDate },
        OR: [{ effectiveTo: null }, { effectiveTo: { gte: targetDate } }],
      },
      include: { shiftType: true },
      orderBy: { effectiveFrom: 'desc' },
    });

    if (!deptAssignment)
      throw new NotFoundException(
        'No shift assigned for this employee on that date',
      );
    return deptAssignment;
  }
}
