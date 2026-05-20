import { IsString, IsInt, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class EncashLeaveDto {
  @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890' })
  @IsString()
  leaveTypeId: string;

  @ApiProperty({ example: 3 })
  @IsInt()
  @Min(1)
  days: number;
}
