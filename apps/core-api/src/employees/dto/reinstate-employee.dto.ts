import { IsDateString, IsOptional, IsString } from 'class-validator';

export class ReinstateEmployeeDto {
  @IsString()
  reason: string;

  @IsOptional()
  @IsDateString()
  effectiveDate?: string;
}
