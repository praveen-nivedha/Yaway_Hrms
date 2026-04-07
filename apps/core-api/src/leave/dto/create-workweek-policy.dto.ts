import {
  IsArray,
  ValidateNested,
  IsInt,
  IsBoolean,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';

class WorkdayDto {
  @IsInt() @Min(0) @Max(6) dayOfWeek: number;
  @IsBoolean() isWorkday: boolean;
}

export class SetWorkweekPolicyDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WorkdayDto)
  days: WorkdayDto[];
}
