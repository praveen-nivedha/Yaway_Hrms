import { IsDateString, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ReinstateEmployeeDto {
  @ApiProperty({ example: 'Employee request rescinded; returning from approved leave of absence.' })
  @IsString()
  reason: string;

  @ApiPropertyOptional({ example: '2024-07-01' })
  @IsOptional()
  @IsDateString()
  effectiveDate?: string;
}
