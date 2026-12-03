import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsEnum,
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  NotContains,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Trim } from '../../../../common/decorators/trim.decorator';
import {
  CORRECTION_REASON_MAX,
  REMARKS_MAX,
  RESULTS_PER_SAVE_MAX,
} from '../../../../competency/competency.constants';
import {
  assessment_method_enum,
  outcome_status_enum,
} from '../../../../generated/prisma/enums';

/** The database cannot store this character in a text column. */
const NUL = '\u0000';
const NUL_MESSAGE = 'Remove the unsupported character from the text';

/** The results a trainer can save. "Not yet assessed" is the lack of one. */
export const SAVEABLE_STATUSES = [
  outcome_status_enum.PASSED,
  outcome_status_enum.FAILED,
  outcome_status_enum.PENDING,
] as const;

export class ResultDto {
  @IsUUID()
  enrollmentId!: string;

  @IsUUID()
  outcomeId!: string;

  @IsIn(SAVEABLE_STATUSES)
  status!: (typeof SAVEABLE_STATUSES)[number];

  /** Required for Competent and Not Yet Competent. */
  @ValidateIf(
    (dto: ResultDto) =>
      dto.status !== outcome_status_enum.PENDING || dto.method != null,
  )
  @IsEnum(assessment_method_enum, {
    message: 'Choose how it was assessed: written, practical or oral.',
  })
  method?: assessment_method_enum | null;

  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'dateChecked must be a date (YYYY-MM-DD)',
  })
  dateChecked!: string;

  @IsOptional()
  @Trim()
  @IsString()
  @NotContains(NUL, { message: NUL_MESSAGE })
  @MaxLength(REMARKS_MAX)
  remarks?: string | null;

  /** Required when a Competent result is changed. Checked by the service. */
  @IsOptional()
  @Trim()
  @IsString()
  @NotContains(NUL, { message: NUL_MESSAGE })
  @MaxLength(CORRECTION_REASON_MAX)
  reason?: string | null;

  /** The version the trainer saw. Null when there was no result. */
  @ValidateIf((dto: ResultDto) => dto.expectedUpdatedAt !== null)
  @IsISO8601()
  expectedUpdatedAt!: string | null;
}

export class SaveResultsDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(RESULTS_PER_SAVE_MAX)
  @ValidateNested({ each: true })
  @Type(() => ResultDto)
  results!: ResultDto[];
}
