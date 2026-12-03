import {
  competency_category_enum,
  outcome_status_enum,
} from '../generated/prisma/enums';

/**
 * The one place that works out a competency result and a trainee's progress.
 * Every page that shows either must use these functions.
 */

export type CompetencyResult =
  | 'COMPETENT'
  | 'NOT_YET_COMPETENT'
  | 'IN_PROGRESS'
  | 'NOT_ASSESSED'
  | 'NO_OUTCOMES';

export const CATEGORY_ORDER: competency_category_enum[] = [
  competency_category_enum.BASIC,
  competency_category_enum.COMMON,
  competency_category_enum.CORE,
];

/** An active competency and the ids of its active outcomes. */
export interface ProgressCompetency {
  competencyId: string;
  category: competency_category_enum;
  outcomeIds: string[];
}

export interface ProgressCount {
  competenciesDone: number;
  competenciesTotal: number;
  outcomesDone: number;
  outcomesTotal: number;
}

export interface TraineeProgress {
  overall: ProgressCount;
  byCategory: (ProgressCount & { category: competency_category_enum })[];
  competencies: { competencyId: string; result: CompetencyResult }[];
}

/** Current results of one trainee, by learning outcome id. */
export type ResultMap = ReadonlyMap<string, outcome_status_enum>;

/**
 * `statuses` holds one entry per active outcome of the competency. `null` or
 * NOT_YET_ASSESSED means there is no result.
 */
export function competencyResult(
  statuses: (outcome_status_enum | null | undefined)[],
): CompetencyResult {
  if (statuses.length === 0) return 'NO_OUTCOMES';
  if (statuses.every((s) => s === outcome_status_enum.PASSED)) {
    return 'COMPETENT';
  }
  if (statuses.some((s) => s === outcome_status_enum.FAILED)) {
    return 'NOT_YET_COMPETENT';
  }
  const assessed = statuses.some(
    (s) => s && s !== outcome_status_enum.NOT_YET_ASSESSED,
  );
  return assessed ? 'IN_PROGRESS' : 'NOT_ASSESSED';
}

const emptyCount = (): ProgressCount => ({
  competenciesDone: 0,
  competenciesTotal: 0,
  outcomesDone: 0,
  outcomesTotal: 0,
});

export function addCounts(a: ProgressCount, b: ProgressCount): ProgressCount {
  return {
    competenciesDone: a.competenciesDone + b.competenciesDone,
    competenciesTotal: a.competenciesTotal + b.competenciesTotal,
    outcomesDone: a.outcomesDone + b.outcomesDone,
    outcomesTotal: a.outcomesTotal + b.outcomesTotal,
  };
}

/** Pass only active competencies with their active outcomes. */
export function traineeProgress(
  competencies: ProgressCompetency[],
  results: ResultMap,
): TraineeProgress {
  const byCategory = new Map(CATEGORY_ORDER.map((c) => [c, emptyCount()]));
  const perCompetency = competencies.map((competency) => {
    const statuses = competency.outcomeIds.map((id) => results.get(id));
    const result = competencyResult(statuses);
    const count = byCategory.get(competency.category) as ProgressCount;
    count.competenciesTotal += 1;
    count.competenciesDone += result === 'COMPETENT' ? 1 : 0;
    count.outcomesTotal += statuses.length;
    count.outcomesDone += statuses.filter(
      (s) => s === outcome_status_enum.PASSED,
    ).length;
    return { competencyId: competency.competencyId, result };
  });

  const categories = CATEGORY_ORDER.map((category) => ({
    category,
    ...(byCategory.get(category) as ProgressCount),
  }));
  return {
    overall: categories.reduce<ProgressCount>(addCounts, emptyCount()),
    byCategory: categories,
    competencies: perCompetency,
  };
}
