import { IsString } from 'class-validator';

export class RejectLeaveDto {
  @IsString() rejectionNote: string;
}
