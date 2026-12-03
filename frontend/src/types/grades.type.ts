/** The grading of a batch. */

import type { CompetencyCategory } from './competency.type'

export type AssessmentMethod = 'WRITTEN' | 'PRACTICAL' | 'ORAL'
export type SaveableStatus = 'PASSED' | 'FAILED' | 'PENDING'
export type OutcomeResultStatus = SaveableStatus | 'NOT_YET_ASSESSED'
export type CompetencyResult =
  | 'COMPETENT'
  | 'NOT_YET_COMPETENT'
  | 'IN_PROGRESS'
  | 'NOT_ASSESSED'
  | 'NO_OUTCOMES'

export const METHODS: readonly AssessmentMethod[] = ['WRITTEN', 'PRACTICAL', 'ORAL']
export const SAVEABLE_STATUSES: readonly SaveableStatus[] = ['PASSED', 'FAILED', 'PENDING']

export const METHOD_LABELS: Record<AssessmentMethod, string> = {
  WRITTEN: 'Written',
  PRACTICAL: 'Practical',
  ORAL: 'Oral',
}
/** `short` is shown on the matrix and badges, `long` in text and tooltips. */
export const STATUS_WORDS: Record<OutcomeResultStatus, { short: string; long: string }> = {
  PASSED: { short: 'Competent', long: 'Competent' },
  FAILED: { short: 'NYC', long: 'Not Yet Competent' },
  PENDING: { short: 'In progress', long: 'In progress' },
  NOT_YET_ASSESSED: { short: 'Not assessed', long: 'Not yet assessed' },
}
export const COMPETENCY_RESULT_LABELS: Record<CompetencyResult, string> = {
  COMPETENT: 'Competent',
  NOT_YET_COMPETENT: 'Not Yet Competent',
  IN_PROGRESS: 'In progress',
  NOT_ASSESSED: 'Not yet assessed',
  NO_OUTCOMES: 'No outcomes set',
}

/** Same limits as the API. */
export const RESULT_LIMITS = {
  remarks: 500,
  reasonMin: 5,
  reasonMax: 500,
}

export interface GradeBatch {
  id: string
  batchName: string
  status: 'OPEN' | 'ONGOING' | 'CLOSED' | 'CANCELLED'
  programName: string
}

export interface ProgressCount {
  competenciesDone: number
  competenciesTotal: number
  outcomesDone: number
  outcomesTotal: number
}

export interface MatrixCompetency {
  id: string
  category: CompetencyCategory
  code: string
  title: string
  outcomes: { id: string; number: number; description: string }[]
}

export interface MatrixTrainee {
  enrollmentId: string
  enrollmentStatus: string
  name: string
  systemId: string | null
  progress: {
    overall: ProgressCount
    byCategory: (ProgressCount & { category: CompetencyCategory })[]
    competencies: { competencyId: string; result: CompetencyResult }[]
  }
}

export interface OutcomeResult {
  enrollmentId: string
  outcomeId: string
  status: OutcomeResultStatus
  method: AssessmentMethod | null
  dateChecked: string | null
  remarks: string | null
  updatedAt: string
}

export interface GradeMatrix {
  batch: GradeBatch & { startDate: string; endDate: string; canGrade: boolean }
  today: string
  competencies: MatrixCompetency[]
  trainees: MatrixTrainee[]
  results: OutcomeResult[]
  totals: ProgressCount & {
    trainees: number
    byCategory: (ProgressCount & { category: CompetencyCategory })[]
  }
}

export interface Attempt {
  id: string
  outcomeId: string
  competencyCode: string
  outcomeNumber: number
  outcomeDescription: string
  /** The outcome or its competency is retired. */
  retired: boolean
  attempt: number
  status: OutcomeResultStatus
  method: AssessmentMethod | null
  dateChecked: string
  remarks: string | null
  reason: string | null
  assessedAt: string
  assessedBy: string
}

export interface ResultInput {
  enrollmentId: string
  outcomeId: string
  status: SaveableStatus
  method: AssessmentMethod | null
  dateChecked: string
  remarks: string | null
  reason: string | null
  expectedUpdatedAt: string | null
}
