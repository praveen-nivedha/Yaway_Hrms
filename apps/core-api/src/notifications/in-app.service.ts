import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class InAppService {
  constructor(private prisma: PrismaService) {}

  async getInbox(userId: string, organizationId: string) {
    const employee = await this.prisma.employee.findFirst({
      where: { organizationId, user: { id: userId } },
    });
    if (!employee) return { notifications: [], unreadCount: 0 };

    const notifications = await this.prisma.inAppNotification.findMany({
      where: { organizationId, employeeId: employee.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    const unreadCount = notifications.filter((n) => !n.readAt).length;
    return { notifications, unreadCount };
  }

  async markRead(id: string, userId: string, organizationId: string) {
    const employee = await this.prisma.employee.findFirst({
      where: { organizationId, user: { id: userId } },
    });
    if (!employee) throw new NotFoundException('Employee not found');

    const notif = await this.prisma.inAppNotification.findFirst({
      where: { id, employeeId: employee.id },
    });
    if (!notif) throw new NotFoundException('Notification not found');

    return this.prisma.inAppNotification.update({
      where: { id },
      data: { readAt: new Date() },
    });
  }

  async markAllRead(userId: string, organizationId: string) {
    const employee = await this.prisma.employee.findFirst({
      where: { organizationId, user: { id: userId } },
    });
    if (!employee) return { updated: 0 };

    const result = await this.prisma.inAppNotification.updateMany({
      where: { employeeId: employee.id, readAt: null },
      data: { readAt: new Date() },
    });
    return { updated: result.count };
  }

  async publish(
    organizationId: string,
    employeeId: string,
    title: string,
    body: string,
    type: string,
  ) {
    return this.prisma.inAppNotification.create({
      data: { organizationId, employeeId, title, body, type },
    });
  }
}
