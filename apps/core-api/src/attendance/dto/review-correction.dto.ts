import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { CorrectionStatus } from '@prisma/client';

export class ReviewCorrectionDto {
  @ApiProperty({ example: CorrectionStatus.APPROVED, enum: CorrectionStatus })
  @IsEnum(CorrectionStatus)
  status: CorrectionStatus;

  @ApiPropertyOptional({ example: 'Verified with HR records. Approved.' })
  @IsOptional()
  @IsString()
  reviewNote?: string;
}
