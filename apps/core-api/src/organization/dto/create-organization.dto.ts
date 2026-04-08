import { IsEnum, IsObject, IsOptional, IsString } from 'class-validator';
import { AttendanceMode } from '@prisma/client';

export class CreateOrganizationDto {
  @IsString()
  name: string;

  @IsOptional()
  @IsString()
  slug?: string;

  @IsOptional()
  @IsString()
  state?: string;

  @IsOptional()
  @IsString()
  timezone?: string;

  @IsOptional()
  @IsEnum(AttendanceMode)
  defaultAttendanceMode?: AttendanceMode;

  @IsOptional()
  @IsObject()
  featureFlags?: Record<string, boolean>;
}
