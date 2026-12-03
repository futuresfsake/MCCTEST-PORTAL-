import { Check, Clock, Minus, X } from 'lucide-react'
import type { CompetencyResult, OutcomeResultStatus } from '../../../../../types/grades.type'

/**
 * Colour, icon and abbreviation of a result. Shared so the grid, the legend and
 * the dialogs agree. The grid shows the abbreviation; the legend spells it out.
 */
export const STATUS_LOOK: Record<OutcomeResultStatus, { icon: typeof Check; classes: string; abbr: string }> = {
  PASSED: { icon: Check, classes: 'border-green-200 bg-green-50 text-green-800', abbr: 'C' },
  FAILED: { icon: X, classes: 'border-red-200 bg-red-50 text-red-800', abbr: 'NYC' },
  PENDING: { icon: Clock, classes: 'border-amber-200 bg-amber-50 text-amber-800', abbr: 'IP' },
  NOT_YET_ASSESSED: { icon: Minus, classes: 'border-dashed border-slate-300 bg-white text-slate-400', abbr: '' },
}

export const RESULT_LOOK: Record<CompetencyResult, string> = {
  COMPETENT: 'bg-green-100 text-green-800',
  NOT_YET_COMPETENT: 'bg-red-100 text-red-800',
  IN_PROGRESS: 'bg-amber-100 text-amber-800',
  NOT_ASSESSED: 'bg-slate-100 text-slate-600',
  NO_OUTCOMES: 'text-slate-500',
}
