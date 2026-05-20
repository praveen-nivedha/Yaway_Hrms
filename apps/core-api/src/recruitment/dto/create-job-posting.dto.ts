import {
  IsString,
  IsOptional,
  IsInt,
  IsDateString,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateJobPostingDto {
  @ApiProperty({ example: 'Senior Backend Engineer' })
  @IsString() title: string;

  @ApiProperty({ example: 'We are looking for an experienced backend engineer to join our team and build scalable APIs.' })
  @IsString() description: string;

  @ApiProperty({ example: '5+ years of Node.js experience, proficiency in TypeScript, experience with PostgreSQL and REST API design.' })
  @IsString() requirements: string;

  @ApiProperty({ example: 'dept-uuid-1234-5678-abcd-ef0987654321' })
  @IsString() departmentId: string;

  @ApiPropertyOptional({ example: 80000 })
  @IsOptional() @IsInt() @Min(0) salaryMin?: number;

  @ApiPropertyOptional({ example: 120000 })
  @IsOptional() @IsInt() @Min(0) salaryMax?: number;

  @ApiPropertyOptional({ example: '2026-06-30' })
  @IsOptional() @IsDateString() closingDate?: string;
}
