import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsString, MinLength } from 'class-validator';
import { KioskSessionDto } from './kiosk-session.dto';

export const KIOSK_ACTIONS = ['CHECK_IN', 'CHECK_OUT'] as const;
export type KioskAttendanceAction = (typeof KIOSK_ACTIONS)[number];

export class KioskAttendanceDto extends KioskSessionDto {
  @ApiProperty({ example: 'EMP-0042' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @MinLength(2)
  employeeCode: string;

  @ApiProperty({ example: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD...' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(20)
  faceImage: string;

  @ApiProperty({ example: 'CHECK_IN', enum: KIOSK_ACTIONS })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @IsIn(KIOSK_ACTIONS)
  action: KioskAttendanceAction;
}
