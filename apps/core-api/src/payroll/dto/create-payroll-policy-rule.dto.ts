import {
  IsString,
  IsBoolean,
  IsInt,
  IsEnum,
  IsPositive,
} from 'class-validator';
import { RuleType } from '@prisma/client';

export class CreatePayrollPolicyRuleDto {
  @IsString()
  name: string;

  @IsEnum(RuleType)
  ruleType: RuleType;

  @IsString()
  appliesTo: string;

  @IsBoolean()
  isPercentage: boolean;

  @IsInt()
  @IsPositive()
  value: number;
}
