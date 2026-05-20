import { IsString, IsEmail, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateApplicationDto {
  @ApiProperty({ example: 'Priya Sharma' })
  @IsString() candidateName: string;

  @ApiProperty({ example: 'priya.sharma@example.com' })
  @IsEmail() email: string;

  @ApiPropertyOptional({ example: '+91 98765 43210' })
  @IsOptional() @IsString() phone?: string;

  @ApiPropertyOptional({ example: 'https://storage.example.com/resumes/priya-sharma-cv.pdf' })
  @IsOptional() @IsString() resumeUrl?: string;

  @ApiPropertyOptional({ example: 'Candidate has 6 years of experience in full-stack development.' })
  @IsOptional() @IsString() notes?: string;
}
