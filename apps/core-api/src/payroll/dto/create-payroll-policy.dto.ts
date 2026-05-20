import { IsString, IsArray, ValidateNested, IsOptional } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CreatePayrollPolicyRuleDto } from './create-payroll-policy-rule.dto';

export class CreatePayrollPolicyDto {
  @ApiProperty({ example: 'Standard Payroll Policy' })
  @IsString()
  name: string;

  @ApiPropertyOptional({
    example: [
      { name: 'House Rent Allowance', ruleType: 'ALLOWANCE', appliesTo: 'BASIC', isPercentage: true, value: 40 },
    ],
    type: [CreatePayrollPolicyRuleDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreatePayrollPolicyRuleDto)
  rules?: CreatePayrollPolicyRuleDto[];
}
