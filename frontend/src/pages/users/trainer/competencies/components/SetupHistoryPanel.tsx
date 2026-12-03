import type { SetupHistory, SetupHistoryEntry } from '../../../../../types/competency.type'
import { cardClass, secondaryButtonClass } from '../../shared/form-styles'

function historyText(entry: SetupHistoryEntry): string {
  const values = entry.newValues ?? entry.oldValues ?? {}
  const what =
    entry.entityType === 'COMPETENCY'
      ? `competency ${String(values.code ?? '')}`
      : `outcome ${String(values.competency ?? '')} ${String(values.number ?? '')}`
  return `${entry.changeType.charAt(0)}${entry.changeType.slice(1).toLowerCase()} ${what}`
}

/** Who changed the program's list, newest first. */
export default function SetupHistoryPanel({ history, onPage }: { history: SetupHistory; onPage: (page: number) => void }) {
  return (
    <aside className={`${cardClass} self-start xl:sticky xl:top-24`}>
      <div className="border-b border-slate-200 px-5 py-4">
        <h2 className="font-semibold text-slate-900">Setup history</h2>
        <p className="mt-0.5 text-sm text-slate-500">
          {history.total} {history.total === 1 ? 'change' : 'changes'}
        </p>
      </div>
      <ol className="max-h-[28rem] overflow-y-auto px-5 py-4 xl:max-h-[calc(100vh-20rem)]">
        {history.data.map((entry) => (
          <li key={entry.id} className="relative border-l-2 border-slate-200 pb-5 pl-4 last:pb-0">
            <span aria-hidden="true" className="absolute -left-[5px] top-1.5 h-2 w-2 bg-blue-900" />
            <p className="break-words text-sm font-medium text-slate-800">{historyText(entry)}</p>
            <p className="mt-0.5 text-xs text-slate-500">
              {entry.changedBy} · {new Date(entry.changedAt).toLocaleString('en-PH')}
            </p>
          </li>
        ))}
      </ol>
      {history.totalPages > 1 && (
        <div className="flex items-center justify-between gap-2 border-t border-slate-200 px-5 py-3 text-xs text-slate-500">
          <button type="button" className={secondaryButtonClass} disabled={history.page <= 1} onClick={() => onPage(history.page - 1)}>
            Newer
          </button>
          Page {history.page} of {history.totalPages}
          <button type="button" className={secondaryButtonClass} disabled={history.page >= history.totalPages} onClick={() => onPage(history.page + 1)}>
            Older
          </button>
        </div>
      )}
    </aside>
  )
}
