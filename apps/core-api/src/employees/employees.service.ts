import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEmployeeDto } from './dto/create-employee.dto';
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
      include: { department: { select: { name: true, code: true } } },
      orderBy: { firstName: 'asc' },
    });
  }

  async findOne(id: string, organizationId: string) {
    const employee = await this.prisma.employee.findFirst({
      where: { id, organizationId },
      include: { department: true, user: { select: { email: true, role: true, isActive: true } } },
    });
    if (!employee) throw new NotFoundException('Employee not found');
    return employee;
  }

  async create(organizationId: string, dto: CreateEmployeeDto) {
    const { password, ...employeeData } = dto;

    const existing = await this.prisma.employee.findUnique({
      where: { organizationId_employeeCode: { organizationId, employeeCode: dto.employeeCode } },
    });
    if (existing) throw new ConflictException(`Employee code '${dto.employeeCode}' already exists`);

    const passwordHash = await bcrypt.hash(password, 10);

    return this.prisma.$transaction(async (tx) => {
      const employee = await tx.employee.create({
        data: { ...employeeData, organizationId, joiningDate: new Date(dto.joiningDate) },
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
    const { joiningDate, ...rest } = dto;
    return this.prisma.employee.update({
      where: { id },
      data: { ...rest, ...(joiningDate ? { joiningDate: new Date(joiningDate) } : {}) },
    });
  }

  async registerFace(id: string, organizationId: string, imageBase64: string) {
    await this.findOne(id, organizationId);
    const encoding = await this.faceService.register(id, imageBase64);
    await this.prisma.employee.update({ where: { id }, data: { faceEncoding: encoding } });
    return { success: true, message: 'Face registered successfully' };
  }
}
