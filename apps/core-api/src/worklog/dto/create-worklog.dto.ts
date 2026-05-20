import { IsEnum, IsString, IsOptional, IsDateString, IsBoolean } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TaskType } from '@prisma/client';

export class CreateWorklogDto {
  @ApiProperty({ example: 'FEATURE', enum: TaskType })
  @IsEnum(TaskType)
  taskType: TaskType;

  @ApiProperty({ example: 'Implement user authentication module' })
  @IsString()
  title: string;

  @ApiPropertyOptional({ example: 'Added JWT-based login and refresh token flow' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: '2026-05-20' })
  @IsDateString()
  date: string;

  @ApiPropertyOptional({ example: 'HRMS Portal' })
  @IsOptional()
  @IsString()
  projectName?: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  billable?: boolean;

  @ApiPropertyOptional({ example: 'Acme Corp' })
  @IsOptional()
  @IsString()
  clientName?: string;
}
