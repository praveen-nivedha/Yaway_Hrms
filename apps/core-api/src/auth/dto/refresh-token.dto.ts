import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class RefreshTokenDto {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI1ZjQ3YWMxMC1iYzE0LTExZWItYWZiNC0wMjQyYWMxMzAwMDIiLCJpYXQiOjE2OTAwMDAwMDAsImV4cCI6MTY5MDYwNDgwMH0.abc123' })
  @IsString()
  refreshToken: string;
}
