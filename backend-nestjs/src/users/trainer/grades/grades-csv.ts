import {
  competency_category_enum,
  enrollment_status_enum,
  outcome_status_enum,
} from '../../../generated/prisma/enums';
import type {
  CompetencyResult,
  TraineeProgress,
} from '../../../competency/competency-progress';

/** What the CSV needs from the grade sheet. */
export interface CsvSheet {
  competencies: {
    id: string;
    category: competency_category_enum;
    code: string;
    outcomes: { id: string; number: number }[];
  }[];
  trainees: {
    enrollmentId: string;
    enrollmentStatus: enrollment_status_enum;
    name: string;
    systemId: string | null;
    progress: TraineeProgress;
  }[];
  results: {
    enrollment_id: string;
    learning_outcome_id: string;
    status: outcome_status_enum;
  }[];
}

const STATUS_WORDS: Record<outcome_status_enum, string> = {
  PASSED: 'Competent',
  FAILED: 'Not Yet Competent',
  PENDING: 'In progress',
  NOT_YET_ASSESSED: 'Not yet assessed',
};

const RESULT_WORDS: Record<CompetencyResult, string> = {
  COMPETENT: 'Competent',
  NOT_YET_COMPETENT: 'Not Yet Competent',
  IN_PROGRESS: 'In progress',
  NOT_ASSESSED: 'Not yet assessed',
  NO_OUTCOMES: 'No outcomes set',
};

const CATEGORY_WORDS: Record<competency_category_enum, string> = {
  BASIC: 'Basic',
  COMMON: 'Common',
  CORE: 'Core',
};

/** Lets Excel read UTF-8, so names such as "Ñ" show correctly. */
const BYTE_ORDER_MARK = '\uFEFF';

/**
 * One CSV value. Every value is quoted. A value a spreadsheet could run as a
 * formula gets a leading apostrophe, so it is always shown as text.
 */
export function csvValue(value: string | number): string {
  let text = String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
}

const words = (value: string) =>
  value.charAt(0) + value.slice(1).toLowerCase().replace(/_/g, ' ');

/** The grade sheet as CSV text: one row per trainee, in the sheet order. */
export function gradeSheetCsv(sheet: CsvSheet): string {
  const results = new Map(
    sheet.results.map((r) => [
      `${r.enrollment_id}:${r.learning_outcome_id}`,
      r.status,
    ]),
  );
  const categories = Object.keys(CATEGORY_WORDS) as competency_category_enum[];

  const header = [
    'System ID',
    'Trainee',
    'Enrollment status',
    ...sheet.competencies.flatMap((c) => [
      ...c.outcomes.map((o) => `${c.code} LO ${o.number}`),
      `${c.code} result`,
    ]),
    'Competencies done',
    'Competencies total',
    'Outcomes done',
    'Outcomes total',
    ...categories.flatMap((c) => [
      `${CATEGORY_WORDS[c]} competencies done`,
      `${CATEGORY_WORDS[c]} competencies total`,
    ]),
  ];

  const rows = sheet.trainees.map((t) => {
    const byCompetency = new Map(
      t.progress.competencies.map((c) => [c.competencyId, c.result]),
    );
    const byCategory = new Map(
      t.progress.byCategory.map((c) => [c.category, c]),
    );
    return [
      t.systemId ?? '',
      t.name,
      words(t.enrollmentStatus),
      ...sheet.competencies.flatMap((c) => [
        ...c.outcomes.map(
          (o) =>
            STATUS_WORDS[
              results.get(`${t.enrollmentId}:${o.id}`) ??
                outcome_status_enum.NOT_YET_ASSESSED
            ],
        ),
        RESULT_WORDS[byCompetency.get(c.id) ?? 'NO_OUTCOMES'],
      ]),
      t.progress.overall.competenciesDone,
      t.progress.overall.competenciesTotal,
      t.progress.overall.outcomesDone,
      t.progress.overall.outcomesTotal,
      ...categories.flatMap((c) => [
        byCategory.get(c)?.competenciesDone ?? 0,
        byCategory.get(c)?.competenciesTotal ?? 0,
      ]),
    ];
  });

  return (
    BYTE_ORDER_MARK +
    [header, ...rows].map((row) => row.map(csvValue).join(',')).join('\r\n') +
    '\r\n'
  );
}

/** A file name built from the batch name and the date, safe on every system. */
export function exportFileName(batchName: string, date: string): string {
  const name =
    batchName
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'batch';
  return `${name}_grades_${date}.csv`;
}
