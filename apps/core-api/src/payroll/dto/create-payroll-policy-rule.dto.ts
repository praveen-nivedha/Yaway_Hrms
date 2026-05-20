import {
  IsString,
  IsBoolean,
  IsInt,
  IsEnum,
  IsPositive,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { RuleType } from '@prisma/client';

export class CreatePayrollPolicyRuleDto {
  @ApiProperty({ example: 'House Rent Allowance' })
  @IsString()
  name: string;

  @ApiProperty({ example: 'ALLOWANCE', enum: RuleType })
  @IsEnum(RuleType)
  ruleType: RuleType;

  @ApiProperty({ example: 'BASIC' })
  @IsString()
  appliesTo: string;

  @ApiProperty({ example: true })
  @IsBoolean()
  isPercentage: boolean;

  @ApiProperty({ example: 40 })
  @IsInt()
  @IsPositive()
  value: number;
}
