import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsString } from 'class-validator';

export class CreateCorrectionDto {
  @ApiProperty({ example: '2024-05-15' })
  @IsDateString()
  date: string;

  @ApiPropertyOptional({ example: '09:00' })
  @IsOptional()
  @IsString()
  requestedCheckIn?: string;

  @ApiPropertyOptional({ example: '18:00' })
  @IsOptional()
  @IsString()
  requestedCheckOut?: string;

  @ApiProperty({ example: 'Forgot to check in due to a meeting at client site.' })
  @IsString()
  reason: string;
}
