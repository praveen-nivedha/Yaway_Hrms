import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, MinLength } from 'class-validator';

export class KioskSessionDto {
  @ApiProperty({ example: 'sess_7f3a9b2c1d4e' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(8)
  sessionId: string;

  @ApiProperty({ example: 'secret_8f2a1b9c3d7e4f6a0b5c2d1e3f9a7b4c' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(16)
  sessionSecret: string;

  @ApiProperty({ example: 'DEVICE-001-KL-HQ' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(8)
  clientDeviceId: string;
}
