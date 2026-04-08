import { PartialType } from '@nestjs/mapped-types';
import { CreateOfficeLocationDto } from './create-office-location.dto';
export class UpdateOfficeLocationDto extends PartialType(
  CreateOfficeLocationDto,
) {}
