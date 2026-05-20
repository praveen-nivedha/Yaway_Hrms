import { IsString, IsDateString, IsBoolean, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateHolidayDto {
  @ApiProperty({ example: 'Republic Day' })
  @IsString() name: string;

  @ApiProperty({ example: '2024-01-26' })
  @IsDateString() date: string;

  @ApiPropertyOptional({ example: false })
  @IsOptional() @IsBoolean() isOptional?: boolean;
}
