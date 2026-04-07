import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';
import IORedis from 'ioredis';
import { ConfigService } from '@nestjs/config';
import { NotificationStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class NotificationsService {
  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {}

  async publish(
    organizationId: string,
    employeeId: string | null,
    event: string,
    channel: 'EMAIL' | 'WHATSAPP',
    recipient: { email?: string; phone?: string; name: string },
    data: Record<string, any>,
  ) {
    const log = await this.prisma.notificationLog.create({
      data: {
        organizationId,
        employeeId,
        event,
        channel,
        status: NotificationStatus.QUEUED,
      },
    });

    const connection = new IORedis(
      this.config.get<string>('REDIS_URL', 'redis://localhost:6379'),
      {
        lazyConnect: true,
        maxRetriesPerRequest: null,
        enableOfflineQueue: false,
      },
    );
    connection.on('error', () => {});

    const queue = new Queue('notifications', { connection });
    queue.on('error', () => {});

    try {
      await queue.add(event, {
        event,
        channel,
        recipient,
        data,
        notificationLogId: log.id,
      });
    } finally {
      await queue.close().catch(() => {});
      await connection.quit().catch(() => {});
    }

    return log;
  }

  async updateLog(id: string, status: 'SENT' | 'FAILED', error?: string) {
    return this.prisma.notificationLog.update({
      where: { id },
      data: {
        status: status as NotificationStatus,
        error,
        sentAt: status === 'SENT' ? new Date() : undefined,
      },
    });
  }

  getLogs(organizationId: string) {
    return this.prisma.notificationLog.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }
}
