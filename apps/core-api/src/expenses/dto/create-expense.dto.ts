import {
  IsEnum,
  IsInt,
  IsPositive,
  IsDateString,
  IsString,
  IsOptional,
  IsUUID,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ExpenseCategory } from '@prisma/client';

export class CreateExpenseDto {
  @ApiProperty({ example: 'TRAVEL', enum: ExpenseCategory })
  @IsEnum(ExpenseCategory)
  category: ExpenseCategory;

  @ApiProperty({ example: 2500 })
  @IsInt()
  @IsPositive()
  amount: number;

  @ApiProperty({ example: '2026-05-20' })
  @IsDateString()
  date: string;

  @ApiPropertyOptional({ example: 'Flight ticket for client meeting in Mumbai' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: 'https://storage.example.com/receipts/flight-receipt.pdf' })
  @IsOptional()
  @IsString()
  receiptUrl?: string;

  @ApiPropertyOptional({ example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890' })
  @IsOptional()
  @IsUUID()
  employeeId?: string;
}
