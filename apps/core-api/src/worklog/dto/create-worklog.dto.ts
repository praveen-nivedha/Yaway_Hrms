import { IsEnum, IsString, IsOptional, IsDateString } from 'class-validator';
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
}
