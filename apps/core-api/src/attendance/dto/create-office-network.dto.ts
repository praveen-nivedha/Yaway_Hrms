import { IsString, IsBoolean, IsOptional } from 'class-validator';

export class CreateOfficeNetworkDto {
  @IsString() label: string;
  @IsString() ipRangeStart: string;
  @IsString() ipRangeEnd: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
