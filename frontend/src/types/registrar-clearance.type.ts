import type { ClearanceCertificate, ClearanceStatus } from './clearance.type'

export type RegistrarClearanceFilter = 'WAITING' | 'ALL' | 'VALIDATED' | 'REJECTED'
export type RegistrarClearanceHistoryFilter =
  | 'ALL'
  | 'REGISTRAR_VALIDATED'
  | 'REJECTED'

export interface RegistrarClearanceListItem {
  id: string
  controlNumber: string | null
  status: ClearanceStatus
  requestedAt: string
  certificates: ClearanceCertificate[]
  programId: string
  programName: string
  batchId: string
  batchName: string
  trainee: { name: string | null; systemId: string | null }
}

export interface RegistrarClearanceListResponse {
  data: RegistrarClearanceListItem[]
  meta: { page: number; limit: number; total: number; totalPages: number }
}

export interface RegistrarClearanceFilterOptions {
  programs: { id: string; name: string }[]
  batches: { id: string; name: string; programId: string }[]
}

export interface RegistrarClearancePayment {
  orNumber: string
  paymentDate: string
  amount: string
  method: 'CASH' | 'GCASH' | 'BANK_TRANSFER' | 'CHECK'
  reason:
    | 'ENROLLMENT'
    | 'PROCESSING_FEE'
    | 'UNIFORM_ID_FEE'
    | 'ASSESSMENT_DEPOSIT'
    | 'EXTERNAL_FEES'
}

export interface RegistrarClearanceDetail extends RegistrarClearanceListItem {
  purpose: string
  certified: boolean
  certifiedAt: string | null
  form: {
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
  clearanceStatus: 'NOT_CLEARED' | 'PENDING' | 'CLEARED' | null
  surrenderedId: boolean
  financesCleared: boolean
  documentsSubmitted: boolean
  trainer: {
    by: string | null
    at: string | null
    remarks: string | null
    checks: {
      hoursComplete: boolean
      assessmentsComplete: boolean
      portfolioSubmitted: boolean
      toolsReturned: boolean
    }
  }
  registrar: { by: string | null; at: string | null; remarks: string | null }
  payments: RegistrarClearancePayment[]
  requirements: {
    submitted: number
    total: number
    items: { key: string; label: string; submitted: boolean }[]
  }
  uniformDistribution: {
    uniformGiven: boolean
    idCardGiven: boolean
    sizeIssued: string | null
    distributedAt: string | null
    remarks: string | null
  }
  stages: {
    trainer: { by: string | null; at: string | null }
    registrar: { by: string | null; at: string | null }
    encoder: { by: string | null; at: string | null }
    release: { by: string | null; at: string | null }
  }
  history: {
    id: string
    oldStatus: ClearanceStatus | null
    newStatus: ClearanceStatus
    changedAt: string
    remarks: string | null
    changedBy: { name: string | null; role: string }
  }[]
}

export interface RegistrarClearanceDecision {
  action: 'VALIDATE' | 'REJECT'
  surrenderedId: boolean
  financesCleared: boolean
  documentsSubmitted: boolean
  remarks?: string
}
