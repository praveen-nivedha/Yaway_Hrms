import { IsString, IsEmail, IsOptional } from 'class-validator';
export class CreateApplicationDto {
  @IsString() candidateName: string;
  @IsEmail() email: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsString() resumeUrl?: string;
  @IsOptional() @IsString() notes?: string;
}
