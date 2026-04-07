import { IsEnum } from 'class-validator';
import { Role } from '@prisma/client';

export class SetEmployeeRoleDto {
  @IsEnum(Role)
  role: Role;
}
