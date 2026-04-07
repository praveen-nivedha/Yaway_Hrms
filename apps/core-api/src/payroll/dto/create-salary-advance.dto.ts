import { IsInt, IsOptional, IsString, Min } from 'class-validator';

export class CreateSalaryAdvanceDto {
  @IsInt()
  @Min(100)
  amount: number; // paise

  @IsOptional()
  @IsString()
  reason?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  deductFromMonth?: number;

  @IsOptional()
  @IsInt()
  deductFromYear?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  totalMonths?: number;
}
