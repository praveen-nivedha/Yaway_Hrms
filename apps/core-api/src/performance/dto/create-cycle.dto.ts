import { IsString, IsDateString, IsOptional, IsEnum } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum ReviewTypeOption {
  SELF = 'SELF',
  PEER = 'PEER',
  MANAGER = 'MANAGER',
  THREE_SIXTY = 'THREE_SIXTY',
}

export class CreateCycleDto {
  @ApiProperty({ example: 'Q2 2026 Performance Review' })
  @IsString()
  name: string;

  @ApiProperty({ example: '2026-04-01' })
  @IsDateString()
  startDate: string;

  @ApiProperty({ example: '2026-06-30' })
  @IsDateString()
  endDate: string;

  @ApiPropertyOptional({ example: 'MANAGER', enum: ReviewTypeOption })
  @IsOptional()
  @IsEnum(ReviewTypeOption)
  reviewType?: ReviewTypeOption;
}
