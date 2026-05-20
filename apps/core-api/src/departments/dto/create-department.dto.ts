import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsEnum } from 'class-validator';
import { AttendanceMode } from '@prisma/client';

export class CreateDepartmentDto {
  @ApiProperty({ example: 'Engineering' })
  @IsString()
  name: string;

  @ApiProperty({ example: 'ENG' })
  @IsString()
  code: string;

  @ApiPropertyOptional({ example: AttendanceMode.IP_WHITELIST, enum: AttendanceMode })
  @IsOptional()
  @IsEnum(AttendanceMode)
  defaultAttendanceMode?: AttendanceMode;
}
