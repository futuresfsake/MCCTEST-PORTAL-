import { useEffect, useState } from 'react'
import { gradesApi } from '../../../../../api/users/trainer-grades.api'
import { METHOD_LABELS, STATUS_WORDS, type Attempt, type MatrixTrainee } from '../../../../../types/grades.type'
import { formatDateOnly } from '../../../../../components/trainee-information/format'
import AttemptItem from './AttemptItem'
import FormDialog from '../../shared/FormDialog'
import { errorText } from '../../shared/form-styles'

/** Every attempt of one trainee, including those on retired outcomes. */
export default function HistoryDialog({
  batchId,
  trainee,
  onClose,
}: {
  batchId: string
  trainee: MatrixTrainee
  onClose: () => void
}) {
  const [attempts, setAttempts] = useState<Attempt[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    gradesApi
      .trainee(batchId, trainee.enrollmentId)
      .then((r) => active && setAttempts(r.attempts))
      .catch((e: unknown) => active && setError(errorText(e)))
    return () => {
      active = false
    }
  }, [batchId, trainee.enrollmentId])

  const outcomes = [...new Set(attempts?.map((a) => a.outcomeId))]

  return (
    <FormDialog title={trainee.name} subtitle="Assessment history" dirty={false} saving={false} error={error} onClose={onClose}>
      {attempts === null && !error && <p className="text-sm text-slate-500">Loading...</p>}
      {attempts?.length === 0 && <p className="text-sm text-slate-500">No attempt yet.</p>}
      {outcomes.map((id) => {
        const list = attempts?.filter((a) => a.outcomeId === id) ?? []
        const first = list[0]
        return (
          <section key={id} className="border border-slate-200 p-4">
            <h3 className="text-sm font-semibold text-slate-900">
              {first.competencyCode} {first.outcomeNumber}. {first.outcomeDescription}
              {first.retired && <span className="ml-2 border border-slate-300 px-1.5 text-xs text-slate-500">Retired</span>}
            </h3>
            <ol className="mt-3 text-sm">
              {list.map((a) => (
                <AttemptItem
                  key={a.id}
                  attempt={a}
                  summary={`Attempt ${a.attempt}: ${STATUS_WORDS[a.status].long}${a.method ? ` · ${METHOD_LABELS[a.method]}` : ''} · ${formatDateOnly(a.dateChecked)}`}
                />
              ))}
            </ol>
          </section>
        )
      })}
    </FormDialog>
  )
}
