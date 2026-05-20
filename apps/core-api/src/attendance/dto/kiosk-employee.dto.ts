import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, MinLength } from 'class-validator';
import { KioskSessionDto } from './kiosk-session.dto';

export class KioskEmployeeDto extends KioskSessionDto {
  @ApiProperty({ example: 'EMP-0042' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @MinLength(2)
  employeeCode: string;
}
