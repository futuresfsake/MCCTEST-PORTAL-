/** The competencies and learning outcomes of a program. */

export type CompetencyCategory = 'BASIC' | 'COMMON' | 'CORE'

export const CATEGORIES: readonly CompetencyCategory[] = ['BASIC', 'COMMON', 'CORE']

export const CATEGORY_LABELS: Record<CompetencyCategory, string> = {
  BASIC: 'Basic',
  COMMON: 'Common',
  CORE: 'Core',
}
/** Same limits as the API. */
export const LIMITS = {
  code: 20,
  title: 200,
  sourceReference: 200,
  numberMax: 999,
  description: 500,
}

export interface SetupProgram {
  id: string
  name: string
  programCode: string
  competencies: number
  outcomes: number
  gradingStarted: boolean
}

export interface SetupOutcome {
  id: string
  number: number
  description: string
  active: boolean
  updatedAt: string
  results: number
}

export interface SetupCompetency {
  id: string
  category: CompetencyCategory
  code: string
  title: string
  sourceReference: string | null
  active: boolean
  updatedAt: string
  results: number
  outcomes: SetupOutcome[]
}

export interface ProgramStructure {
  program: { id: string; name: string; programCode: string }
  categories: { category: CompetencyCategory; competencies: SetupCompetency[] }[]
}

export interface ProgramImpact {
  trainees: number
  batches: number
  gradingStarted: boolean
}

export interface SetupHistoryEntry {
  id: string
  entityType: 'COMPETENCY' | 'OUTCOME'
  changeType: 'CREATED' | 'EDITED' | 'RETIRED' | 'REACTIVATED' | 'REORDERED' | 'DELETED'
  oldValues: Record<string, unknown> | null
  newValues: Record<string, unknown> | null
  changedAt: string
  changedBy: string
}

export interface SetupHistory {
  data: SetupHistoryEntry[]
  page: number
  total: number
  totalPages: number
}
