import { IsEnum, IsString, IsOptional, IsDateString, IsBoolean } from 'class-validator';
import { TaskType } from '@prisma/client';

export class CreateWorklogDto {
  @IsEnum(TaskType)
  taskType: TaskType;

  @IsString()
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsDateString()
  date: string;

  @IsOptional()
  @IsString()
  projectName?: string;

  @IsOptional()
  @IsBoolean()
  billable?: boolean;

  @IsOptional()
  @IsString()
  clientName?: string;
}
