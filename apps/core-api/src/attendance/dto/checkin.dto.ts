import { IsString, IsOptional, IsNumber } from 'class-validator';

export class CheckinDto {
  @IsString() faceImage: string;
  @IsOptional() @IsNumber() lat?: number;
  @IsOptional() @IsNumber() lng?: number;
  @IsOptional() @IsString() deviceToken?: string;
}
