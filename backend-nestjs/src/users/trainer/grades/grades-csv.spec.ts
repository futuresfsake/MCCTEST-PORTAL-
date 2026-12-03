import { traineeProgress } from '../../../competency/competency-progress';
import { csvValue, exportFileName, gradeSheetCsv } from './grades-csv';

const C1 = 'comp-1';
const C2 = 'comp-2';
const competencies = [
  {
    id: C1,
    category: 'BASIC' as const,
    code: 'BAS-1',
    outcomes: [
      { id: 'lo-1', number: 1 },
      { id: 'lo-2', number: 2 },
    ],
  },
  {
    id: C2,
    category: 'CORE' as const,
    code: 'CORE-1',
    outcomes: [{ id: 'lo-3', number: 1 }],
  },
];
const progressInput = competencies.map((c) => ({
  competencyId: c.id,
  category: c.category,
  outcomeIds: c.outcomes.map((o) => o.id),
}));
const results = [
  {
    enrollment_id: 'e1',
    learning_outcome_id: 'lo-1',
    status: 'PASSED' as const,
  },
  {
    enrollment_id: 'e1',
    learning_outcome_id: 'lo-2',
    status: 'PASSED' as const,
  },
  {
    enrollment_id: 'e1',
    learning_outcome_id: 'lo-3',
    status: 'FAILED' as const,
  },
  {
    enrollment_id: 'e2',
    learning_outcome_id: 'lo-1',
    status: 'PENDING' as const,
  },
];
const trainee = (id: string, name: string, systemId: string) => ({
  enrollmentId: id,
  enrollmentStatus: 'ENROLLED' as const,
  name,
  systemId,
  progress: traineeProgress(
    progressInput,
    new Map(
      results
        .filter((r) => r.enrollment_id === id)
        .map((r) => [r.learning_outcome_id, r.status]),
    ),
  ),
});
const sheet = {
  competencies,
  results,
  trainees: [
    trainee('e1', 'Dela Cruz, Paolo', 'S-01'),
    trainee('e2', 'Peña, "Niño", Jr.', 'S-02'),
  ],
};

/** Reads the CSV back, handling quoted values. */
function parse(text: string): string[][] {
  return text
    .replace(/^\uFEFF/, '')
    .trimEnd()
    .split('\r\n')
    .map((line) =>
      [...line.matchAll(/"((?:[^"]|"")*)"/g)].map((m) =>
        m[1].replace(/""/g, '"'),
      ),
    );
}

describe('gradeSheetCsv', () => {
  const csv = gradeSheetCsv(sheet);
  const [header, first, second] = parse(csv);

  it('starts with a byte-order mark and uses CRLF line ends', () => {
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv.split('\r\n')).toHaveLength(4);
  });

  it('has one column per active outcome and per competency, in sheet order', () => {
    expect(header).toEqual([
      'System ID',
      'Trainee',
      'Enrollment status',
      'BAS-1 LO 1',
      'BAS-1 LO 2',
      'BAS-1 result',
      'CORE-1 LO 1',
      'CORE-1 result',
      'Competencies done',
      'Competencies total',
      'Outcomes done',
      'Outcomes total',
      'Basic competencies done',
      'Basic competencies total',
      'Common competencies done',
      'Common competencies total',
      'Core competencies done',
      'Core competencies total',
    ]);
  });

  it('writes results and totals in full words, matching the shared progress', () => {
    expect(first).toEqual([
      'S-01',
      'Dela Cruz, Paolo',
      'Enrolled',
      'Competent',
      'Competent',
      'Competent',
      'Not Yet Competent',
      'Not Yet Competent',
      '1',
      '2',
      '2',
      '3',
      '1',
      '1',
      '0',
      '0',
      '0',
      '1',
    ]);
    expect(second.slice(3, 8)).toEqual([
      'In progress',
      'Not yet assessed',
      'In progress',
      'Not yet assessed',
      'Not yet assessed',
    ]);
  });

  it('keeps commas, quotes and accented letters intact', () => {
    expect(second[1]).toBe('Peña, "Niño", Jr.');
    expect(second).toHaveLength(header.length);
  });
});

describe('csvValue', () => {
  it.each(['=SUM(A1)', '+1', '-2+3', '@cmd', '\tx'])(
    'makes %p safe so it is not run as a formula',
    (value) => {
      expect(csvValue(value)).toBe(`"'${value}"`);
    },
  );

  it('leaves numbers and ordinary text alone', () => {
    expect(csvValue(3)).toBe('"3"');
    expect(csvValue('Competent')).toBe('"Competent"');
  });
});

describe('exportFileName', () => {
  it('uses the batch name and date, with safe characters only', () => {
    expect(exportFileName('Cookery 2026 Batch A', '2026-12-01')).toBe(
      'Cookery-2026-Batch-A_grades_2026-12-01.csv',
    );
    expect(exportFileName('Niño / "Batch" 1', '2026-12-01')).toBe(
      'Nino-Batch-1_grades_2026-12-01.csv',
    );
    expect(exportFileName('***', '2026-12-01')).toBe(
      'batch_grades_2026-12-01.csv',
    );
  });
});
