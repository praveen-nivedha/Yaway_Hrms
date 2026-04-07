import { IsInt, IsString, IsOptional, IsDateString, Min } from 'class-validator';

export class CreateInterviewRoundDto {
  @IsInt()
  @Min(1)
  roundNumber: number;

  @IsString()
  roundType: string; // PHONE_SCREEN | TECHNICAL | HR | FINAL | OTHER

  @IsOptional()
  @IsDateString()
  scheduledAt?: string;

  @IsOptional()
  @IsString()
  conductedById?: string;

  @IsOptional()
  @IsString()
  result?: string; // PASS | FAIL | PENDING

  @IsOptional()
  @IsString()
  notes?: string;
}
