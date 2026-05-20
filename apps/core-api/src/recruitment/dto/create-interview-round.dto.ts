import { IsInt, IsString, IsOptional, IsDateString, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateInterviewRoundDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  roundNumber: number;

  @ApiProperty({ example: 'TECHNICAL' })
  @IsString()
  roundType: string; // PHONE_SCREEN | TECHNICAL | HR | FINAL | OTHER

  @ApiPropertyOptional({ example: '2026-05-25T10:30:00.000Z' })
  @IsOptional()
  @IsDateString()
  scheduledAt?: string;

  @ApiPropertyOptional({ example: 'b2c3d4e5-f6a7-8901-bcde-f12345678901' })
  @IsOptional()
  @IsString()
  conductedById?: string;

  @ApiPropertyOptional({ example: 'PASS' })
  @IsOptional()
  @IsString()
  result?: string; // PASS | FAIL | PENDING

  @ApiPropertyOptional({ example: 'Candidate demonstrated strong problem-solving skills and good communication.' })
  @IsOptional()
  @IsString()
  notes?: string;
}
