import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const REGISTRAR_CLEARANCE_FILTERS = [
  'WAITING',
  'ALL',
  'VALIDATED',
  'REJECTED',
] as const;
export type RegistrarClearanceFilter =
  (typeof REGISTRAR_CLEARANCE_FILTERS)[number];

export class RegistrarClearanceQueryDto {
  @IsOptional()
  @IsIn(REGISTRAR_CLEARANCE_FILTERS)
  status?: RegistrarClearanceFilter;

  @IsOptional()
  @IsUUID()
  programId?: string;

  @IsOptional()
  @IsUUID()
  batchId?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}

export const REGISTRAR_CLEARANCE_HISTORY_FILTERS = [
  'ALL',
  'REGISTRAR_VALIDATED',
  'REJECTED',
] as const;
export type RegistrarClearanceHistoryFilter =
  (typeof REGISTRAR_CLEARANCE_HISTORY_FILTERS)[number];

export class RegistrarClearanceHistoryQueryDto {
  @IsOptional()
  @IsIn(REGISTRAR_CLEARANCE_HISTORY_FILTERS)
  status?: RegistrarClearanceHistoryFilter;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}
