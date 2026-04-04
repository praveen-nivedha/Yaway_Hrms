import { IsInt, IsPositive, IsOptional, IsUUID, IsEnum, IsString } from 'class-validator';
import { TdsRegime } from '@prisma/client';

export class SetEmployeeSalaryDto {
  @IsInt()
  @IsPositive()
  basicSalary: number;

  @IsInt()
  @IsPositive()
  grossSalary: number;

  @IsOptional()
  @IsUUID()
  payrollPolicyId?: string;

  @IsOptional()
  @IsEnum(TdsRegime)
  tdsRegime?: TdsRegime;

  @IsOptional()
  @IsString()
  ptState?: string;
}
