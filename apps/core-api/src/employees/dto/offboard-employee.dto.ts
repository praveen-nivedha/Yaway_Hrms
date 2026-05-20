import { SeparationType, SettlementStatus } from '@prisma/client';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class OffboardEmployeeDto {
  @ApiProperty({ example: SeparationType.RESIGNED, enum: SeparationType })
  @IsEnum(SeparationType)
  type: SeparationType;

  @ApiProperty({ example: '2024-06-30' })
  @IsDateString()
  effectiveDate: string;

  @ApiPropertyOptional({ example: '2024-06-28' })
  @IsOptional()
  @IsDateString()
  lastWorkingDate?: string;

  @ApiProperty({ example: 'Employee has accepted a position at another company.' })
  @IsString()
  reason: string;

  @ApiPropertyOptional({ example: 'All access cards and laptop returned on 2024-06-28.' })
  @IsOptional()
  @IsString()
  clearanceNotes?: string;

  @ApiPropertyOptional({ example: SettlementStatus.PENDING, enum: SettlementStatus })
  @IsOptional()
  @IsEnum(SettlementStatus)
  settlementStatus?: SettlementStatus;

  @ApiPropertyOptional({ example: 'Final settlement cheque to be issued by finance within 30 days.' })
  @IsOptional()
  @IsString()
  settlementNotes?: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  accessRevoked?: boolean;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  assetsReturned?: boolean;

  @ApiPropertyOptional({ example: 'Handover completed with team lead on 2024-06-27.' })
  @IsOptional()
  @IsString()
  knowledgeTransferNotes?: string;

  @ApiPropertyOptional({ example: 'c3d4e5f6-a7b8-9012-cdef-123456789012' })
  @IsOptional()
  @IsString()
  reassignReportsToEmployeeId?: string;
}
