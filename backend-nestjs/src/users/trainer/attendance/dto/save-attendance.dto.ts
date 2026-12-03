import {
  IsArray,
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { attendance_status_enum } from '../../../../generated/prisma/client';
import {
  MAX_ATTENDANCE_REMARK_LENGTH,
  MAX_CORRECTION_REASON_LENGTH,
  MAX_SESSION_HOURS,
  MAX_TOPICS_LENGTH,
  MIN_SESSION_HOURS,
  MIN_CORRECTION_REASON_LENGTH,
} from '../attendance.constants';

export class AttendanceEntryDto {
  @IsUUID()
  enrollmentId!: string;

  @IsEnum(attendance_status_enum)
  status!: attendance_status_enum;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_ATTENDANCE_REMARK_LENGTH)
  remark?: string;
}

export class SaveAttendanceDto {
  @IsDateString()
  sessionDate!: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(MIN_SESSION_HOURS)
  @Max(MAX_SESSION_HOURS)
  hours!: number;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AttendanceEntryDto)
  entries!: AttendanceEntryDto[];

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MinLength(MIN_CORRECTION_REASON_LENGTH)
  @MaxLength(MAX_CORRECTION_REASON_LENGTH)
  reason?: string;

  @IsOptional()
  @IsDateString()
  expectedUpdatedAt?: string;

  @IsOptional()
  @IsString()
  @MaxLength(MAX_TOPICS_LENGTH)
  topics?: string;
}
