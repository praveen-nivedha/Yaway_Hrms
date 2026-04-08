import { PartialType } from '@nestjs/mapped-types';
import { CreateOfficeNetworkDto } from './create-office-network.dto';
export class UpdateOfficeNetworkDto extends PartialType(
  CreateOfficeNetworkDto,
) {}
