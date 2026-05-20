import { IsEnum, IsOptional, IsInt, Min, Max } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ComplianceType } from '@prisma/client';

export class RequestReportDto {
  @ApiProperty({ example: 'PF', enum: ComplianceType })
  @IsEnum(ComplianceType) type: ComplianceType;

  @ApiPropertyOptional({ example: 4 })
  @IsOptional() @IsInt() @Min(1) @Max(12) periodMonth?: number;

  @ApiProperty({ example: 2026 })
  @IsInt() periodYear: number;
}
