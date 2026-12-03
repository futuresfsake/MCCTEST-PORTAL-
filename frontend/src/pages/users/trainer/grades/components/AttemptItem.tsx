import type { Attempt, OutcomeResultStatus } from '../../../../../types/grades.type'

const DOT: Record<OutcomeResultStatus, string> = {
  PASSED: 'bg-green-600',
  FAILED: 'bg-red-600',
  PENDING: 'bg-amber-500',
  NOT_YET_ASSESSED: 'bg-slate-400',
}

/** One assessment attempt: what was recorded, by whom and when. */
export default function AttemptItem({ attempt, summary }: { attempt: Attempt; summary: string }) {
  return (
    <li className="relative border-l-2 border-slate-200 pb-4 pl-4 last:pb-0">
      <span aria-hidden="true" className={`absolute -left-[5px] top-1.5 h-2 w-2 ${DOT[attempt.status]}`} />
      <p className="font-semibold text-slate-800">{summary}</p>
      <p className="mt-0.5 text-xs text-slate-500">
        {attempt.assessedBy} · {new Date(attempt.assessedAt).toLocaleString('en-PH')}
      </p>
      {attempt.remarks && <p className="mt-1 break-words text-slate-600">{attempt.remarks}</p>}
      {attempt.reason && (
        <p className="mt-2 break-words border border-amber-200 bg-amber-50 px-3 py-2 text-amber-800">
          Reason for the change: {attempt.reason}
        </p>
      )}
    </li>
  )
}
