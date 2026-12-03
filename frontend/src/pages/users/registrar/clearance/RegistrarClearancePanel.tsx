import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { ApiError } from '../../../../api/users/trainer-withdrawal.api'
import { registrarClearanceApi } from '../../../../api/users/registrar-clearance.api'
import ApprovalProgress from '../../../../components/common/ApprovalProgress'
import { buildClearanceApprovalProgress } from '../../../../components/clearance/clearance-approval-progress'
import type {
  RegistrarClearanceDecision,
  RegistrarClearanceDetail,
} from '../../../../types/registrar-clearance.type'
import { formatDate, formatDateTime } from '../../../../components/withdrawal/withdrawal-pipeline'
import PaymentHistoryDialog from '../withdrawal/components/PaymentHistoryDialog'

const MAX_REMARKS = 1000

const CHECKS = [
  { key: 'surrenderedId', label: 'Trainee surrendered their ID' },
  { key: 'financesCleared', label: 'Fees are settled' },
  { key: 'documentsSubmitted', label: 'Required documents were submitted' },
] as const

const STATUS_LABELS: Record<RegistrarClearanceDetail['status'], string> = {
  PENDING_VALIDATION: 'Waiting for trainer',
  TRAINER_VALIDATED: 'Waiting for registrar',
  REGISTRAR_VALIDATED: 'Validated by registrar',
  PROCESSED: 'Processed by encoder',
  RELEASED: 'Released',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled',
}

const CERTIFICATE_LABELS: Record<string, string> = {
  COC: 'Certificate of Completion',
  COT: 'Certificate of Training',
  OTHER: 'Other',
}

type Props = {
  requestId: string
  onClose: () => void
  onChanged: () => void
}

export default function RegistrarClearancePanel({ requestId, onClose, onChanged }: Props) {
  const [detail, setDetail] = useState<RegistrarClearanceDetail | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [checks, setChecks] = useState({
    surrenderedId: false,
    financesCleared: false,
    documentsSubmitted: false,
  })
  const [remarks, setRemarks] = useState('')
  const [pending, setPending] = useState<RegistrarClearanceDecision['action'] | null>(null)
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [done, setDone] = useState<RegistrarClearanceDecision['action'] | null>(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    let active = true
    registrarClearanceApi
      .get(requestId)
      .then((response) => {
        if (!active) return
        setDetail(response)
        setLoadError(null)
      })
      .catch((error: unknown) => {
        if (!active) return
        if (error instanceof ApiError && error.status === 404) {
          setLoadError('This request no longer exists.')
        } else {
          setLoadError(error instanceof Error ? error.message : 'Unable to load this request.')
        }
      })
    return () => {
      active = false
    }
  }, [requestId, reloadKey])

  useEffect(() => {
    closeRef.current?.focus()
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (historyOpen) setHistoryOpen(false)
      else onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [historyOpen, onClose])

  const allChecked = Object.values(checks).every(Boolean)
  const trimmedRemarks = remarks.trim()
  const rejectBlocked = pending === 'REJECT' && !trimmedRemarks

  async function confirmDecision() {
    if (!pending || saving || (pending === 'VALIDATE' && !allChecked) || rejectBlocked) return
    const decision: RegistrarClearanceDecision = {
      action: pending,
      ...checks,
      ...(trimmedRemarks ? { remarks: trimmedRemarks } : {}),
    }
    setSaving(true)
    setActionError(null)
    try {
      const updated = await registrarClearanceApi.decide(requestId, decision)
      setDetail(updated)
      setDone(pending)
      setPending(null)
      onChanged()
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to save your decision.')
      setPending(null)
      setReloadKey((key) => key + 1)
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
        aria-labelledby="registrar-clearance-title"
        className="relative flex h-full w-full max-w-2xl flex-col overflow-y-auto bg-white shadow-xl"
      >
        <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-6 py-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-800">Clearance request</p>
            <h2 id="registrar-clearance-title" className="mt-1 truncate text-xl font-bold text-slate-900">
              {detail?.trainee.name ?? 'Loading request…'}
            </h2>
            {detail?.trainee.systemId && <p className="text-sm text-slate-500">{detail.trainee.systemId}</p>}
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
              <button type="button" className="font-semibold underline" onClick={() => setReloadKey((key) => key + 1)}>
                Try again
              </button>
            </div>
          )}

          {detail && (
            <>
              <section aria-label="Request form" className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-slate-700">
                    {detail.programName} <span className="text-slate-500">· {detail.batchName}</span>
                  </p>
                  <span className="border border-slate-300 px-2 py-1 text-xs font-semibold text-slate-700">
                    {STATUS_LABELS[detail.status]}
                  </span>
                </div>
                <dl className="grid gap-3 border border-slate-200 p-4 text-sm sm:grid-cols-2">
                  <div><dt className="font-semibold text-slate-800">Control number</dt><dd>{detail.controlNumber ?? '—'}</dd></div>
                  <div><dt className="font-semibold text-slate-800">System ID</dt><dd>{detail.form.trainee.systemId ?? '—'}</dd></div>
                  <div><dt className="font-semibold text-slate-800">Contact</dt><dd>{detail.form.trainee.contactNumber || '—'}</dd></div>
                  <div><dt className="font-semibold text-slate-800">Address</dt><dd>{detail.form.trainee.address || '—'}</dd></div>
                  <div><dt className="font-semibold text-slate-800">Program / batch</dt><dd>{detail.form.programName} · {detail.form.batchName}</dd></div>
                  <div><dt className="font-semibold text-slate-800">Trainer</dt><dd>{detail.form.trainerName ?? '—'}</dd></div>
                  <div><dt className="font-semibold text-slate-800">Enrollment status</dt><dd>{detail.form.enrollmentStatus}</dd></div>
                  <div><dt className="font-semibold text-slate-800">Date requested</dt><dd>{formatDate(detail.requestedAt)}</dd></div>
                  <div><dt className="font-semibold text-slate-800">Trainee certified on</dt><dd>{detail.certifiedAt ? formatDate(detail.certifiedAt) : '—'}</dd></div>
                  <div><dt className="font-semibold text-slate-800">Trainee certification</dt><dd>{detail.certified ? 'Certified' : 'Not certified'}</dd></div>
                  <div><dt className="font-semibold text-slate-800">Date completed</dt><dd>{detail.form.dateCompleted ? formatDate(detail.form.dateCompleted) : '—'}</dd></div>
                  <div><dt className="font-semibold text-slate-800">Current clearance status</dt><dd>{detail.clearanceStatus ?? '—'}</dd></div>
                  <div><dt className="font-semibold text-slate-800">ID surrendered on record</dt><dd>{detail.surrenderedId ? 'Yes' : 'No'}</dd></div>
                  <div className="sm:col-span-2">
                    <dt className="font-semibold text-slate-800">Certificates requested</dt>
                    <dd>
                      {detail.certificates.map((certificate) => (
                        <span key={certificate.type} className="mr-2 inline-block">
                          {CERTIFICATE_LABELS[certificate.type]}
                          {certificate.type === 'OTHER' && certificate.otherSpecify ? `: ${certificate.otherSpecify}` : ''}
                        </span>
                      ))}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="font-semibold text-slate-800">Purpose</dt>
                    <dd className="whitespace-pre-wrap">{detail.purpose}</dd>
                  </div>
                </dl>
              </section>

              <section aria-label="Trainer validation" className="border border-slate-200 p-4">
                <h3 className="font-semibold text-slate-900">Trainer validation</h3>
                <p className="mt-1 text-sm text-slate-600">
                  {detail.trainer.by
                    ? `Validated by ${detail.trainer.by}${detail.trainer.at ? ` · ${formatDateTime(detail.trainer.at)}` : ''}`
                    : 'Trainer validation has not been recorded.'}
                </p>
                {detail.trainer.remarks && <p className="mt-2 whitespace-pre-wrap text-sm">{detail.trainer.remarks}</p>}
                <ul className="mt-3 grid gap-1 text-sm sm:grid-cols-2">
                  <li>Hours complete: {detail.trainer.checks.hoursComplete ? 'Yes' : 'No'}</li>
                  <li>Assessments complete: {detail.trainer.checks.assessmentsComplete ? 'Yes' : 'No'}</li>
                  <li>Portfolio submitted: {detail.trainer.checks.portfolioSubmitted ? 'Yes' : 'No'}</li>
                  <li>Tools returned: {detail.trainer.checks.toolsReturned ? 'Yes' : 'No'}</li>
                </ul>
              </section>

              <section aria-label="Payment history" className="border border-slate-200 p-4">
                <h3 className="font-semibold text-slate-900">Payment history</h3>
                <p className="mt-1 text-sm text-slate-600">{detail.payments.length} official receipt(s) recorded.</p>
                <button
                  type="button"
                  onClick={() => setHistoryOpen(true)}
                  className="mt-3 border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-blue-800 hover:bg-slate-50"
                >
                  View payment history
                </button>
              </section>

              <section aria-label="Requirements checklist" className="border border-slate-200 p-4">
                <h3 className="font-semibold text-slate-900">Requirements checklist</h3>
                <p className="mt-1 text-sm text-slate-600">
                  {detail.requirements.submitted} / {detail.requirements.total} documents submitted · information only
                </p>
                <ul className="mt-2 space-y-1 text-sm">
                  {detail.requirements.items.map((item) => (
                    <li key={item.key} className={item.submitted ? 'text-green-800' : 'text-amber-800'}>
                      {item.submitted ? 'Submitted' : 'Missing'}: {item.label}
                    </li>
                  ))}
                </ul>
              </section>

              <section aria-label="Uniform distribution" className="border border-slate-200 p-4">
                <h3 className="font-semibold text-slate-900">Uniform and ID distribution</h3>
                <p className="mt-1 text-sm text-slate-600">
                  Uniform: {detail.uniformDistribution.uniformGiven ? 'Given' : 'Not given'} · ID card:{' '}
                  {detail.uniformDistribution.idCardGiven ? 'Given' : 'Not given'}
                  {detail.uniformDistribution.sizeIssued ? ` · Size ${detail.uniformDistribution.sizeIssued}` : ''}
                  {detail.uniformDistribution.distributedAt
                    ? ` · Distributed ${formatDate(detail.uniformDistribution.distributedAt)}`
                    : ''}
                </p>
                <p className="mt-1 text-xs text-slate-500">Information only; not a Registrar validation check.</p>
              </section>

              {done && (
                <p role="status" className="border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
                  {done === 'VALIDATE'
                    ? 'You validated this request. It is now cleared for the Encoder.'
                    : 'You rejected this request. The trainee can see your reason.'}
                </p>
              )}
              {actionError && (
                <p role="alert" className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                  {actionError}
                </p>
              )}

              {detail.status === 'TRAINER_VALIDATED' ? (
                <section aria-label="Registrar decision" className="border border-slate-200 p-4">
                  <h3 className="font-semibold text-slate-900">Your checks</h3>
                  <fieldset className="mt-3 space-y-2" disabled={saving}>
                    <legend className="sr-only">Confirm all three before validating</legend>
                    {CHECKS.map(({ key, label }) => (
                      <label key={key} className="flex items-center gap-3 text-sm text-slate-800">
                        <input
                          type="checkbox"
                          checked={checks[key]}
                          onChange={(event) => setChecks((current) => ({ ...current, [key]: event.target.checked }))}
                          className="h-4 w-4 border-slate-300"
                        />
                        {label}
                      </label>
                    ))}
                  </fieldset>
                  <label htmlFor="registrar-clearance-remarks" className="mt-4 block text-sm font-medium text-slate-800">
                    Remarks <span className="font-normal text-slate-500">(required to reject)</span>
                  </label>
                  <textarea
                    id="registrar-clearance-remarks"
                    value={remarks}
                    onChange={(event) => setRemarks(event.target.value)}
                    maxLength={MAX_REMARKS}
                    rows={4}
                    disabled={saving}
                    className="mt-1 w-full border border-slate-300 px-3 py-2 text-sm"
                  />
                  <p className="mt-1 text-right text-xs text-slate-500">{remarks.length}/{MAX_REMARKS}</p>

                  {pending ? (
                    <div className="mt-4 border border-amber-200 bg-amber-50 p-4">
                      <p className="text-sm font-semibold text-slate-900">
                        {pending === 'VALIDATE'
                          ? 'Validate and clear this request for the Encoder?'
                          : 'Reject this request? The trainee will see your reason.'}
                      </p>
                      {pending === 'REJECT' && !trimmedRemarks && (
                        <p className="mt-1 text-sm text-red-700">Enter a reason before confirming.</p>
                      )}
                      <div className="mt-3 flex gap-3">
                        <button
                          type="button"
                          onClick={confirmDecision}
                          disabled={saving || (pending === 'VALIDATE' && !allChecked) || rejectBlocked}
                          className="bg-blue-800 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {saving ? 'Saving…' : `Confirm ${pending === 'VALIDATE' ? 'validation' : 'rejection'}`}
                        </button>
                        <button
                          type="button"
                          onClick={() => setPending(null)}
                          disabled={saving}
                          className="border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => setPending('VALIDATE')}
                        disabled={!allChecked || saving}
                        className="bg-blue-800 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Validate
                      </button>
                      <button
                        type="button"
                        onClick={() => setPending('REJECT')}
                        disabled={saving}
                        className="border border-red-300 px-4 py-2 text-sm font-semibold text-red-800 hover:bg-red-50"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </section>
              ) : detail.registrar.by ? (
                <section aria-label="Registrar checks" className="border border-slate-200 p-4">
                  <h3 className="font-semibold text-slate-900">Registrar checks</h3>
                  <p className="mt-1 text-sm text-slate-600">
                    {detail.registrar.by}
                    {detail.registrar.at ? ` · ${formatDateTime(detail.registrar.at)}` : ''}
                  </p>
                  <ul className="mt-2 space-y-1 text-sm text-slate-700">
                    {CHECKS.map(({ key, label }) => (
                      <li key={key}>{label}: {detail[key] ? 'Yes' : 'No'}</li>
                    ))}
                  </ul>
                  {detail.registrar.remarks && (
                    <p className="mt-2 whitespace-pre-wrap break-words border-l-2 border-slate-200 pl-3 text-sm text-slate-700">
                      {detail.registrar.remarks}
                    </p>
                  )}
                </section>
              ) : null}

              <section aria-label="Approval progress">
                <h3 className="mb-4 text-base font-semibold text-slate-900">Approval progress</h3>
                <ApprovalProgress
                  ariaLabel="Clearance approval progress"
                  stages={buildClearanceApprovalProgress(detail)}
                />
              </section>

              <section aria-label="Request history">
                <h3 className="mb-2 text-base font-semibold text-slate-900">Request history</h3>
                {detail.history.length === 0 ? (
                  <p className="text-sm text-slate-600">No history has been recorded.</p>
                ) : (
                  <ul className="divide-y divide-slate-100 text-sm">
                    {[...detail.history].reverse().map((entry) => (
                      <li key={entry.id} className="py-3">
                        <p className="font-medium text-slate-900">
                          {STATUS_LABELS[entry.newStatus]}
                          <span className="font-normal text-slate-500">
                            {' · '}
                            {entry.changedBy.name ?? 'Unknown'} ({entry.changedBy.role}) · {formatDateTime(entry.changedAt)}
                          </span>
                        </p>
                        {entry.remarks && <p className="mt-1 text-slate-600">{entry.remarks}</p>}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}
        </div>
      </aside>
      {historyOpen && detail && (
        <PaymentHistoryDialog
          traineeName={detail.trainee.name}
          payments={detail.payments}
          onClose={() => setHistoryOpen(false)}
        />
      )}
    </div>
  )
}
