import { IsOptional, IsString, MinLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { CreateEmployeeDto } from './create-employee.dto';

export class OnboardEmployeeDto extends CreateEmployeeDto {
  @ApiPropertyOptional({ example: '/9j/4AAQSkZJRgABAQEASABIAAD...' })
  @IsOptional()
  @IsString()
  @MinLength(20)
  faceImageBase64?: string;
}
