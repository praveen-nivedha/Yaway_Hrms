import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsNumber } from 'class-validator';

export class CheckinDto {
  @ApiPropertyOptional({ example: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD...' })
  @IsOptional() @IsString() faceImage?: string;

  @ApiPropertyOptional({ example: 3.1478 })
  @IsOptional() @IsNumber() lat?: number;

  @ApiPropertyOptional({ example: 101.6953 })
  @IsOptional() @IsNumber() lng?: number;

  @ApiPropertyOptional({ example: 'fcm_token_abc123xyz' })
  @IsOptional() @IsString() deviceToken?: string;
}
