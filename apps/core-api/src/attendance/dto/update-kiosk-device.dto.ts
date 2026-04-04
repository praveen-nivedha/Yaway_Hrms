import { PartialType } from '@nestjs/mapped-types';
import { CreateKioskDeviceDto } from './create-kiosk-device.dto';
export class UpdateKioskDeviceDto extends PartialType(CreateKioskDeviceDto) {}
