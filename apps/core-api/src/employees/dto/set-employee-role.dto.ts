import { IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Role } from '@prisma/client';

export class SetEmployeeRoleDto {
  @ApiProperty({ example: Role.HR_MANAGER, enum: Role })
  @IsEnum(Role)
  role: Role;
}
