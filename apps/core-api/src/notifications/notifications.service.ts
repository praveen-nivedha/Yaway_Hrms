import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Queue } from 'bullmq';
import IORedis from 'ioredis';
import { ConfigService } from '@nestjs/config';
import { NotificationStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class NotificationsService implements OnModuleInit, OnModuleDestroy {
  private connection: IORedis;
  private queue: Queue;

  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {}

  onModuleInit() {
    this.connection = new IORedis(
      this.config.get<string>('REDIS_URL', 'redis://localhost:6379'),
      { maxRetriesPerRequest: null },
    );
    this.connection.on('error', () => {});
    this.queue = new Queue('notifications', { connection: this.connection });
    this.queue.on('error', () => {});
  }

  async onModuleDestroy() {
    await this.queue.close().catch(() => {});
    await this.connection.quit().catch(() => {});
  }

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

    await this.queue
      .add(event, {
        event,
        channel,
        recipient,
        data,
        notificationLogId: log.id,
      })
      .catch(() => {});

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
