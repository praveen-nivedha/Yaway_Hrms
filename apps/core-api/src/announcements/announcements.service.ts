import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateAnnouncementDto } from './dto/create-announcement.dto';
import { EmployeeStatus, Prisma } from '@prisma/client';

@Injectable()
export class AnnouncementsService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  async findAll(organizationId: string, userId: string, isAdmin = false) {
    const now = new Date();
    const where: Prisma.AnnouncementWhereInput = {
      organizationId,
      publishedAt: { lte: now },
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    };

    if (!isAdmin) {
      const employee = await this.prisma.employee.findFirst({
        where: { organizationId, user: { id: userId } },
        select: { departmentId: true },
      });
      const deptId = employee?.departmentId;
      where.AND = [
        {
          OR: [
            { departmentId: null },
            ...(deptId ? [{ departmentId: deptId }] : []),
          ],
        },
      ];
    }

    return this.prisma.announcement.findMany({
      where,
      orderBy: [{ priority: 'desc' }, { publishedAt: 'desc' }],
    });
  }

  async create(
    organizationId: string,
    userId: string,
    dto: CreateAnnouncementDto,
  ) {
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
        this.notifications
          .publish(
            organizationId,
            emp.id,
            'ANNOUNCEMENT_PUBLISHED',
            'EMAIL',
            { email: emp.user.email, name: `${emp.firstName} ${emp.lastName}` },
            { title: announcement.title, body: announcement.body },
          )
          .catch(() => {});
      }
    }

    return announcement;
  }

  async expire(id: string, organizationId: string) {
    const a = await this.prisma.announcement.findFirst({
      where: { id, organizationId },
    });
    if (!a) throw new NotFoundException('Announcement not found');
    return this.prisma.announcement.update({
      where: { id },
      data: { expiresAt: new Date() },
    });
  }

  async markRead(announcementId: string, userId: string, organizationId: string) {
    const employee = await this.prisma.employee.findFirst({
      where: { organizationId, user: { id: userId } },
    });
    if (!employee) return { read: false };

    const announcement = await this.prisma.announcement.findFirst({
      where: { id: announcementId, organizationId },
    });
    if (!announcement) throw new NotFoundException('Announcement not found');

    await this.prisma.announcementRead.upsert({
      where: {
        announcementId_employeeId: {
          announcementId,
          employeeId: employee.id,
        },
      },
      update: {},
      create: { announcementId, employeeId: employee.id },
    });

    return { read: true };
  }

  async getReadCount(announcementId: string, organizationId: string) {
    const announcement = await this.prisma.announcement.findFirst({
      where: { id: announcementId, organizationId },
    });
    if (!announcement) throw new NotFoundException('Announcement not found');

    const count = await this.prisma.announcementRead.count({
      where: { announcementId },
    });
    return { announcementId, readCount: count };
  }

  async findAllWithReadCounts(organizationId: string, userId: string, isAdmin: boolean) {
    const announcements = await this.findAll(organizationId, userId, isAdmin);

    if (!isAdmin) {
      const employee = await this.prisma.employee.findFirst({
        where: { organizationId, user: { id: userId } },
        select: { id: true },
      });
      if (!employee) return announcements;
      const reads = await this.prisma.announcementRead.findMany({
        where: { announcementId: { in: (announcements as any[]).map((a: any) => a.id) }, employeeId: employee.id },
        select: { announcementId: true },
      });
      const readSet = new Set(reads.map((r) => r.announcementId));
      return (announcements as any[]).map((a: any) => ({ ...a, isRead: readSet.has(a.id) }));
    }

    const withCounts = await Promise.all(
      (announcements as any[]).map(async (a) => {
        const readCount = await this.prisma.announcementRead.count({
          where: { announcementId: a.id },
        });
        return { ...a, readCount };
      }),
    );
    return withCounts;
  }
}
