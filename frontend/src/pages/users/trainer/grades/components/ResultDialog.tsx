import { useEffect, useState } from 'react'
import { gradesApi } from '../../../../../api/users/trainer-grades.api'
import {
  RESULT_LIMITS,
  METHODS,
  METHOD_LABELS,
  SAVEABLE_STATUSES,
  STATUS_WORDS,
  type AssessmentMethod,
  type Attempt,
  type GradeMatrix,
  type MatrixTrainee,
  type SaveableStatus,
} from '../../../../../types/grades.type'
import { formatDateOnly } from '../../../../../components/trainee-information/format'
import AttemptItem from './AttemptItem'
import FormDialog from '../../shared/FormDialog'
import { STATUS_LOOK } from './grade-looks'
import { errorText, inputClass, labelClass } from '../../shared/form-styles'

interface ResultDialogProps {
  matrix: GradeMatrix
  /** One trainee for a single result, several for a bulk save. */
  trainees: MatrixTrainee[]
  /** Fixed for a single result. Left out, the trainer picks it. */
  outcomeId?: string
  onClose: () => void
  onSaved: (matrix: GradeMatrix, saved: number) => void
}

export default function ResultDialog({ matrix, trainees, outcomeId, onClose, onSaved }: ResultDialogProps) {
  const outcomes = matrix.competencies.flatMap((c) =>
    c.outcomes.map((o) => ({ id: o.id, label: `${c.code} ${o.number}. ${o.description}` })),
  )
  const single = trainees.length === 1 && outcomeId ? trainees[0] : null
  const [chosen, setChosen] = useState(outcomeId ?? outcomes[0]?.id ?? '')
  const find = (enrollmentId: string) =>
    matrix.results.find((r) => r.enrollmentId === enrollmentId && r.outcomeId === chosen)
  const existing = single ? find(single.enrollmentId) : undefined

  const initial = {
    status: (existing && existing.status !== 'NOT_YET_ASSESSED' ? existing.status : '') as SaveableStatus | '',
    method: (existing?.method ?? '') as AssessmentMethod | '',
    dateChecked: existing?.dateChecked ?? matrix.today,
    remarks: existing?.remarks ?? '',
  }
  const [status, setStatus] = useState(initial.status)
  const [method, setMethod] = useState(initial.method)
  const [dateChecked, setDate] = useState(initial.dateChecked)
  const [remarks, setRemarks] = useState(initial.remarks)
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [attempts, setAttempts] = useState<Attempt[] | null>(null)

  const singleId = single?.enrollmentId
  useEffect(() => {
    if (!singleId) return
    let active = true
    gradesApi
      .trainee(matrix.batch.id, singleId)
      .then((r) => active && setAttempts(r.attempts.filter((a) => a.outcomeId === outcomeId)))
      .catch(() => active && setAttempts([]))
    return () => {
      active = false
    }
  }, [matrix.batch.id, singleId, outcomeId])

  // The server only asks for a reason when a Competent result is being changed.
  const needsReason = status !== '' && status !== 'PASSED' && trainees.some((t) => find(t.enrollmentId)?.status === 'PASSED')
  const readOnly = !matrix.batch.canGrade || trainees.some((t) => t.enrollmentStatus !== 'ENROLLED')
  const dirty =
    !readOnly &&
    (status !== initial.status || method !== initial.method || dateChecked !== initial.dateChecked || remarks !== initial.remarks || reason !== '')

  async function save() {
    if (!status) return setError('Choose a result.')
    if (status !== 'PENDING' && !method) return setError('Choose how it was assessed.')
    if (!dateChecked || dateChecked > matrix.today || dateChecked < matrix.batch.startDate) {
      return setError(`The date checked must be from ${formatDateOnly(matrix.batch.startDate)} to today.`)
    }
    if (needsReason && reason.trim().length < RESULT_LIMITS.reasonMin) {
      return setError(`Give a reason of at least ${RESULT_LIMITS.reasonMin} characters to change a Competent result.`)
    }
    setSaving(true)
    setError(null)
    try {
      const response = await gradesApi.save(
        matrix.batch.id,
        trainees.map((t) => ({
          enrollmentId: t.enrollmentId,
          outcomeId: chosen,
          status,
          method: method || null,
          dateChecked,
          remarks: remarks.trim() || null,
          reason: needsReason ? reason.trim() : null,
          expectedUpdatedAt: find(t.enrollmentId)?.updatedAt ?? null,
        })),
      )
      onSaved(response, response.saved)
    } catch (e) {
      setError(errorText(e))
      setSaving(false)
    }
  }

  return (
    <FormDialog
      title={single ? single.name : `Grade ${trainees.length} ${trainees.length === 1 ? 'trainee' : 'trainees'}`}
      subtitle={single ? outcomes.find((o) => o.id === chosen)?.label : trainees.map((t) => t.name).join('; ')}
      dirty={dirty}
      saving={saving}
      error={error}
      onSave={readOnly ? undefined : () => void save()}
      onClose={onClose}
    >
      {!single && (
        <label className="block">
          <span className={labelClass}>Learning outcome *</span>
          <select value={chosen} onChange={(e) => setChosen(e.target.value)} className={inputClass}>
            {outcomes.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {readOnly ? (
        <p className="border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
          Read only.{' '}
          {matrix.batch.canGrade ? 'This trainee is no longer enrolled.' : 'Only an ongoing batch can be graded.'}
        </p>
      ) : (
        <>
          <fieldset>
            <legend className={labelClass}>Result *</legend>
            <div className="grid gap-3 sm:grid-cols-3">
              {SAVEABLE_STATUSES.map((value) => {
                const { icon: Icon, classes } = STATUS_LOOK[value]
                return (
                  <label
                    key={value}
                    className={`flex cursor-pointer items-center gap-2.5 border px-3.5 py-3 text-sm font-semibold transition ${status === value ? `${classes} ring-2 ring-blue-900` : 'border-slate-300 bg-white text-slate-700 hover:border-blue-900'}`}
                  >
                    <input type="radio" name="result" className="accent-blue-900" checked={status === value} onChange={() => setStatus(value)} />
                    <span className="flex-1">{STATUS_WORDS[value].long}</span>
                    <Icon size={16} aria-hidden="true" />
                  </label>
                )
              })}
            </div>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className={labelClass}>How it was assessed {status === 'PENDING' ? '' : '*'}</span>
              <select value={method} onChange={(e) => setMethod(e.target.value as AssessmentMethod | '')} className={inputClass}>
                <option value="">Choose...</option>
                {METHODS.map((m) => (
                  <option key={m} value={m}>
                    {METHOD_LABELS[m]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className={labelClass}>Date checked *</span>
              <input type="date" value={dateChecked} min={matrix.batch.startDate} max={matrix.today} onChange={(e) => setDate(e.target.value)} className={inputClass} />
            </label>
          </div>
          <label className="block">
            <span className={labelClass}>Remarks</span>
            <textarea rows={2} maxLength={RESULT_LIMITS.remarks} value={remarks} onChange={(e) => setRemarks(e.target.value)} className={inputClass} />
          </label>
          {needsReason && (
            <label className="block">
              <span className={labelClass}>Reason for changing a Competent result *</span>
              <textarea rows={2} maxLength={RESULT_LIMITS.reasonMax} value={reason} onChange={(e) => setReason(e.target.value)} className={inputClass} />
            </label>
          )}
        </>
      )}
      {single && (
        <section>
          <h3 className="border-t border-slate-200 pt-5 text-sm font-semibold text-slate-900">Attempts</h3>
          {attempts === null && <p className="mt-1 text-sm text-slate-500">Loading...</p>}
          {attempts?.length === 0 && <p className="mt-1 text-sm text-slate-500">No attempt yet.</p>}
          <ol className="mt-3 text-sm">
            {attempts?.map((a) => (
              <AttemptItem
                key={a.id}
                attempt={a}
                summary={`Attempt ${a.attempt}: ${STATUS_WORDS[a.status].long}${a.method ? ` · ${METHOD_LABELS[a.method]}` : ''} · ${formatDateOnly(a.dateChecked)}`}
              />
            ))}
          </ol>
        </section>
      )}
    </FormDialog>
  )
}
