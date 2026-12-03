import { Archive, ArchiveRestore, ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react'
import type { SetupCompetency, SetupOutcome } from '../../../../../types/competency.type'
import { quietButtonClass, secondaryButtonClass } from '../../shared/form-styles'

const KEPT = 'It has results. Retire it instead.'

function Retired() {
  return <span className="bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">Retired</span>
}

interface CompetencyCardProps {
  competency: SetupCompetency
  first: boolean
  last: boolean
  busy: boolean
  onMove: (outcomeId: string | null, step: -1 | 1) => void
  onEdit: () => void
  onAddOutcome: () => void
  onEditOutcome: (outcome: SetupOutcome) => void
  /** Without an outcome the change is for the competency itself. */
  onChange: (action: 'retire' | 'reactivate' | 'delete', outcome?: SetupOutcome) => void
}

/** One competency with its learning outcomes and what can be done to them. */
export default function CompetencyCard({
  competency: c,
  first,
  last,
  busy,
  onMove,
  onEdit,
  onAddOutcome,
  onEditOutcome,
  onChange,
}: CompetencyCardProps) {
  return (
    <li className="px-5 py-6 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 basis-64">
          <p className="flex flex-wrap items-center gap-2">
            <span className="bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">{c.code}</span>
            {!c.active && <Retired />}
          </p>
          <h3 className={`mt-2 break-words text-base font-semibold ${c.active ? 'text-slate-900' : 'text-slate-500'}`}>{c.title}</h3>
          {c.sourceReference && <p className="mt-1 text-sm text-slate-500">Source: {c.sourceReference}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <button type="button" aria-label={`Move ${c.code} up`} title="Move up" className={quietButtonClass} disabled={busy || first} onClick={() => onMove(null, -1)}>
            <ArrowUp size={16} aria-hidden="true" />
          </button>
          <button type="button" aria-label={`Move ${c.code} down`} title="Move down" className={quietButtonClass} disabled={busy || last} onClick={() => onMove(null, 1)}>
            <ArrowDown size={16} aria-hidden="true" />
          </button>
          <button type="button" className={quietButtonClass} onClick={onEdit}>
            <Pencil size={14} aria-hidden="true" />
            Edit
          </button>
          <button type="button" className={quietButtonClass} onClick={() => onChange(c.active ? 'retire' : 'reactivate')}>
            {c.active ? <Archive size={14} aria-hidden="true" /> : <ArchiveRestore size={14} aria-hidden="true" />}
            {c.active ? 'Retire' : 'Reactivate'}
          </button>
          <button type="button" className={quietButtonClass} disabled={c.results > 0} title={c.results > 0 ? KEPT : undefined} onClick={() => onChange('delete')}>
            <Trash2 size={14} aria-hidden="true" />
            Delete
          </button>
        </div>
      </div>

      {c.outcomes.length === 0 ? (
        <p className="mt-4 border border-dashed border-slate-300 px-4 py-4 text-sm text-slate-500">No learning outcome yet.</p>
      ) : (
        <ol className="mt-4 divide-y divide-slate-100 border border-slate-200">
          {c.outcomes.map((o, at) => (
            <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50">
              <div className="flex min-w-0 flex-1 basis-64 items-start gap-3">
                <span className="flex h-7 min-w-7 shrink-0 items-center justify-center bg-blue-50 px-1 text-xs font-bold text-blue-900">
                  {o.number}
                </span>
                <p className={`min-w-0 break-words pt-1 text-sm leading-6 ${o.active ? 'text-slate-800' : 'text-slate-500'}`}>
                  {o.description}
                  {(!o.active || o.results > 0) && (
                    <span className="ml-2 inline-flex flex-wrap gap-2 align-middle">
                      {!o.active && <Retired />}
                      {o.results > 0 && <span className="bg-green-50 px-2 py-0.5 text-xs font-medium text-green-800">Has results</span>}
                    </span>
                  )}
                </p>
              </div>
              <div className="flex items-center">
                <button type="button" aria-label={`Move outcome ${o.number} of ${c.code} up`} title="Move up" className={quietButtonClass} disabled={busy || at === 0} onClick={() => onMove(o.id, -1)}>
                  <ArrowUp size={16} aria-hidden="true" />
                </button>
                <button type="button" aria-label={`Move outcome ${o.number} of ${c.code} down`} title="Move down" className={quietButtonClass} disabled={busy || at === c.outcomes.length - 1} onClick={() => onMove(o.id, 1)}>
                  <ArrowDown size={16} aria-hidden="true" />
                </button>
                <button type="button" aria-label="Edit" title="Edit" className={quietButtonClass} onClick={() => onEditOutcome(o)}>
                  <Pencil size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={o.active ? 'Retire' : 'Reactivate'}
                  title={o.active ? 'Retire' : c.active ? 'Reactivate' : 'Reactivate the competency first'}
                  className={quietButtonClass}
                  disabled={!o.active && !c.active}
                  onClick={() => onChange(o.active ? 'retire' : 'reactivate', o)}
                >
                  {o.active ? <Archive size={16} aria-hidden="true" /> : <ArchiveRestore size={16} aria-hidden="true" />}
                </button>
                <button
                  type="button"
                  aria-label="Delete"
                  title={o.results > 0 ? KEPT : 'Delete'}
                  className={quietButtonClass}
                  disabled={o.results > 0}
                  onClick={() => onChange('delete', o)}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}
      {c.active && (
        <button type="button" aria-label="+ Add learning outcome" className={`mt-4 ${secondaryButtonClass}`} onClick={onAddOutcome}>
          <Plus size={15} aria-hidden="true" />
          Add learning outcome
        </button>
      )}
    </li>
  )
}
