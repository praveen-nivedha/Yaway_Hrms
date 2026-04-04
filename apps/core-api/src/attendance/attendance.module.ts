import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ConfigModule } from '@nestjs/config';
import { AttendanceController } from './attendance.controller';
import { AttendanceService } from './attendance.service';
import { AttendanceVerificationService } from './attendance-verification.service';

@Module({
  imports: [HttpModule, ConfigModule],
  controllers: [AttendanceController],
  providers: [AttendanceService, AttendanceVerificationService],
  exports: [AttendanceService, AttendanceVerificationService],
})
export class AttendanceModule {}
