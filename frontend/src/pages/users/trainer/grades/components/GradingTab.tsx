import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Lock, Search } from 'lucide-react'
import { gradesApi } from '../../../../../api/users/trainer-grades.api'
import type { GradeBatch, GradeMatrix, MatrixTrainee } from '../../../../../types/grades.type'
import { enumLabel } from '../../../../../components/trainee-information/format'
import BatchOverview from './BatchOverview'
import GradeTable from './GradeTable'
import HistoryDialog from './HistoryDialog'
import ResultDialog from './ResultDialog'
import { cardClass, emptyClass, errorText, inputClass, labelClass, secondaryButtonClass } from '../../shared/form-styles'

interface GradingTabProps {
  batchId: string
  search: string
  onChange: (changes: Record<string, string | null>) => void
  onToast: (message: string) => void
}

export default function GradingTab({ batchId, search, onChange, onToast }: GradingTabProps) {
  const [batches, setBatches] = useState<GradeBatch[] | null>(null)
  const [matrix, setMatrix] = useState<GradeMatrix | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)
  const [picked, setPicked] = useState<string[]>([])
  const [dialog, setDialog] = useState<{ ids: string[]; outcomeId?: string } | null>(null)
  const [historyOf, setHistoryOf] = useState<MatrixTrainee | null>(null)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    gradesApi
      .batches()
      .then((r) => active && setBatches(r.data))
      .catch((e: unknown) => active && setError(errorText(e)))
    return () => {
      active = false
    }
  }, [version])

  const selected = batchId || batches?.[0]?.id || ''

  useEffect(() => {
    if (!selected) return
    let active = true
    setError(null)
    setPicked([])
    gradesApi
      .matrix(selected)
      .then((r) => active && setMatrix(r))
      .catch((e: unknown) => active && setError(errorText(e)))
    return () => {
      active = false
    }
  }, [selected, version])

  if (error) {
    return (
      <div className="border border-red-200 bg-red-50 p-5 text-sm text-red-700">
        <p>{error}</p>
        <button type="button" className="mt-2 font-semibold hover:underline" onClick={() => setVersion((v) => v + 1)}>
          Retry
        </button>
      </div>
    )
  }
  if (!batches) return <p className={emptyClass}>Loading your batches...</p>
  if (batches.length === 0) {
    return <p className={emptyClass}>No batch to grade. A batch appears here once it is ongoing.</p>
  }

  const current = matrix?.batch.id === selected ? matrix : null

  /** The whole batch, whatever the search. The file name matches the server's. */
  async function exportCsv() {
    if (!current) return
    setExporting(true)
    setExportError(null)
    try {
      const file = await gradesApi.exportCsv(current.batch.id)
      const name =
        current.batch.batchName
          .normalize('NFKD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^A-Za-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '') || 'batch'
      const url = URL.createObjectURL(file)
      const link = document.createElement('a')
      link.href = url
      link.download = `${name}_grades_${current.today}.csv`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      onToast('Grade sheet exported.')
    } catch (e) {
      setExportError(errorText(e))
    } finally {
      setExporting(false)
    }
  }
  const term = search.trim().toLowerCase()
  const shown: MatrixTrainee[] =
    current?.trainees.filter((t) => `${t.name} ${t.systemId ?? ''}`.toLowerCase().includes(term)) ?? []
  const columns = current?.competencies ?? []
  const hasOutcomes = columns.some((c) => c.outcomes.length > 0)
  // A batch opened from the address may not be in the list. Show it by name.
  const options =
    current && !batches.some((b) => b.id === selected) ? [current.batch, ...batches] : batches

  return (
    <div className="space-y-6">
      <div className={`${cardClass} grid gap-5 p-5 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]`}>
        <label className="block">
          <span className={labelClass}>Batch</span>
          <select value={selected} onChange={(e) => onChange({ batch: e.target.value, q: null })} className={inputClass}>
            {!options.some((b) => b.id === selected) && <option value={selected}>Loading...</option>}
            {options.map((b) => (
              <option key={b.id} value={b.id}>
                {b.batchName} · {b.programName} ({enumLabel(b.status)})
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={labelClass}>Find a trainee</span>
          <span className="relative block">
            <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => onChange({ q: e.target.value || null })} placeholder="Name or system ID" className={`${inputClass} pl-10`} />
          </span>
        </label>
      </div>

      {!current && <p className={emptyClass}>Loading the grade sheet...</p>}
      {current && !current.batch.canGrade && (
        <p className="flex items-center gap-3 border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <Lock size={16} aria-hidden="true" />
          This batch is {current.batch.status.toLowerCase()}. The results are read only.
        </p>
      )}
      {current && !hasOutcomes && (
        <div className={emptyClass}>
          <p>This program has no active learning outcome yet.</p>
          <Link to="/trainer/competencies" className={`mt-4 ${secondaryButtonClass}`}>
            Set up the competencies
          </Link>
        </div>
      )}
      {current && columns.length > 0 && shown.length === 0 && (
        <p className={emptyClass}>{term ? 'No trainee matches.' : 'This batch has no enrolled trainee.'}</p>
      )}

      {current && columns.length > 0 && shown.length > 0 && (
        <>
          <BatchOverview totals={current.totals} />
          {exportError && (
            <p role="alert" className="border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              Export failed: {exportError}
            </p>
          )}
          <GradeTable
            matrix={current}
            trainees={shown}
            picked={picked}
            onPick={setPicked}
            onGrade={(ids, outcomeId) => setDialog({ ids, outcomeId })}
            onHistory={setHistoryOf}
            onExport={() => void exportCsv()}
            exporting={exporting}
          />
        </>
      )}

      {current && historyOf && (
        <HistoryDialog batchId={current.batch.id} trainee={historyOf} onClose={() => setHistoryOf(null)} />
      )}

      {current && dialog && (
        <ResultDialog
          matrix={current}
          trainees={current.trainees.filter((t) => dialog.ids.includes(t.enrollmentId))}
          outcomeId={dialog.outcomeId}
          onClose={() => {
            setDialog(null)
            setVersion((v) => v + 1)
          }}
          onSaved={(next, saved) => {
            setMatrix(next)
            setDialog(null)
            setPicked([])
            onToast(saved === 0 ? 'Nothing changed.' : `Saved ${saved} ${saved === 1 ? 'result' : 'results'}.`)
          }}
        />
      )}
    </div>
  )
}
