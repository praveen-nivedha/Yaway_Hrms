import { IsString, IsDateString, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateLeaveRequestDto {
  @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890' })
  @IsUUID() leaveTypeId: string;

  @ApiProperty({ example: '2024-06-01' })
  @IsDateString() startDate: string;

  @ApiProperty({ example: '2024-06-03' })
  @IsDateString() endDate: string;

  @ApiProperty({ example: 'Medical appointment' })
  @IsString() reason: string;
}
