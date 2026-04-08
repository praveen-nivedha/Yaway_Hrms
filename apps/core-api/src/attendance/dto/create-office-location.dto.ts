import {
  IsString,
  IsNumber,
  IsInt,
  IsOptional,
  IsBoolean,
  Min,
} from 'class-validator';

export class CreateOfficeLocationDto {
  @IsString() label: string;
  @IsNumber() latitude: number;
  @IsNumber() longitude: number;
  @IsOptional() @IsInt() @Min(10) radiusMeters?: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
