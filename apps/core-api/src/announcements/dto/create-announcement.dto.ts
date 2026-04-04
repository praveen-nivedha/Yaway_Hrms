import { IsString, IsOptional, IsEnum, IsDateString } from 'class-validator';
import { Priority } from '@prisma/client';

export class CreateAnnouncementDto {
  @IsString() title: string;
  @IsString() body: string;
  @IsOptional() @IsEnum(Priority) priority?: Priority;
  @IsOptional() @IsString() departmentId?: string;
  @IsOptional() @IsDateString() expiresAt?: string;
}
