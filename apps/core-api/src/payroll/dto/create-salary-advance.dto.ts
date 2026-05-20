import { IsInt, IsOptional, IsString, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateSalaryAdvanceDto {
  @ApiProperty({ example: 500000 })
  @IsInt()
  @Min(100)
  amount: number; // paise

  @ApiPropertyOptional({ example: 'Medical emergency expense' })
  @IsOptional()
  @IsString()
  reason?: string;

  @ApiPropertyOptional({ example: 7 })
  @IsOptional()
  @IsInt()
  @Min(1)
  deductFromMonth?: number;

  @ApiPropertyOptional({ example: 2024 })
  @IsOptional()
  @IsInt()
  deductFromYear?: number;

  @ApiPropertyOptional({ example: 3 })
  @IsOptional()
  @IsInt()
  @Min(1)
  totalMonths?: number;
}
