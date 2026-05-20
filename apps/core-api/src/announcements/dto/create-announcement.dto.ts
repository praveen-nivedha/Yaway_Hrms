import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsEnum, IsDateString } from 'class-validator';
import { Priority } from '@prisma/client';

export class CreateAnnouncementDto {
  @ApiProperty({ example: 'Office Closure on Republic Day' })
  @IsString() title: string;

  @ApiProperty({ example: 'The office will remain closed on 26th January on account of Republic Day.' })
  @IsString() body: string;

  @ApiPropertyOptional({ example: Priority.HIGH, enum: Priority })
  @IsOptional() @IsEnum(Priority) priority?: Priority;

  @ApiPropertyOptional({ example: 'd4e5f6a7-b8c9-0123-defa-234567890123' })
  @IsOptional() @IsString() departmentId?: string;

  @ApiPropertyOptional({ example: '2026-01-31T23:59:59.000Z' })
  @IsOptional() @IsDateString() expiresAt?: string;
}
