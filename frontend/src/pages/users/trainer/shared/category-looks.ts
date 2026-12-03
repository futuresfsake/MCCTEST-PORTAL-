import type { CompetencyCategory } from '../../../../types/competency.type'

export const CATEGORY_LOOK: Record<CompetencyCategory, { tag: string; accent: string }> = {
  BASIC: { tag: 'bg-sky-50 text-sky-800', accent: 'border-l-sky-500' },
  COMMON: { tag: 'bg-indigo-50 text-indigo-800', accent: 'border-l-indigo-500' },
  CORE: { tag: 'bg-blue-100 text-blue-900', accent: 'border-l-blue-900' },
}
