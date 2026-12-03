import type {
  ClearanceDetail,
  ClearanceHistoryEntry,
  ClearanceStatus,
} from '../../types/clearance.type'
import type {
  ApprovalProgressStage,
  ApprovalStageState,
} from '../common/ApprovalProgress'

const LABELS = [
  'Request submitted',
  'Trainer validation',
  'Registrar validation',
  'Encoder processing',
  'Release',
] as const

type ValidationStatus = Extract<
  ClearanceStatus,
  'PENDING_VALIDATION' | 'TRAINER_VALIDATED' | 'REGISTRAR_VALIDATED' | 'PROCESSED'
>

const CURRENT_STAGE: Record<ValidationStatus, number> = {
  PENDING_VALIDATION: 1,
  TRAINER_VALIDATED: 2,
  REGISTRAR_VALIDATED: 3,
  PROCESSED: 4,
}

function rejectedStage(history: ClearanceHistoryEntry[]): number {
  const rejection = [...history].reverse().find((entry) => entry.newStatus === 'REJECTED')
  if (!rejection) return 1
  if (rejection.oldStatus === 'PENDING_VALIDATION') return 1
  if (rejection.oldStatus === 'TRAINER_VALIDATED') return 2
  if (rejection.oldStatus === 'REGISTRAR_VALIDATED') return 3
  return 4
}

function stageState(
  status: ClearanceStatus,
  index: number,
  rejectionIndex: number,
): ApprovalStageState {
  if (status === 'RELEASED') return 'done'
  if (status === 'CANCELLED') return 'skipped'
  if (status === 'REJECTED') {
    if (index < rejectionIndex) return 'done'
    if (index === rejectionIndex) return 'rejected'
    return 'skipped'
  }
  const current = CURRENT_STAGE[status as ValidationStatus]
  if (index < current) return 'done'
  if (index === current) return 'current'
  return 'upcoming'
}

export function buildClearanceApprovalProgress(
  detail: Pick<
    ClearanceDetail,
    'status' | 'stages' | 'history' | 'requestedAt' | 'purpose'
  >,
): ApprovalProgressStage[] {
  const firstEvent = detail.history[0]
  const rejection = [...detail.history].reverse().find((entry) => entry.newStatus === 'REJECTED')
  const rejectionIndex = rejectedStage(detail.history)
  const stageInfo = [
    { ...detail.stages.trainer },
    { ...detail.stages.registrar },
    { ...detail.stages.encoder },
    { ...detail.stages.release },
  ]

  return [
    {
      label: LABELS[0],
      state: 'done',
      actor: firstEvent?.changedBy.name ?? null,
      at: detail.requestedAt,
      note: detail.purpose,
      notePrefix: 'Purpose:',
    },
    ...LABELS.slice(1).map((label, offset) => {
      const index = offset + 1
      const state = stageState(detail.status, index, rejectionIndex)
      const rejectingStage = state === 'rejected' ? rejection : undefined
      const stage: ApprovalProgressStage = {
        label,
        state,
        actor: rejectingStage
          ? rejectingStage.changedBy.name
          : state === 'done'
            ? stageInfo[offset].by
            : null,
        at: rejectingStage
          ? rejectingStage.changedAt
          : state === 'done'
            ? stageInfo[offset].at
            : null,
        note: rejectingStage ? rejectingStage.remarks : null,
        notePrefix: 'Reason given:',
      }
      return stage
    }),
  ]
}
