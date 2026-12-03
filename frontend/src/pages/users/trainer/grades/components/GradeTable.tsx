import { Download, History } from 'lucide-react'
import {
  COMPETENCY_RESULT_LABELS,
  METHOD_LABELS,
  STATUS_WORDS,
  type CompetencyResult,
  type GradeMatrix,
  type MatrixTrainee,
  type OutcomeResultStatus,
} from '../../../../../types/grades.type'
import { enumLabel } from '../../../../../components/trainee-information/format'
import { CATEGORY_LABELS } from '../../../../../types/competency.type'
import ProgressBar from './ProgressBar'
import { CATEGORY_LOOK } from '../../shared/category-looks'
import { RESULT_LOOK, STATUS_LOOK } from './grade-looks'
import { cardClass, primaryButtonClass, secondaryButtonClass } from '../../shared/form-styles'

const LEGEND: OutcomeResultStatus[] = ['PASSED', 'FAILED', 'PENDING', 'NOT_YET_ASSESSED']
const checkboxClass = 'h-4 w-4 shrink-0 accent-blue-900'
/** Short words for the competency result column. The full words are in its tooltip. */
const RESULT_SHORT: Record<CompetencyResult, string> = {
  COMPETENT: 'Competent',
  NOT_YET_COMPETENT: 'NYC',
  IN_PROGRESS: 'In progress',
  NOT_ASSESSED: 'Not yet',
  NO_OUTCOMES: 'No outcomes',
}
/** A line between competencies, so each group reads as one block. */
const groupEdge = 'border-l border-slate-200'

interface GradeTableProps {
  matrix: GradeMatrix
  trainees: MatrixTrainee[]
  picked: string[]
  onPick: (ids: string[]) => void
  onGrade: (ids: string[], outcomeId?: string) => void
  onHistory: (trainee: MatrixTrainee) => void
  /** Downloads the whole batch as a CSV file. */
  onExport: () => void
  exporting: boolean
}

/** Trainees down the side, learning outcomes across, grouped by competency. */
export default function GradeTable({ matrix, trainees, picked, onPick, onGrade, onHistory, onExport, exporting }: GradeTableProps) {
  const columns = matrix.competencies
  const canGrade = matrix.batch.canGrade
  const gradable = trainees.filter((t) => t.enrollmentStatus === 'ENROLLED')
  const results = new Map(matrix.results.map((r) => [`${r.enrollmentId}:${r.outcomeId}`, r]))
  const hasOutcomes = columns.some((c) => c.outcomes.length > 0)

  return (
    <section aria-label="Grade sheet" className={cardClass}>
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
        <div>
          <h2 className="font-semibold text-slate-900">Grade sheet</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            {trainees.length} {trainees.length === 1 ? 'trainee' : 'trainees'}
            {canGrade && hasOutcomes && ' · Select a cell to grade it, or tick several trainees'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onExport}
            disabled={exporting}
            title="Download the whole batch as a CSV file"
            className={secondaryButtonClass}
          >
            <Download size={15} aria-hidden="true" />
            {exporting ? 'Exporting...' : 'Export CSV'}
          </button>
          {canGrade && hasOutcomes && (
            <button type="button" disabled={picked.length === 0} onClick={() => onGrade(picked)} className={primaryButtonClass}>
              Grade selected ({picked.length})
            </button>
          )}
        </div>
      </div>

      <ul aria-label="Legend" className="flex flex-wrap gap-x-5 gap-y-2 border-b border-slate-200 bg-slate-50/60 px-5 py-2.5">
        {LEGEND.map((status) => {
          const { icon: Icon, classes, abbr } = STATUS_LOOK[status]
          return (
            <li key={status} className="flex items-center gap-2 text-xs text-slate-600">
              <span className={`inline-flex h-6 min-w-6 items-center justify-center gap-1 border px-1.5 text-[11px] font-bold ${classes}`}>
                <Icon size={11} aria-hidden="true" />
                {abbr}
              </span>
              {STATUS_WORDS[status].long}
            </li>
          )
        })}
        <li className="text-xs text-slate-500">Point at a cell or heading for details</li>
      </ul>

      <div className="relative max-h-[70vh] overflow-auto">
        <table className="w-max min-w-full border-separate border-spacing-0 text-left text-sm">
          <thead className="sticky top-0 z-20 bg-white">
            <tr>
              <th
                rowSpan={2}
                scope="col"
                className="sticky left-0 z-10 w-44 min-w-44 border-b border-r border-slate-200 bg-white px-3 py-2.5 align-bottom sm:w-64 sm:min-w-64 sm:px-4"
              >
                <label className="flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {canGrade && (
                    <input
                      type="checkbox"
                      className={checkboxClass}
                      aria-label="Select every enrolled trainee shown"
                      checked={gradable.length > 0 && gradable.every((t) => picked.includes(t.enrollmentId))}
                      onChange={(e) => onPick(e.target.checked ? gradable.map((t) => t.enrollmentId) : [])}
                    />
                  )}
                  Trainee
                </label>
              </th>
              {columns.map((c) => (
                <th
                  key={c.id}
                  colSpan={c.outcomes.length + 1}
                  scope="colgroup"
                  title={`${CATEGORY_LABELS[c.category]} · ${c.code} · ${c.title}`}
                  className={`${groupEdge} border-b border-slate-200 bg-white px-3 pb-1.5 pt-2.5 align-top font-normal`}
                >
                  <span className="flex items-center gap-1.5">
                    <span className={`px-1.5 py-px text-[10px] font-bold uppercase tracking-wide ${CATEGORY_LOOK[c.category].tag}`}>
                      {CATEGORY_LABELS[c.category]}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">{c.code}</span>
                  </span>
                  <span className="mt-1 line-clamp-2 max-w-[18rem] text-xs font-semibold leading-snug text-slate-800">{c.title}</span>
                </th>
              ))}
            </tr>
            <tr>
              {columns.flatMap((c) => [
                ...c.outcomes.map((o, index) => (
                  <th
                    key={o.id}
                    scope="col"
                    title={`Learning outcome ${o.number}: ${o.description}`}
                    className={`${index === 0 ? groupEdge : ''} w-14 min-w-14 cursor-help border-b border-slate-200 bg-white px-1 pb-2 text-center align-bottom text-[11px] font-semibold text-slate-500`}
                  >
                    <span aria-hidden="true">LO {o.number}</span>
                    <span className="sr-only">
                      {c.code} learning outcome {o.number}: {o.description}
                    </span>
                  </th>
                )),
                <th
                  key={`${c.id}-result`}
                  scope="col"
                  className={`${c.outcomes.length === 0 ? groupEdge : ''} w-24 min-w-24 border-b border-slate-200 bg-slate-50 px-2 pb-2 text-center align-bottom text-[11px] font-semibold text-slate-500`}
                >
                  Result
                </th>,
              ])}
            </tr>
          </thead>
          <tbody>
            {trainees.map((t) => {
              const enrolled = t.enrollmentStatus === 'ENROLLED'
              const selected = picked.includes(t.enrollmentId)
              const rowTone = selected ? 'bg-blue-50' : 'bg-white group-hover:bg-slate-50'
              const { overall, byCategory } = t.progress
              const categories = byCategory.filter((c) => c.competenciesTotal > 0)
              return (
                <tr key={t.enrollmentId} className="group">
                  <th scope="row" className={`sticky left-0 z-10 border-b border-r border-slate-200 px-3 py-2.5 align-middle font-normal sm:px-4 ${rowTone}`}>
                    <div className="flex items-start gap-3">
                      {canGrade && (
                        <input
                          type="checkbox"
                          className={`mt-1 ${checkboxClass}`}
                          aria-label={`Select ${t.name}`}
                          disabled={!enrolled}
                          checked={selected}
                          onChange={(e) =>
                            onPick(e.target.checked ? [...picked, t.enrollmentId] : picked.filter((id) => id !== t.enrollmentId))
                          }
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="truncate font-semibold text-slate-900">{t.name}</span>
                          <button
                            type="button"
                            title="Assessment history"
                            aria-label={`Assessment history of ${t.name}`}
                            onClick={() => onHistory(t)}
                            className="shrink-0 p-0.5 text-slate-400 transition hover:text-blue-900 focus-visible:outline-2 focus-visible:outline-blue-900"
                          >
                            <History size={15} aria-hidden="true" />
                          </button>
                        </div>
                        <span className="block text-xs text-slate-500">
                          {t.systemId}
                          {!enrolled && ` · ${enumLabel(t.enrollmentStatus)}`}
                        </span>
                        <div
                          className="mt-2 flex items-center gap-2 text-xs text-slate-600"
                          title={categories
                            .map((c) => `${CATEGORY_LABELS[c.category]}: ${c.competenciesDone}/${c.competenciesTotal} competencies, ${c.outcomesDone}/${c.outcomesTotal} outcomes`)
                            .join('\n')}
                        >
                          <ProgressBar done={overall.competenciesDone} total={overall.competenciesTotal} className="flex-1" />
                          <span className="shrink-0">
                            <span className="font-semibold text-slate-900">
                              {overall.competenciesDone}/{overall.competenciesTotal}
                            </span>{' '}
                            done
                          </span>
                        </div>
                        <p className="mt-1 hidden text-[11px] text-slate-500 sm:block">
                          {categories.map((c, i) => (
                            <span key={c.category}>
                              {i > 0 && <span aria-hidden="true"> · </span>}
                              {CATEGORY_LABELS[c.category]} {c.competenciesDone}/{c.competenciesTotal}
                              <span className="sr-only">
                                {' '}
                                competencies, {c.outcomesDone} of {c.outcomesTotal} learning outcomes
                              </span>
                            </span>
                          ))}
                        </p>
                      </div>
                    </div>
                  </th>
                  {columns.flatMap((c) => [
                    ...c.outcomes.map((o, index) => {
                      const result = results.get(`${t.enrollmentId}:${o.id}`)
                      const status = result?.status ?? 'NOT_YET_ASSESSED'
                      const { icon: Icon, classes, abbr } = STATUS_LOOK[status]
                      const words = STATUS_WORDS[status].long
                      const method = result?.method ? `, ${METHOD_LABELS[result.method]}` : ''
                      return (
                        <td key={o.id} className={`${index === 0 ? groupEdge : ''} border-b border-slate-100 px-1 py-2.5 text-center align-middle ${rowTone}`}>
                          <button
                            type="button"
                            title={`${words}${method}\nLO ${o.number}: ${o.description}`}
                            aria-label={`${t.name}, ${c.code} outcome ${o.number}: ${words}${method}`}
                            onClick={() => onGrade([t.enrollmentId], o.id)}
                            className={`mx-auto flex h-8 w-12 items-center justify-center gap-0.5 border text-[11px] font-bold transition hover:border-blue-900 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-blue-900 ${classes}`}
                          >
                            <Icon size={12} aria-hidden="true" />
                            {abbr}
                          </button>
                        </td>
                      )
                    }),
                    <td
                      key={`${c.id}-result`}
                      className={`${c.outcomes.length === 0 ? groupEdge : ''} border-b border-slate-100 bg-slate-50 px-2 py-2.5 text-center align-middle`}
                    >
                      {(() => {
                        const value = t.progress.competencies.find((x) => x.competencyId === c.id)?.result ?? 'NO_OUTCOMES'
                        return (
                          <span
                            title={COMPETENCY_RESULT_LABELS[value]}
                            className={`inline-block whitespace-nowrap px-2 py-1 text-[11px] font-semibold ${RESULT_LOOK[value]}`}
                          >
                            <span className="sr-only">{c.code} result: </span>
                            <span aria-hidden="true">{RESULT_SHORT[value]}</span>
                            <span className="sr-only">{COMPETENCY_RESULT_LABELS[value]}</span>
                          </span>
                        )
                      })()}
                    </td>,
                  ])}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
