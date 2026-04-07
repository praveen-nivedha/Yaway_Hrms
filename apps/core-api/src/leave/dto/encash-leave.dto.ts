import { IsString, IsInt, Min } from 'class-validator';

export class EncashLeaveDto {
  @IsString()
  leaveTypeId: string;

  @IsInt()
  @Min(1)
  days: number;
}
