import { IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RejectLeaveDto {
  @ApiProperty({ example: 'Insufficient leave balance for the requested period.' })
  @IsString() rejectionNote: string;
}
