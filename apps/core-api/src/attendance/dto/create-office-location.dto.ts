import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNumber,
  IsInt,
  IsOptional,
  IsBoolean,
  Min,
} from 'class-validator';

export class CreateOfficeLocationDto {
  @ApiProperty({ example: 'Kuala Lumpur HQ' })
  @IsString() label: string;

  @ApiProperty({ example: 3.1478 })
  @IsNumber() latitude: number;

  @ApiProperty({ example: 101.6953 })
  @IsNumber() longitude: number;

  @ApiPropertyOptional({ example: 100 })
  @IsOptional() @IsInt() @Min(10) radiusMeters?: number;

  @ApiPropertyOptional({ example: true })
  @IsOptional() @IsBoolean() isActive?: boolean;
}
