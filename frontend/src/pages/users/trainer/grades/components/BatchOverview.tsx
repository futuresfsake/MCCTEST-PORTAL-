import { CATEGORY_LABELS } from '../../../../../types/competency.type'
import type { GradeMatrix, ProgressCount } from '../../../../../types/grades.type'
import ProgressBar from './ProgressBar'
import { cardClass } from '../../shared/form-styles'

function Stat({ title, note, count }: { title: string; note?: string; count: ProgressCount }) {
  return (
    <li className={`${cardClass} p-5`}>
      <p className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          {title}
          <span className="sr-only">: </span>
        </span>
        {note && <span className="text-xs text-slate-500">{note}</span>}
      </p>
      <p className="mt-2">
        <span className="text-2xl font-bold text-slate-900">
          {count.competenciesDone}/{count.competenciesTotal}
        </span>{' '}
        <span className="text-sm text-slate-600">competencies</span>
      </p>
      <ProgressBar done={count.competenciesDone} total={count.competenciesTotal} className="mt-3" />
      <p className="mt-2 text-xs text-slate-500">
        {count.outcomesDone}/{count.outcomesTotal} outcomes Competent
      </p>
    </li>
  )
}

/** How far the whole batch is, overall and in each category. */
export default function BatchOverview({ totals }: { totals: GradeMatrix['totals'] }) {
  return (
    <ul aria-label="Batch progress" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Stat title="Whole batch" note={`${totals.trainees} enrolled`} count={totals} />
      {totals.byCategory
        .filter((c) => c.competenciesTotal > 0)
        .map((c) => (
          <Stat key={c.category} title={CATEGORY_LABELS[c.category]} count={c} />
        ))}
    </ul>
  )
}
