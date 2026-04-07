import {
  IsInt,
  IsPositive,
  IsOptional,
  IsUUID,
  IsEnum,
  IsString,
  ValidateIf,
} from 'class-validator';
import { TdsRegime } from '@prisma/client';

export class SetEmployeeSalaryDto {
  @IsInt()
  @IsPositive()
  basicSalary: number;

  @IsInt()
  @IsPositive()
  @ValidateIf((o: SetEmployeeSalaryDto) => o.grossSalary !== undefined)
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
