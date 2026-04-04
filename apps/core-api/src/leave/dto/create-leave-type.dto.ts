import { IsString, IsBoolean, IsInt, IsOptional, IsPositive } from 'class-validator';

export class CreateLeaveTypeDto {
  @IsString() name: string;
  @IsString() code: string;
  @IsOptional() @IsBoolean() isPaid?: boolean;
  @IsOptional() @IsInt() @IsPositive() maxDaysPerYear?: number;
}
