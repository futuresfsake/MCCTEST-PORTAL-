export type ImportOutcome =
  | 'VALID'
  | 'CLEANED'
  | 'WARNING'
  | 'REJECTED'
  | 'EXISTING_IN_SYSTEM'
  | 'DUPLICATE_IN_FILE'

export interface ImportIssue {
  field: string
  level: 'error' | 'warning' | 'cleaned'
  message: string
}

export interface ImportPreviewRow {
  excelRow: number
  outcome: ImportOutcome
  /** What the system already has for this person (DI-9). */
  statusInSystem: string
  issues: ImportIssue[]
  lastName: string
  firstName: string
  middleName: string
  dateOfBirth: string
  contactNumber: string
  trainingStart: string
  trainingEnd: string
  schedule: string
  hours: string
}

export interface ImportCounts {
  total: number
  ready: number
  valid: number
  cleaned: number
  warnings: number
  rejected: number
  existing: number
  duplicates: number
  skipped: number
}

export interface ImportPreview {
  fileName: string
  sheetName: string
  title: string
  program: { name: string; totalHours: number | null }
  ignoredColumns: string[]
  skippedRows: number[]
  counts: ImportCounts
  rows: ImportPreviewRow[]
}

export interface ImportResult {
  id: string
  importedAt: string
  fileName: string
  program: string
  inserted: number
  notImported: number
  counts: ImportCounts
}

export interface ImportHistoryItem {
  id: string
  importedAt: string
  importedBy: string
  importedByUsername: string | null
  fileName: string
  program: string
  totalRows: number
  inserted: number
  rejected: number
}

export interface ImportHistoryPage {
  total: number
  page: number
  limit: number
  items: ImportHistoryItem[]
}

export const IMPORTABLE_OUTCOMES: ImportOutcome[] = ['VALID', 'CLEANED', 'WARNING']

export const OUTCOME_LABELS: Record<ImportOutcome, string> = {
  VALID: 'Ready',
  CLEANED: 'Ready, cleaned',
  WARNING: 'Ready, check',
  REJECTED: 'Rejected',
  EXISTING_IN_SYSTEM: 'Already in system',
  DUPLICATE_IN_FILE: 'Repeated in file',
}
