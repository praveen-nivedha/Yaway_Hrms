import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsObject, IsOptional, IsString } from 'class-validator';
import { AttendanceMode } from '@prisma/client';

export class CreateOrganizationDto {
  @ApiProperty({ example: 'Acme Corporation' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ example: 'acme-corporation' })
  @IsOptional()
  @IsString()
  slug?: string;

  @ApiPropertyOptional({ example: 'Maharashtra' })
  @IsOptional()
  @IsString()
  state?: string;

  @ApiPropertyOptional({ example: 'Asia/Kolkata' })
  @IsOptional()
  @IsString()
  timezone?: string;

  @ApiPropertyOptional({ example: AttendanceMode.IP_WHITELIST, enum: AttendanceMode })
  @IsOptional()
  @IsEnum(AttendanceMode)
  defaultAttendanceMode?: AttendanceMode;

  @ApiPropertyOptional({ example: { leaveManagement: true, payroll: false } })
  @IsOptional()
  @IsObject()
  featureFlags?: Record<string, boolean>;
}
