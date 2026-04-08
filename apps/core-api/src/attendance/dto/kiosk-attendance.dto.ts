import { Transform } from 'class-transformer';
import { IsIn, IsString, MinLength } from 'class-validator';
import { KioskSessionDto } from './kiosk-session.dto';

export const KIOSK_ACTIONS = ['CHECK_IN', 'CHECK_OUT'] as const;
export type KioskAttendanceAction = (typeof KIOSK_ACTIONS)[number];

export class KioskAttendanceDto extends KioskSessionDto {
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @MinLength(2)
  employeeCode: string;

  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(20)
  faceImage: string;

  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @IsIn(KIOSK_ACTIONS)
  action: KioskAttendanceAction;
}
