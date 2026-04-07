import { IsDateString, IsOptional, IsString } from 'class-validator';

export class CreateCorrectionDto {
  @IsDateString()
  date: string;

  @IsOptional()
  @IsString()
  requestedCheckIn?: string;

  @IsOptional()
  @IsString()
  requestedCheckOut?: string;

  @IsString()
  reason: string;
}
