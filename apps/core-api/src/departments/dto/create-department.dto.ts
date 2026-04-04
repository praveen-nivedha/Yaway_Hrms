import { IsString, IsOptional, IsEnum } from 'class-validator';
import { AttendanceMode } from '@prisma/client';

export class CreateDepartmentDto {
  @IsString()
  name: string;

  @IsString()
  code: string;

  @IsOptional()
  @IsEnum(AttendanceMode)
  defaultAttendanceMode?: AttendanceMode;
}
