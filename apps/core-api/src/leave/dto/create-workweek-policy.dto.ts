import {
  IsArray,
  ValidateNested,
  IsInt,
  IsBoolean,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

class WorkdayDto {
  @ApiProperty({ example: 1 })
  @IsInt() @Min(0) @Max(6) dayOfWeek: number;

  @ApiProperty({ example: true })
  @IsBoolean() isWorkday: boolean;
}

export class SetWorkweekPolicyDto {
  @ApiProperty({
    example: [
      { dayOfWeek: 0, isWorkday: false },
      { dayOfWeek: 1, isWorkday: true },
      { dayOfWeek: 2, isWorkday: true },
      { dayOfWeek: 3, isWorkday: true },
      { dayOfWeek: 4, isWorkday: true },
      { dayOfWeek: 5, isWorkday: true },
      { dayOfWeek: 6, isWorkday: false },
    ],
    type: [WorkdayDto],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WorkdayDto)
  days: WorkdayDto[];
}
