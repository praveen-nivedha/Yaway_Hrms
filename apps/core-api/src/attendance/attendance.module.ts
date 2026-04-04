import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AttendanceController } from './attendance.controller';
import { AttendanceService } from './attendance.service';
import { AttendanceVerificationService } from './attendance-verification.service';
import { FaceModule } from '../face/face.module';

@Module({
  imports: [ConfigModule, FaceModule],
  controllers: [AttendanceController],
  providers: [AttendanceService, AttendanceVerificationService],
  exports: [AttendanceService, AttendanceVerificationService],
})
export class AttendanceModule {}
