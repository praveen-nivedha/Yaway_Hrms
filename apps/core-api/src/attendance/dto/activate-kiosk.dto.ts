import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, MinLength } from 'class-validator';

export class ActivateKioskDto {
  @ApiProperty({ example: 'kiosk_token_a1b2c3d4e5f6' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(3)
  deviceToken: string;

  @ApiProperty({ example: 'DEVICE-001-KL-HQ' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(8)
  clientDeviceId: string;

  @ApiProperty({ example: 'Lobby Kiosk A' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(3)
  clientLabel: string;
}
