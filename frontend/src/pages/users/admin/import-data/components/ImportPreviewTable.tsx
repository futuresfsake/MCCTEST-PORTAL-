import { useMemo, useState } from 'react'
import type { ImportOutcome, ImportPreviewRow } from '../../../../../types/data-import.type'
import { IMPORTABLE_OUTCOMES, OUTCOME_LABELS } from '../../../../../types/data-import.type'

type Filter = 'all' | 'ready' | 'check' | 'notImported'

const FILTERS: { key: Filter; label: string; match: (o: ImportOutcome) => boolean }[] = [
  { key: 'all', label: 'All rows', match: () => true },
  { key: 'ready', label: 'Ready', match: (o) => IMPORTABLE_OUTCOMES.includes(o) },
  { key: 'check', label: 'Ready, check', match: (o) => o === 'WARNING' },
  { key: 'notImported', label: 'Not imported', match: (o) => !IMPORTABLE_OUTCOMES.includes(o) },
]

const BADGE: Record<ImportOutcome, string> = {
  VALID: 'bg-green-50 text-green-800 border-green-200',
  CLEANED: 'bg-sky-50 text-sky-800 border-sky-200',
  WARNING: 'bg-amber-50 text-amber-800 border-amber-200',
  REJECTED: 'bg-red-50 text-red-700 border-red-200',
  EXISTING_IN_SYSTEM: 'bg-slate-100 text-slate-700 border-slate-300',
  DUPLICATE_IN_FILE: 'bg-slate-100 text-slate-700 border-slate-300',
}

const ISSUE_COLOR = {
  error: 'text-red-700',
  warning: 'text-amber-800',
  cleaned: 'text-slate-500',
} as const

const PAGE_SIZE = 50

export default function ImportPreviewTable({ rows }: { rows: ImportPreviewRow[] }) {
  const [filter, setFilter] = useState<Filter>('all')
  const [page, setPage] = useState(1)

  const shown = useMemo(() => {
    const match = FILTERS.find((f) => f.key === filter)!.match
    return rows.filter((row) => match(row.outcome))
  }, [rows, filter])
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE))
  const current = Math.min(page, pages)
  const pageRows = shown.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)

  return (
    <div className="border border-slate-200 bg-white">
      <div className="flex flex-wrap gap-2 border-b border-slate-200 px-4 py-3" role="tablist">
        {FILTERS.map((f) => {
          const count = rows.filter((row) => f.match(row.outcome)).length
          const active = f.key === filter
          return (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setFilter(f.key)
                setPage(1)
              }}
              className={`border px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? 'border-blue-900 bg-blue-900 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {f.label} ({count})
            </button>
          )
        })}
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full text-left text-xs">
          <thead className="bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-3">Excel row</th>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Date of birth</th>
              <th className="px-4 py-3">Contact</th>
              <th className="px-4 py-3">Training</th>
              <th className="px-4 py-3">Status in system</th>
              <th className="px-4 py-3">Result</th>
              <th className="px-4 py-3">Reasons</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                  No rows here.
                </td>
              </tr>
            ) : (
              pageRows.map((row) => (
                <tr key={row.excelRow} className="align-top">
                  <td className="px-4 py-3 font-semibold text-slate-700">{row.excelRow}</td>
                  <td className="px-4 py-3 text-slate-900">
                    <span className="font-semibold">{row.lastName || '—'}</span>
                    {', '}
                    {row.firstName || '—'} {row.middleName}
                  </td>
                  <td className="px-4 py-3 text-slate-700">{row.dateOfBirth || '—'}</td>
                  <td className="px-4 py-3 text-slate-700">{row.contactNumber || '—'}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {row.trainingStart || row.trainingEnd ? (
                      <>
                        {row.trainingStart || '?'} to {row.trainingEnd || '?'}
                        {row.hours && <span className="block">{row.hours} hours</span>}
                        {row.schedule && <span className="block text-slate-400">{row.schedule}</span>}
                      </>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{row.statusInSystem || '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-block whitespace-nowrap border px-2 py-0.5 text-[11px] font-semibold ${BADGE[row.outcome]}`}>
                      {OUTCOME_LABELS[row.outcome]}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {row.issues.length === 0 ? (
                      <span className="text-slate-400">—</span>
                    ) : (
                      <ul className="space-y-0.5">
                        {row.issues.map((issue, i) => (
                          <li key={i} className={ISSUE_COLOR[issue.level]}>
                            {issue.message}
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
          <span>
            Page {current} of {pages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={current === 1}
              onClick={() => setPage(current - 1)}
              className="border border-slate-300 px-3 py-1.5 font-semibold disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={current === pages}
              onClick={() => setPage(current + 1)}
              className="border border-slate-300 px-3 py-1.5 font-semibold disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
