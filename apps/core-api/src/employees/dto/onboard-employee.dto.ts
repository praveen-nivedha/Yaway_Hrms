import { IsOptional, IsString, MinLength } from 'class-validator';
import { CreateEmployeeDto } from './create-employee.dto';

export class OnboardEmployeeDto extends CreateEmployeeDto {
  @IsOptional()
  @IsString()
  @MinLength(20)
  faceImageBase64?: string;
}
