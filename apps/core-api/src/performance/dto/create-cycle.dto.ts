import { IsString, IsDateString, IsOptional, IsEnum } from 'class-validator';

export enum ReviewTypeOption {
  SELF = 'SELF',
  PEER = 'PEER',
  MANAGER = 'MANAGER',
  THREE_SIXTY = 'THREE_SIXTY',
}

export class CreateCycleDto {
  @IsString()
  name: string;

  @IsDateString()
  startDate: string;

  @IsDateString()
  endDate: string;

  @IsOptional()
  @IsEnum(ReviewTypeOption)
  reviewType?: ReviewTypeOption;
}
