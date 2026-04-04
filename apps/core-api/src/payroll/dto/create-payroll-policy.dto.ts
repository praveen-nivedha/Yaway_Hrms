import { IsString, IsArray, ValidateNested, IsOptional } from 'class-validator';
import { Type } from 'class-transformer';
import { CreatePayrollPolicyRuleDto } from './create-payroll-policy-rule.dto';

export class CreatePayrollPolicyDto {
  @IsString()
  name: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreatePayrollPolicyRuleDto)
  rules?: CreatePayrollPolicyRuleDto[];
}
