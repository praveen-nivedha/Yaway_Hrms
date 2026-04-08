import { SeparationType, SettlementStatus } from '@prisma/client';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
} from 'class-validator';

export class OffboardEmployeeDto {
  @IsEnum(SeparationType)
  type: SeparationType;

  @IsDateString()
  effectiveDate: string;

  @IsOptional()
  @IsDateString()
  lastWorkingDate?: string;

  @IsString()
  reason: string;

  @IsOptional()
  @IsString()
  clearanceNotes?: string;

  @IsOptional()
  @IsEnum(SettlementStatus)
  settlementStatus?: SettlementStatus;

  @IsOptional()
  @IsString()
  settlementNotes?: string;

  @IsOptional()
  @IsBoolean()
  accessRevoked?: boolean;

  @IsOptional()
  @IsBoolean()
  assetsReturned?: boolean;

  @IsOptional()
  @IsString()
  knowledgeTransferNotes?: string;

  @IsOptional()
  @IsString()
  reassignReportsToEmployeeId?: string;
}
