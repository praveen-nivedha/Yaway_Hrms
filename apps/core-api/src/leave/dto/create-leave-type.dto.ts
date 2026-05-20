import {
  IsString,
  IsBoolean,
  IsInt,
  IsOptional,
  IsPositive,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateLeaveTypeDto {
  @ApiProperty({ example: 'Casual Leave' })
  @IsString() name: string;

  @ApiProperty({ example: 'CL' })
  @IsString() code: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional() @IsBoolean() isPaid?: boolean;

  @ApiPropertyOptional({ example: 12 })
  @IsOptional() @IsInt() @IsPositive() maxDaysPerYear?: number;

  @ApiPropertyOptional({ example: 5000 })
  @IsOptional()
  @IsInt()
  @Min(0)
  encashmentRate?: number; // paise per day

  @ApiPropertyOptional({ example: 2 })
  @IsOptional()
  @IsInt()
  @Min(0)
  minAdvanceNoticeDays?: number;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  blockOnProbation?: boolean;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxConsecutiveDays?: number;
}
