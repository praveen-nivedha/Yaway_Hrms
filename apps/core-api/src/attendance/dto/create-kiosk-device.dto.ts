import { IsString, IsBoolean, IsOptional } from 'class-validator';

export class CreateKioskDeviceDto {
  @IsString() label: string;
  @IsString() deviceToken: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
