import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsBoolean, IsOptional } from 'class-validator';

export class CreateOfficeNetworkDto {
  @ApiProperty({ example: 'HQ Office WiFi' })
  @IsString() label: string;

  @ApiProperty({ example: '192.168.1.1' })
  @IsString() ipRangeStart: string;

  @ApiProperty({ example: '192.168.1.254' })
  @IsString() ipRangeEnd: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional() @IsBoolean() isActive?: boolean;
}
