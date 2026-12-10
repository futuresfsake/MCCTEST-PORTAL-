import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsString,
  MaxLength,
  NotContains,
  ValidateIf,
} from 'class-validator';

export const REGISTRAR_CLEARANCE_ACTIONS = ['VALIDATE', 'REJECT'] as const;
export type RegistrarClearanceAction =
  (typeof REGISTRAR_CLEARANCE_ACTIONS)[number];

export const REGISTRAR_CLEARANCE_REMARKS_MAX = 1000;

const blankToUndefined = ({ value }: { value: unknown }): unknown => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

export class RegistrarClearanceDecisionDto {
  @IsIn(REGISTRAR_CLEARANCE_ACTIONS)
  action: RegistrarClearanceAction;

  @IsBoolean()
  surrenderedId: boolean;

  @IsBoolean()
  financesCleared: boolean;

  @IsBoolean()
  documentsSubmitted: boolean;

  @Transform(blankToUndefined)
  @ValidateIf(
    (dto: RegistrarClearanceDecisionDto) =>
      dto.action === 'REJECT' || dto.remarks !== undefined,
  )
  @IsString()
  @IsNotEmpty({ message: 'A reason is required when rejecting a request' })
  @MaxLength(REGISTRAR_CLEARANCE_REMARKS_MAX)
  // PostgreSQL refuses a NUL character in text (audit F-2): 400, not 500.
  @NotContains('\u0000', { message: 'Remove the unsupported character' })
  remarks?: string;
}
