import { IsString, IsDateString, IsUUID } from 'class-validator';

export class CreateLeaveRequestDto {
  @IsUUID() leaveTypeId: string;
  @IsDateString() startDate: string;
  @IsDateString() endDate: string;
  @IsString() reason: string;
}
