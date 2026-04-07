import { IsEnum, IsOptional, IsString } from 'class-validator';
import { CorrectionStatus } from '@prisma/client';

export class ReviewCorrectionDto {
  @IsEnum(CorrectionStatus)
  status: CorrectionStatus;

  @IsOptional()
  @IsString()
  reviewNote?: string;
}
