import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { enrollment_status_enum } from '../../../../generated/prisma/enums';

export const ROSTER_PAGE_SIZE = 20;
export const ROSTER_MAX_PAGE = 10000;

export class RosterQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(ROSTER_MAX_PAGE)
  page: number = 1;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsEnum(enrollment_status_enum)
  status?: enrollment_status_enum;
}
