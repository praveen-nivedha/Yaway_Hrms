import {
  IsString,
  IsEmail,
  IsOptional,
  IsEnum,
  IsDateString,
  MinLength,
  Matches,
} from 'class-validator';
import { EmploymentType, AttendanceMode } from '@prisma/client';

const NAME_REGEX = /^[a-zA-Z\s'\-\.]+$/;
const NAME_MESSAGE = 'must contain only letters, spaces, hyphens, apostrophes, or periods';

export class CreateEmployeeDto {
  @IsString()
  @Matches(NAME_REGEX, { message: `First name ${NAME_MESSAGE}` })
  firstName: string;

  @IsString()
  @Matches(NAME_REGEX, { message: `Last name ${NAME_MESSAGE}` })
  lastName: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsString()
  employeeCode: string;

  @IsString()
  departmentId: string;

  @IsDateString()
  joiningDate: string;

  @IsOptional()
  @IsEnum(EmploymentType)
  employmentType?: EmploymentType;

  @IsOptional()
  @IsEnum(AttendanceMode)
  attendanceMode?: AttendanceMode;

  @IsOptional()
  @Matches(/^[6-9]\d{9}$/, { message: 'Phone must be a valid 10-digit Indian mobile number starting with 6–9' })
  phone?: string;

  @IsOptional()
  @Matches(/^[A-Z]{5}[0-9]{4}[A-Z]$/, { message: 'PAN must be in format ABCDE1234F (5 letters, 4 digits, 1 letter — uppercase)' })
  panNumber?: string;

  @IsOptional()
  @Matches(/^\d{12}$/, { message: 'Aadhaar must be exactly 12 digits' })
  aadharNumber?: string;

  @IsOptional()
  @Matches(/^[A-Z0-9/]{6,25}$/, { message: 'PF number must be alphanumeric (letters, digits, forward slashes only)' })
  pfNumber?: string;

  @IsOptional()
  @Matches(/^\d{17}$/, { message: 'ESI number must be exactly 17 digits' })
  esiNumber?: string;

  @IsOptional()
  @IsString()
  bankName?: string;

  @IsOptional()
  @Matches(/^\d{9,18}$/, { message: 'Bank account number must be 9–18 digits' })
  bankAccountNo?: string;

  @IsOptional()
  @Matches(/^[A-Z]{4}0[A-Z0-9]{6}$/, { message: 'IFSC must be in format SBIN0001234 (4 letters, 0, 6 alphanumeric)' })
  bankIfsc?: string;

  @IsOptional()
  @IsString()
  managerId?: string;

  @IsOptional()
  @IsDateString()
  probationEndDate?: string;

  @IsString()
  @MinLength(8)
  password: string;
}
