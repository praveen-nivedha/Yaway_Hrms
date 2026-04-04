import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateAnnouncementDto } from './dto/create-announcement.dto';
import { EmployeeStatus } from '@prisma/client';

@Injectable()
export class AnnouncementsService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  async findAll(organizationId: string, userDepartmentId?: string, isAdmin = false) {
    const now = new Date();
    const where: any = {
      organizationId,
      publishedAt: { lte: now },
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    };

    if (!isAdmin && userDepartmentId) {
      where.AND = [{ OR: [{ departmentId: null }, { departmentId: userDepartmentId }] }];
    }

    return this.prisma.announcement.findMany({
      where,
      orderBy: [{ priority: 'desc' }, { publishedAt: 'desc' }],
    });
  }

  async create(organizationId: string, userId: string, dto: CreateAnnouncementDto) {
    const announcement = await this.prisma.announcement.create({
      data: {
        organizationId,
        createdById: userId,
        title: dto.title,
        body: dto.body,
        priority: dto.priority,
        departmentId: dto.departmentId,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : undefined,
      },
    });

    // Fire-and-forget notifications to relevant employees
    const employees = await this.prisma.employee.findMany({
      where: {
        organizationId,
        status: EmployeeStatus.ACTIVE,
        ...(dto.departmentId ? { departmentId: dto.departmentId } : {}),
      },
      include: { user: { select: { email: true } } },
    });

    for (const emp of employees) {
      if (emp.user?.email) {
        this.notifications.publish(
          organizationId, emp.id, 'ANNOUNCEMENT_PUBLISHED', 'EMAIL',
          { email: emp.user.email, name: `${emp.firstName} ${emp.lastName}` },
          { title: announcement.title, body: announcement.body },
        ).catch(() => {});
      }
    }

    return announcement;
  }

  async expire(id: string, organizationId: string) {
    const a = await this.prisma.announcement.findFirst({ where: { id, organizationId } });
    if (!a) throw new NotFoundException('Announcement not found');
    return this.prisma.announcement.update({ where: { id }, data: { expiresAt: new Date() } });
  }
}
