import {
  IsString,
  IsOptional,
  IsInt,
  IsDateString,
  Min,
} from 'class-validator';

export class CreateJobPostingDto {
  @IsString() title: string;
  @IsString() description: string;
  @IsString() requirements: string;
  @IsString() departmentId: string;
  @IsOptional() @IsInt() @Min(0) salaryMin?: number;
  @IsOptional() @IsInt() @Min(0) salaryMax?: number;
  @IsOptional() @IsDateString() closingDate?: string;
}
