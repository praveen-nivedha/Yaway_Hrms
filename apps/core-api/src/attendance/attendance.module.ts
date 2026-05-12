import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AttendanceController } from './attendance.controller';
import { AttendanceKioskController } from './attendance-kiosk.controller';
import { AttendanceService } from './attendance.service';
import { AttendanceVerificationService } from './attendance-verification.service';
import { AttendanceSchedulerService } from './attendance-scheduler.service';
import { FaceModule } from '../face/face.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [ConfigModule, FaceModule, NotificationsModule],
  controllers: [AttendanceController, AttendanceKioskController],
  providers: [AttendanceService, AttendanceVerificationService, AttendanceSchedulerService],
  exports: [AttendanceService, AttendanceVerificationService],
})
export class AttendanceModule {}
