import { EmployeeStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateEmployeeStatusDto {
  @ApiProperty({ example: EmployeeStatus.ACTIVE, enum: EmployeeStatus })
  @IsEnum(EmployeeStatus)
  status: EmployeeStatus;

  @ApiPropertyOptional({ example: 'Employee has returned from maternity leave.' })
  @IsOptional()
  @IsString()
  reason?: string;
}
