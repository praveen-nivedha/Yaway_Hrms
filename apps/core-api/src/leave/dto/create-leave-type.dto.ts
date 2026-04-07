import {
  IsString,
  IsBoolean,
  IsInt,
  IsOptional,
  IsPositive,
  Min,
} from 'class-validator';

export class CreateLeaveTypeDto {
  @IsString() name: string;
  @IsString() code: string;
  @IsOptional() @IsBoolean() isPaid?: boolean;
  @IsOptional() @IsInt() @IsPositive() maxDaysPerYear?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  encashmentRate?: number; // paise per day

  @IsOptional()
  @IsInt()
  @Min(0)
  minAdvanceNoticeDays?: number;

  @IsOptional()
  @IsBoolean()
  blockOnProbation?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxConsecutiveDays?: number;
}
