import {
  IsString,
  IsNumber,
  IsPositive,
  Matches,
  IsOptional,
  IsBoolean,
} from 'class-validator';

export class CreateShiftTypeDto {
  @IsString()
  name: string;

  @IsString()
  @Matches(/^\d{2}:\d{2}$/, { message: 'startTime must be HH:MM format' })
  startTime: string;

  @IsString()
  @Matches(/^\d{2}:\d{2}$/, { message: 'endTime must be HH:MM format' })
  endTime: string;

  @IsNumber()
  @IsPositive()
  totalHours: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
