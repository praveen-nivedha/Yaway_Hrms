import { IsEnum, IsOptional, IsInt, Min, Max } from 'class-validator';
import { ComplianceType } from '@prisma/client';

export class RequestReportDto {
  @IsEnum(ComplianceType) type: ComplianceType;
  @IsOptional() @IsInt() @Min(1) @Max(12) periodMonth?: number;
  @IsInt() periodYear: number;
}
