import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  NotContains,
  ValidateNested,
} from 'class-validator';
import { Trim } from '../../../../common/decorators/trim.decorator';
import {
  COMPETENCY_CODE_MAX,
  COMPETENCY_TITLE_MAX,
  OUTCOME_DESCRIPTION_MAX,
  OUTCOME_NUMBER_MAX,
  OUTCOME_NUMBER_MIN,
  SOURCE_REFERENCE_MAX,
} from '../../../../competency/competency.constants';
import { competency_category_enum } from '../../../../generated/prisma/enums';

/** The database cannot store this character in a text column. */
const NUL = '\u0000';
const NUL_MESSAGE = 'Remove the unsupported character from the text';

class CompetencyFieldsDto {
  @IsEnum(competency_category_enum)
  category!: competency_category_enum;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Enter the competency code.' })
  @NotContains(NUL, { message: NUL_MESSAGE })
  @MaxLength(COMPETENCY_CODE_MAX)
  code!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Enter the competency title.' })
  @NotContains(NUL, { message: NUL_MESSAGE })
  @MaxLength(COMPETENCY_TITLE_MAX)
  title!: string;

  /** Where the trainer copied it from. Optional. */
  @IsOptional()
  @Trim()
  @IsString()
  @NotContains(NUL, { message: NUL_MESSAGE })
  @MaxLength(SOURCE_REFERENCE_MAX)
  sourceReference?: string | null;
}

export class CreateCompetencyDto extends CompetencyFieldsDto {}

export class UpdateCompetencyDto extends CompetencyFieldsDto {
  /** The version the trainer was editing. */
  @IsISO8601()
  expectedUpdatedAt!: string;
}

export class CreateOutcomeDto {
  @IsInt()
  @Min(OUTCOME_NUMBER_MIN)
  @Max(OUTCOME_NUMBER_MAX)
  number!: number;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Enter the outcome description.' })
  @NotContains(NUL, { message: NUL_MESSAGE })
  @MaxLength(OUTCOME_DESCRIPTION_MAX)
  description!: string;
}

export class UpdateOutcomeDto extends CreateOutcomeDto {
  @IsISO8601()
  expectedUpdatedAt!: string;
}

export class CompetencyOrderDto {
  @IsUUID()
  competencyId!: string;

  @IsArray()
  @ArrayMaxSize(200)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  outcomeIds!: string[];
}

export class ReorderDto {
  /** Every competency of the program, in the new order. */
  @IsArray()
  @ArrayMaxSize(200)
  @ArrayUnique((item: CompetencyOrderDto) => item?.competencyId)
  @ValidateNested({ each: true })
  @Type(() => CompetencyOrderDto)
  competencies!: CompetencyOrderDto[];
}

export class HistoryQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  page = 1;
}
