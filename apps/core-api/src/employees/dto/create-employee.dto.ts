import {
  IsString,
  IsEmail,
  IsOptional,
  IsEnum,
  IsDateString,
  MinLength,
  Matches,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EmploymentType, AttendanceMode } from '@prisma/client';

const NAME_REGEX = /^[a-zA-Z\s'\-\.]+$/;
const NAME_MESSAGE = 'must contain only letters, spaces, hyphens, apostrophes, or periods';

export class CreateEmployeeDto {
  @ApiProperty({ example: 'Ravi' })
  @IsString()
  @Matches(NAME_REGEX, { message: `First name ${NAME_MESSAGE}` })
  firstName: string;

  @ApiProperty({ example: 'Kumar' })
  @IsString()
  @Matches(NAME_REGEX, { message: `Last name ${NAME_MESSAGE}` })
  lastName: string;

  @ApiPropertyOptional({ example: 'ravi.kumar@company.com' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiProperty({ example: 'EMP001' })
  @IsString()
  employeeCode: string;

  @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890' })
  @IsString()
  departmentId: string;

  @ApiProperty({ example: '2024-01-15' })
  @IsDateString()
  joiningDate: string;

  @ApiPropertyOptional({ example: EmploymentType.FULL_TIME, enum: EmploymentType })
  @IsOptional()
  @IsEnum(EmploymentType)
  employmentType?: EmploymentType;

  @ApiPropertyOptional({ example: AttendanceMode.GEO_FENCE, enum: AttendanceMode })
  @IsOptional()
  @IsEnum(AttendanceMode)
  attendanceMode?: AttendanceMode;

  @ApiPropertyOptional({ example: '9876543210' })
  @IsOptional()
  @Matches(/^[6-9]\d{9}$/, { message: 'Phone must be a valid 10-digit Indian mobile number starting with 6–9' })
  phone?: string;

  @ApiPropertyOptional({ example: 'ABCDE1234F' })
  @IsOptional()
  @Matches(/^[A-Z]{5}[0-9]{4}[A-Z]$/, { message: 'PAN must be in format ABCDE1234F (5 letters, 4 digits, 1 letter — uppercase)' })
  panNumber?: string;

  @ApiPropertyOptional({ example: '234567890123' })
  @IsOptional()
  @Matches(/^\d{12}$/, { message: 'Aadhaar must be exactly 12 digits' })
  aadharNumber?: string;

  @ApiPropertyOptional({ example: 'MH/BAN/0123456/000/0012345' })
  @IsOptional()
  @Matches(/^[A-Z0-9/]{6,25}$/, { message: 'PF number must be alphanumeric (letters, digits, forward slashes only)' })
  pfNumber?: string;

  @ApiPropertyOptional({ example: '12345678901234567' })
  @IsOptional()
  @Matches(/^\d{17}$/, { message: 'ESI number must be exactly 17 digits' })
  esiNumber?: string;

  @ApiPropertyOptional({ example: 'State Bank of India' })
  @IsOptional()
  @IsString()
  bankName?: string;

  @ApiPropertyOptional({ example: '12345678901' })
  @IsOptional()
  @Matches(/^\d{9,18}$/, { message: 'Bank account number must be 9–18 digits' })
  bankAccountNo?: string;

  @ApiPropertyOptional({ example: 'SBIN0001234' })
  @IsOptional()
  @Matches(/^[A-Z]{4}0[A-Z0-9]{6}$/, { message: 'IFSC must be in format SBIN0001234 (4 letters, 0, 6 alphanumeric)' })
  bankIfsc?: string;

  @ApiPropertyOptional({ example: 'b2c3d4e5-f6a7-8901-bcde-f12345678901' })
  @IsOptional()
  @IsString()
  managerId?: string;

  @ApiPropertyOptional({ example: '2024-04-15' })
  @IsOptional()
  @IsDateString()
  probationEndDate?: string;

  @ApiPropertyOptional({ example: '1995-06-15' })
  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;

  @ApiProperty({ example: 'Secure@1234' })
  @IsString()
  @MinLength(8)
  password: string;
}
