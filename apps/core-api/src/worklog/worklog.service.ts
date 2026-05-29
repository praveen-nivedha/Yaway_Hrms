import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateWorklogDto } from './dto/create-worklog.dto';
import { UpdateWorklogDto } from './dto/update-worklog.dto';
import { Prisma, WorklogStatus } from '@prisma/client';

@Injectable()
export class WorklogService {
  constructor(private prisma: PrismaService) {}

  private async resolveEmployee(userId: string, organizationId: string) {
    const emp = await this.prisma.employee.findFirst({
      where: { organizationId, user: { id: userId } },
    });
    if (!emp)
      throw new BadRequestException('No employee profile found for this user');
    return emp;
  }

  async create(userId: string, organizationId: string, dto: CreateWorklogDto) {
    const employee = await this.resolveEmployee(userId, organizationId);
    return this.prisma.worklogEntry.create({
      data: {
        organizationId,
        employeeId: employee.id,
        taskType: dto.taskType,
        title: dto.title,
        description: dto.description,
        date: new Date(dto.date),
        status: WorklogStatus.TODO,
        projectName: dto.projectName,
        billable: dto.billable ?? false,
        clientName: dto.clientName,
      },
    });
  }

  async findAll(
    userId: string,
    organizationId: string,
    role: string,
    date?: string,
    targetEmployeeId?: string,
  ) {
    const isHr = [
      'SUPER_ADMIN',
      'HR_ADMIN',
      'HR_MANAGER',
      'DEPT_HEAD',
    ].includes(role);
    let employeeId: string | undefined;

    if (isHr && targetEmployeeId) {
      employeeId = targetEmployeeId;
    } else if (!isHr) {
      const emp = await this.resolveEmployee(userId, organizationId);
      employeeId = emp.id;
    }

    const where: Prisma.WorklogEntryWhereInput = { organizationId };
    if (employeeId) where.employeeId = employeeId;
    if (date) where.date = new Date(date);

    return this.prisma.worklogEntry.findMany({
      where,
      include: {
        employee: { select: { id: true, firstName: true, lastName: true, employeeCode: true } },
      },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async update(
    id: string,
    userId: string,
    organizationId: string,
    dto: UpdateWorklogDto,
  ) {
    const entry = await this.prisma.worklogEntry.findFirst({
      where: { id, organizationId },
    });
    if (!entry) throw new NotFoundException('Worklog entry not found');
    return this.prisma.worklogEntry.update({
      where: { id },
      data: {
        ...(dto.taskType && { taskType: dto.taskType }),
        ...(dto.title && { title: dto.title }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.date && { date: new Date(dto.date) }),
        ...(dto.projectName !== undefined && { projectName: dto.projectName }),
        ...(dto.billable !== undefined && { billable: dto.billable }),
        ...(dto.clientName !== undefined && { clientName: dto.clientName }),
      },
    });
  }

  async start(id: string, organizationId: string) {
    const entry = await this.prisma.worklogEntry.findFirst({
      where: { id, organizationId },
    });
    if (!entry) throw new NotFoundException('Worklog entry not found');
    if (entry.status === WorklogStatus.DONE)
      throw new BadRequestException('Cannot start a completed entry');
    return this.prisma.worklogEntry.update({
      where: { id },
      data: { status: WorklogStatus.IN_PROGRESS, startTime: new Date() },
    });
  }

  async complete(id: string, organizationId: string) {
    const entry = await this.prisma.worklogEntry.findFirst({
      where: { id, organizationId },
    });
    if (!entry) throw new NotFoundException('Worklog entry not found');
    const endTime = new Date();
    const durationMinutes = entry.startTime
      ? Math.floor((endTime.getTime() - entry.startTime.getTime()) / 60000)
      : 0;
    return this.prisma.worklogEntry.update({
      where: { id },
      data: { status: WorklogStatus.DONE, endTime, durationMinutes },
    });
  }

  async remove(id: string, organizationId: string) {
    const entry = await this.prisma.worklogEntry.findFirst({
      where: { id, organizationId },
    });
    if (!entry) throw new NotFoundException('Worklog entry not found');
    return this.prisma.worklogEntry.delete({ where: { id } });
  }
}
