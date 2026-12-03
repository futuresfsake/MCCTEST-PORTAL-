import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  Validate,
  ValidateIf,
  ValidatorConstraint,
  type ValidationArguments,
  type ValidatorConstraintInterface,
} from 'class-validator';
import { TRAINER_REMARKS_MAX } from '../clearance.constants';

export const TRAINER_CLEARANCE_DECISIONS = ['VALIDATE', 'REJECT'] as const;
export type TrainerClearanceDecision =
  (typeof TRAINER_CLEARANCE_DECISIONS)[number];

const isValidate = (dto: TrainerClearanceDecisionDto) =>
  dto.decision === 'VALIDATE';

/** Blank text and null count as "no remarks". */
const blankToUndefined = ({ value }: { value: unknown }): unknown => {
  if (value === null) return undefined;
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

const CHECK_MESSAGE =
  'All four checks must be confirmed to validate: hours, assessments, portfolio and tools';

/** A check must be true to validate. On reject it may be true or false. */
@ValidatorConstraint({ name: 'confirmedToValidate' })
class ConfirmedToValidate implements ValidatorConstraintInterface {
  validate(value: unknown, args: ValidationArguments): boolean {
    const dto = args.object as TrainerClearanceDecisionDto;
    return dto.decision !== 'VALIDATE' || value === true;
  }

  defaultMessage(): string {
    return CHECK_MESSAGE;
  }
}

/**
 * The rules for the remark, checked in order. Only the first one that fails
 * is reported, so a missing reason gives one message, not four (F-1).
 */
const REMARKS_RULES: ReadonlyArray<{
  fails: (value: unknown) => boolean;
  message: string;
}> = [
  {
    fails: (value) => value === undefined || value === null || value === '',
    message: 'A reason is required to reject a request',
  },
  {
    fails: (value) => typeof value !== 'string',
    message: 'remarks must be a string',
  },
  {
    fails: (value) => (value as string).includes('\u0000'),
    message: 'Remove the unsupported character',
  },
  {
    fails: (value) => (value as string).length > TRAINER_REMARKS_MAX,
    message: `remarks must be shorter than or equal to ${TRAINER_REMARKS_MAX} characters`,
  },
];

const firstFailingRemarksRule = (value: unknown) =>
  REMARKS_RULES.find((rule) => rule.fails(value));

@ValidatorConstraint({ name: 'remarks' })
class RemarksRule implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    return firstFailingRemarksRule(value) === undefined;
  }

  defaultMessage(args: ValidationArguments): string {
    return (
      firstFailingRemarksRule(args.value)?.message ?? 'remarks is not valid'
    );
  }
}

/**
 * Checked when validating (missing counts as not confirmed) or when sent.
 * On reject a check sent as null counts as not sent.
 */
const checkApplies =
  (key: CheckKey) =>
  (dto: TrainerClearanceDecisionDto): boolean =>
    isValidate(dto) || (dto[key] !== undefined && dto[key] !== null);

type CheckKey =
  | 'hoursComplete'
  | 'assessmentsComplete'
  | 'portfolioSubmitted'
  | 'toolsReturned';

/**
 * The trainer's decision. Validate needs the four checks confirmed; reject
 * needs a reason and the checks are optional. Status, validator and the
 * Registrar and Encoder fields are never taken from the request.
 */
export class TrainerClearanceDecisionDto {
  @IsIn(TRAINER_CLEARANCE_DECISIONS)
  decision!: TrainerClearanceDecision;

  @ValidateIf(checkApplies('hoursComplete'))
  @IsBoolean({ message: CHECK_MESSAGE })
  @Validate(ConfirmedToValidate)
  hoursComplete?: boolean;

  @ValidateIf(checkApplies('assessmentsComplete'))
  @IsBoolean({ message: CHECK_MESSAGE })
  @Validate(ConfirmedToValidate)
  assessmentsComplete?: boolean;

  @ValidateIf(checkApplies('portfolioSubmitted'))
  @IsBoolean({ message: CHECK_MESSAGE })
  @Validate(ConfirmedToValidate)
  portfolioSubmitted?: boolean;

  @ValidateIf(checkApplies('toolsReturned'))
  @IsBoolean({ message: CHECK_MESSAGE })
  @Validate(ConfirmedToValidate)
  toolsReturned?: boolean;

  /** Optional on validate. Required on reject, so the trainee sees why. */
  @Transform(blankToUndefined)
  @ValidateIf(
    (dto: TrainerClearanceDecisionDto) =>
      dto.decision === 'REJECT' || dto.remarks !== undefined,
  )
  @Validate(RemarksRule)
  remarks?: string;
}
