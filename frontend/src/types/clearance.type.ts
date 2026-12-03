// Mirrors the clearance request API (backend-nestjs/src/clearance).

export type ClearanceStatus =
  | 'PENDING_VALIDATION'
  | 'TRAINER_VALIDATED'
  | 'REGISTRAR_VALIDATED'
  | 'PROCESSED'
  | 'RELEASED'
  | 'REJECTED'
  | 'CANCELLED'

export type CertificateType = 'COC' | 'COT' | 'OTHER'

export interface ClearanceCertificate {
  type: CertificateType
  otherSpecify: string | null
}

/** The read-only part of the form, filled in by the system. */
export interface ClearanceFormInfo {
  enrollmentId: string
  enrollmentStatus: string
  programName: string
  batchName: string
  dateCompleted: string | null
  trainerName: string | null
  trainee: {
    name: string | null
    systemId: string | null
    contactNumber: string
    address: string
  }
}

export interface ClearanceFormOption extends ClearanceFormInfo {
  openRequestId: string | null
}

export interface ClearanceListItem {
  id: string
  controlNumber: string | null
  status: ClearanceStatus
  requestedAt: string
  certificates: ClearanceCertificate[]
  programName: string
  batchName: string
}

export interface ClearanceStage {
  by: string | null
  at: string | null
}

export interface ClearanceHistoryEntry {
  id: string
  oldStatus: ClearanceStatus | null
  newStatus: ClearanceStatus
  changedAt: string
  remarks: string | null
  changedBy: { name: string | null; role: string }
}

export interface ClearanceDetail {
  id: string
  controlNumber: string | null
  status: ClearanceStatus
  requestedAt: string
  purpose: string
  certified: boolean
  certifiedAt: string | null
  certificates: ClearanceCertificate[]
  form: ClearanceFormInfo
  clearanceStatus: 'NOT_CLEARED' | 'PENDING' | 'CLEARED' | null
  idSurrendered: boolean
  scheduleReleaseDate: string | null
  dateReleased: string | null
  stages: {
    trainer: ClearanceStage
    registrar: ClearanceStage
    encoder: ClearanceStage
    release: ClearanceStage
  }
  history: ClearanceHistoryEntry[]
}

export interface ClearanceListResponse {
  data: ClearanceListItem[]
  meta: { page: number; limit: number; total: number; totalPages: number }
}

export interface CreateClearanceInput {
  enrollment_id: string
  certificates: CertificateType[]
  other_specify?: string
  purpose_of_request: string
  certified: boolean
}

// ---- Trainer (MP-61)

/** The trainer's list views. `DECIDED` is the Request history table. */
export type TrainerClearanceView = 'WAITING' | 'ALL' | 'VALIDATED_BY_ME' | 'REJECTED_BY_ME' | 'DECIDED'

export interface TrainerClearanceListItem extends ClearanceListItem {
  trainee: { name: string | null; systemId: string | null }
  /** This trainer's own decision, read from the history. */
  myDecision: { decision: 'VALIDATED' | 'REJECTED'; at: string } | null
}

export interface TrainerClearanceListResponse {
  data: TrainerClearanceListItem[]
  meta: { page: number; limit: number; total: number; totalPages: number }
}

export interface TrainerClearanceChecks {
  hoursComplete: boolean
  assessmentsComplete: boolean
  portfolioSubmitted: boolean
  toolsReturned: boolean
}

/** What the system already knows about the first two checks (T-45). Information only. */
export interface TrainerClearanceEvidence {
  attendance: {
    sessionsRecorded: number
    hoursCompleted: number
    programHours: number | null
    percentage: number | null
  }
  assessments: {
    /** Active outcomes with a result. 0 means nothing is graded yet. Missing from an older API. */
    outcomesRecorded?: number
    outcomesCompetent: number
    outcomesTotal: number
    competenciesCompetent: number
    competenciesTotal: number
  }
}

export interface TrainerClearanceDetail extends ClearanceDetail {
  /** Missing from an API older than T-45. */
  evidence?: TrainerClearanceEvidence
  canDecide: boolean
  trainerChecks: TrainerClearanceChecks
  trainerRemarks: string | null
}

export interface TrainerClearanceFilterOptions {
  views: TrainerClearanceView[]
  batches: { id: string; batchName: string; programName: string }[]
}

export type TrainerClearanceDecision = 'VALIDATE' | 'REJECT'

export interface TrainerClearanceDecisionInput extends Partial<TrainerClearanceChecks> {
  decision: TrainerClearanceDecision
  remarks?: string
}
