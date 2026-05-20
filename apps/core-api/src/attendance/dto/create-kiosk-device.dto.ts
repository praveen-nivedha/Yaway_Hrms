import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsBoolean, IsOptional } from 'class-validator';

export class CreateKioskDeviceDto {
  @ApiProperty({ example: 'Lobby Kiosk A' })
  @IsString() label: string;

  @ApiProperty({ example: 'kiosk_token_a1b2c3d4e5f6' })
  @IsString() deviceToken: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional() @IsBoolean() isActive?: boolean;
}
