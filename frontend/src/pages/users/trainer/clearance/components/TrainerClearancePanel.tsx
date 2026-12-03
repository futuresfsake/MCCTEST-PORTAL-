import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { TrainerClearanceApiError, trainerClearanceApi } from '../../../../../api/users/trainer-clearance.api'
import type {
  TrainerClearanceChecks,
  TrainerClearanceDecision,
  TrainerClearanceDetail,
} from '../../../../../types/clearance.type'
import ClearanceFormInfo from '../../../../../components/clearance/ClearanceFormInfo'
import ClearanceProgress from '../../../../../components/clearance/ClearanceProgress'
import ClearanceStatusBadge from '../../../../../components/clearance/ClearanceStatusBadge'
import {
  certificateText,
  formatDate,
  formatDateTime,
  STATUS_LABELS,
  historyLabel,
} from '../../../../../components/clearance/clearance-format'

/** Same limit as the API (decision T-43). */
const MAX_REMARKS = 1000

/** The four things the trainer confirms. All four are needed to validate. */
const CHECKS: { key: keyof TrainerClearanceChecks; label: string; hint: string }[] = [
  { key: 'hoursComplete', label: 'Training hours and attendance are complete', hint: 'Check your attendance records' },
  {
    key: 'assessmentsComplete',
    label: 'The assessments are done',
    hint: 'The written, practical and oral interview parts',
  },
  { key: 'portfolioSubmitted', label: 'The portfolio and required outputs are submitted', hint: 'The trainee project portfolio' },
  { key: 'toolsReturned', label: 'Tools and equipment are returned', hint: 'Check the borrowing slips' },
]

const hoursText = (hours: number) => hours.toFixed(2)

const NO_CHECKS: TrainerClearanceChecks = {
  hoursComplete: false,
  assessmentsComplete: false,
  portfolioSubmitted: false,
  toolsReturned: false,
}

type Props = {
  requestId: string
  onClose: () => void
  /** Called after the trainer validates or rejects, so the lists can refresh. */
  onChanged: () => void
}

/** Side panel: the whole form, the four checks, the progress, the history and the trainer's decision. */
export default function TrainerClearancePanel({ requestId, onClose, onChanged }: Props) {
  const [detail, setDetail] = useState<TrainerClearanceDetail | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [checks, setChecks] = useState<TrainerClearanceChecks>(NO_CHECKS)
  const [remarks, setRemarks] = useState('')
  const [pending, setPending] = useState<TrainerClearanceDecision | null>(null)
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [done, setDone] = useState<TrainerClearanceDecision | null>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    let active = true
    trainerClearanceApi
      .get(requestId)
      .then((response) => {
        if (!active) return
        setDetail(response)
        setLoadError(null)
      })
      .catch((err: unknown) => {
        if (!active) return
        if (err instanceof TrainerClearanceApiError && err.status === 403)
          setLoadError('This request is not from one of your batches.')
        else if (err instanceof TrainerClearanceApiError && err.status === 404)
          setLoadError('This request no longer exists.')
        else setLoadError(err instanceof Error ? err.message : 'Unable to load this request.')
      })
    return () => {
      active = false
    }
  }, [requestId, reloadKey])

  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const trimmed = remarks.trim()
  const allChecked = CHECKS.every((check) => checks[check.key])
  // A rejection needs a reason, so the trainee can see why.
  const rejectBlocked = pending === 'REJECT' && trimmed.length === 0

  async function confirm() {
    if (!pending || rejectBlocked || (pending === 'VALIDATE' && !allChecked)) return
    setSaving(true)
    setActionError(null)
    try {
      const updated = await trainerClearanceApi.decide(requestId, {
        decision: pending,
        ...checks,
        ...(trimmed ? { remarks: trimmed } : {}),
      })
      setDetail(updated)
      setDone(pending)
      setPending(null)
      onChanged()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to save your decision.')
      setPending(null)
      // Someone else may have acted (for example the trainee cancelled), so show the real state,
      // here and in the lists behind the panel.
      setReloadKey((k) => k + 1)
      onChanged()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        aria-label="Close panel"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/40"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="clearance-panel-title"
        className="relative flex h-full w-full max-w-xl flex-col overflow-y-auto bg-white shadow-xl"
      >
        <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-6 py-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-800">
              Clearance request{detail?.controlNumber ? ` · ${detail.controlNumber}` : ''}
            </p>
            <h2 id="clearance-panel-title" className="mt-1 truncate text-xl font-bold text-slate-900">
              {detail ? (detail.form.trainee.name ?? 'Unknown trainee') : 'Loading…'}
            </h2>
            {detail?.form.trainee.systemId && <p className="text-sm text-slate-500">{detail.form.trainee.systemId}</p>}
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="shrink-0 border border-slate-300 p-2 text-slate-600 hover:bg-slate-50"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="space-y-6 px-6 py-6">
          {loadError && (
            <div role="alert" className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {loadError}{' '}
              <button type="button" className="font-semibold underline" onClick={() => setReloadKey((k) => k + 1)}>
                Try again
              </button>
            </div>
          )}

          {detail && (
            <>
              <section aria-label="The request" className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-slate-600">Requested {formatDate(detail.requestedAt)}</p>
                  <ClearanceStatusBadge status={detail.status} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-800">Certificate requested</p>
                  <ul className="mt-1 list-disc pl-5 text-sm text-slate-700">
                    {detail.certificates.map((certificate) => (
                      <li key={certificate.type}>{certificateText(certificate)}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-800">Purpose of the request</p>
                  <p className="mt-1 whitespace-pre-wrap break-words border-l-2 border-slate-200 pl-3 text-sm text-slate-700">
                    {detail.purpose}
                  </p>
                </div>
                <p className="text-sm text-slate-600">
                  {detail.certified
                    ? `The trainee certified the information on ${formatDate(detail.certifiedAt)}.`
                    : 'The trainee did not certify the information.'}
                </p>
              </section>

              <section aria-label="Trainee information">
                <h3 className="mb-3 text-base font-semibold text-slate-900">Trainee information</h3>
                <ClearanceFormInfo info={detail.form} />
              </section>

              {/* What the system already has for the first two checks (T-45). Information only. */}
              {detail.evidence && (
                <section aria-label="Training hours" className="border border-slate-200 p-4">
                  <h3 className="text-base font-semibold text-slate-900">Training hours</h3>
                  {detail.evidence.attendance.sessionsRecorded === 0 ? (
                    <p className="mt-1 text-sm text-amber-800">
                      <span className="font-semibold">No attendance recorded yet.</span>
                    </p>
                  ) : (
                    <p className="mt-1 text-sm text-slate-800">
                      <span className="font-semibold">{hoursText(detail.evidence.attendance.hoursCompleted)} hours.</span>{' '}
                      {detail.evidence.attendance.programHours === null
                        ? 'The program has no total hours set.'
                        : `Of ${hoursText(detail.evidence.attendance.programHours)} program hours · ${(
                            detail.evidence.attendance.percentage ?? 0
                          ).toFixed(2)} %`}
                    </p>
                  )}
                  <p className="mt-1 text-xs text-slate-500">
                    For information only. You still decide whether hours and attendance are complete.
                  </p>
                </section>
              )}

              {detail.evidence && (
                <section aria-label="Assessments" className="border border-slate-200 p-4">
                  <h3 className="text-base font-semibold text-slate-900">Assessments</h3>
                  <p className="mt-1 text-sm text-slate-600">
                    {detail.evidence.assessments.outcomesTotal === 0
                      ? 'No learning outcomes are set up for this program yet.'
                      : detail.evidence.assessments.outcomesRecorded === 0
                        ? 'No assessments recorded yet.'
                        : `${detail.evidence.assessments.outcomesCompetent} / ${detail.evidence.assessments.outcomesTotal} learning outcomes Competent (${detail.evidence.assessments.competenciesCompetent} / ${detail.evidence.assessments.competenciesTotal} competencies).`}{' '}
                    For information only, it does not stop a validation.
                  </p>
                </section>
              )}

              {done && (
                <p role="status" className="border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
                  {done === 'VALIDATE'
                    ? 'You validated this request. It now goes to the Registrar.'
                    : 'You rejected this request. The trainee can see your reason.'}
                </p>
              )}
              {actionError && (
                <p role="alert" className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                  {actionError}
                </p>
              )}

              {detail.canDecide ? (
                <section aria-label="Your checks and decision" className="border border-slate-200 p-4">
                  <h3 className="text-base font-semibold text-slate-900">Your checks</h3>
                  <p className="mt-1 text-sm text-slate-600">Confirm all four to validate. To reject, give a reason.</p>
                  <fieldset className="mt-3 space-y-3" disabled={saving}>
                    <legend className="sr-only">The four checks</legend>
                    {CHECKS.map((check) => (
                      <label key={check.key} className="flex cursor-pointer items-start gap-3 text-sm">
                        <input
                          type="checkbox"
                          checked={checks[check.key]}
                          onChange={(e) => setChecks((current) => ({ ...current, [check.key]: e.target.checked }))}
                          className="mt-0.5 h-4 w-4 border-slate-400 text-blue-700 focus:ring-blue-700"
                        />
                        <span>
                          <span className="font-medium text-slate-900">{check.label}</span>
                          <span className="block text-slate-500">{check.hint}</span>
                        </span>
                      </label>
                    ))}
                  </fieldset>

                  <label htmlFor="trainer-clearance-remarks" className="mt-4 block text-sm font-medium text-slate-800">
                    Remarks <span className="font-normal text-slate-500">(required to reject)</span>
                  </label>
                  <textarea
                    id="trainer-clearance-remarks"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    maxLength={MAX_REMARKS}
                    rows={4}
                    disabled={saving}
                    className="mt-1 w-full border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-700"
                  />
                  <p className="mt-1 text-right text-xs text-slate-500">
                    {remarks.length}/{MAX_REMARKS}
                  </p>

                  {pending === null ? (
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        disabled={!allChecked}
                        onClick={() => setPending('VALIDATE')}
                        aria-describedby={allChecked ? undefined : 'validate-hint'}
                        className="bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                      >
                        Validate
                      </button>
                      <button
                        type="button"
                        onClick={() => setPending('REJECT')}
                        className="border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
                      >
                        Reject
                      </button>
                      {!allChecked && (
                        <p id="validate-hint" className="text-sm text-slate-500">
                          Tick all four checks to validate.
                        </p>
                      )}
                    </div>
                  ) : (
                    <div
                      className="mt-3 border border-slate-200 bg-slate-50 p-3"
                      role="group"
                      aria-label="Confirm your decision"
                    >
                      <p className="text-sm font-medium text-slate-900">
                        {pending === 'VALIDATE'
                          ? 'Validate this clearance request? It will go to the Registrar.'
                          : 'Reject this clearance request? This ends the request.'}
                      </p>
                      {rejectBlocked && (
                        <p role="alert" className="mt-2 text-sm text-red-700">
                          Write a reason first, so the trainee knows why it was rejected.
                        </p>
                      )}
                      <div className="mt-3 flex flex-wrap gap-3">
                        <button
                          type="button"
                          disabled={saving || rejectBlocked}
                          onClick={confirm}
                          className={`px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300 ${
                            pending === 'VALIDATE' ? 'bg-green-700 hover:bg-green-800' : 'bg-red-700 hover:bg-red-800'
                          }`}
                        >
                          {saving ? 'Saving…' : pending === 'VALIDATE' ? 'Yes, validate' : 'Yes, reject'}
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => setPending(null)}
                          className="border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Go back
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              ) : (
                <>
                  {!done && (
                    <p className="border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
                      This request is no longer waiting for you ({STATUS_LABELS[detail.status].toLowerCase()}).
                    </p>
                  )}
                  {detail.stages.trainer.at && (
                    <section aria-label="The trainer's checks">
                      <h3 className="mb-2 text-base font-semibold text-slate-900">The trainer's checks</h3>
                      <ul className="space-y-1 text-sm">
                        {CHECKS.map((check) => (
                          <li key={check.key} className="flex gap-2">
                            <span aria-hidden="true">{detail.trainerChecks[check.key] ? '✓' : '–'}</span>
                            <span className={detail.trainerChecks[check.key] ? 'text-slate-900' : 'text-slate-500'}>
                              {check.label}
                              <span className="sr-only">{detail.trainerChecks[check.key] ? ': confirmed' : ': not confirmed'}</span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                </>
              )}

              <section aria-label="Approval progress">
                <h3 className="mb-4 text-base font-semibold text-slate-900">Approval progress</h3>
                <ClearanceProgress detail={detail} />
              </section>

              <section aria-label="History">
                <h3 className="mb-2 text-base font-semibold text-slate-900">History</h3>
                <ul className="divide-y divide-slate-100 text-sm">
                  {[...detail.history].reverse().map((entry) => (
                    <li key={entry.id} className="py-3">
                      <p className="font-medium text-slate-900">
                        {historyLabel(entry)}
                        <span className="font-normal text-slate-500">
                          {' · '}
                          {entry.changedBy.name ?? 'Unknown'} ({entry.changedBy.role.toLowerCase()}) ·{' '}
                          {formatDateTime(entry.changedAt)}
                        </span>
                      </p>
                      {entry.remarks && <p className="mt-1 whitespace-pre-wrap break-words text-slate-600">{entry.remarks}</p>}
                    </li>
                  ))}
                </ul>
              </section>
            </>
          )}

          {!detail && !loadError && <p className="text-sm text-slate-500">Loading…</p>}
        </div>
      </aside>
    </div>
  )
}
