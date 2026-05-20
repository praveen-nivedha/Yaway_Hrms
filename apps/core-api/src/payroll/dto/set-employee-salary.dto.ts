import {
  IsInt,
  IsPositive,
  IsOptional,
  IsUUID,
  IsEnum,
  IsString,
  ValidateIf,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TdsRegime } from '@prisma/client';

export class SetEmployeeSalaryDto {
  @ApiProperty({ example: 3000000 })
  @IsInt()
  @IsPositive()
  basicSalary: number;

  @ApiProperty({ example: 5000000 })
  @IsInt()
  @IsPositive()
  @ValidateIf((o: SetEmployeeSalaryDto) => o.grossSalary !== undefined)
  grossSalary: number;

  @ApiPropertyOptional({ example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890' })
  @IsOptional()
  @IsUUID()
  payrollPolicyId?: string;

  @ApiPropertyOptional({ example: 'NEW', enum: TdsRegime })
  @IsOptional()
  @IsEnum(TdsRegime)
  tdsRegime?: TdsRegime;

  @ApiPropertyOptional({ example: 'MH' })
  @IsOptional()
  @IsString()
  ptState?: string;
}
