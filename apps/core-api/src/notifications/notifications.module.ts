import { Module } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { InAppService } from './in-app.service';
import { NotificationsController } from './notifications.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [NotificationsController],
  providers: [NotificationsService, InAppService],
  exports: [NotificationsService, InAppService],
})
export class NotificationsModule {}
