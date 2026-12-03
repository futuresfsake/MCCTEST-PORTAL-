import { useEffect, useState } from 'react'
import { Info, Plus } from 'lucide-react'
import { competencySetupApi } from '../../../../../api/users/trainer-competencies.api'
import {
  CATEGORY_LABELS,
  type CompetencyCategory,
  type ProgramStructure,
  type SetupCompetency,
  type SetupHistory,
  type SetupOutcome,
  type SetupProgram,
} from '../../../../../types/competency.type'
import FormDialog from '../../shared/FormDialog'
import { CompetencyDialog, OutcomeDialog } from './SetupDialogs'
import CompetencyCard from './CompetencyCard'
import SetupHistoryPanel from './SetupHistoryPanel'
import { CATEGORY_LOOK } from '../../shared/category-looks'
import { cardClass, emptyClass, errorText, inputClass, labelClass, secondaryButtonClass } from '../../shared/form-styles'

const PAST = { retire: 'Retired', reactivate: 'Reactivated', delete: 'Deleted' }

type Dialog =
  | { kind: 'competency'; category: CompetencyCategory; competency?: SetupCompetency }
  | { kind: 'outcome'; competency: SetupCompetency; outcome?: SetupOutcome }
  | { kind: 'confirm'; title: string; message: string; label: string; run: () => Promise<ProgramStructure>; done: string }

interface SetupTabProps {
  programId: string
  onProgramChange: (id: string) => void
  onToast: (message: string) => void
}

export default function SetupTab({ programId, onProgramChange, onToast }: SetupTabProps) {
  const [programs, setPrograms] = useState<SetupProgram[] | null>(null)
  const [structure, setStructure] = useState<ProgramStructure | null>(null)
  const [loadedHistory, setHistory] = useState<{ programId: string; data: SetupHistory } | null>(null)
  const [historyPage, setHistoryPage] = useState(1)
  const [error, setError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [warning, setWarning] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let active = true
    competencySetupApi
      .programs()
      .then((r) => active && setPrograms(r.data))
      .catch((e: unknown) => active && setError(errorText(e)))
    return () => {
      active = false
    }
  }, [version])

  const selected = programs?.some((p) => p.id === programId) ? programId : programs?.[0]?.id ?? ''

  useEffect(() => {
    if (!selected) return
    let active = true
    setError(null)
    competencySetupApi
      .structure(selected)
      .then((r) => active && setStructure(r))
      .catch((e: unknown) => active && setError(errorText(e)))
    return () => {
      active = false
    }
  }, [selected, version])

  useEffect(() => {
    if (!selected) return
    let active = true
    competencySetupApi
      .history(selected, historyPage)
      .then((r) => active && setHistory({ programId: selected, data: r }))
      .catch(() => active && setHistory(null))
    return () => {
      active = false
    }
  }, [selected, historyPage, version, structure])

  useEffect(() => {
    if (programs && programId && programId !== selected) onProgramChange(selected)
  }, [programs, programId, selected, onProgramChange])

  const current = structure?.program.id === selected ? structure : null
  const history = loadedHistory?.programId === selected ? loadedHistory.data : null

  function saved(next: ProgramStructure, message: string) {
    setStructure(next)
    setDialog(null)
    setActionError(null)
    setHistoryPage(1)
    onToast(message)
  }

  /** Who a change affects, once grading of this program has started. */
  async function impactText(): Promise<string | null> {
    const impact = await competencySetupApi.impact(selected)
    if (!impact.gradingStarted) return null
    return `Grading has started. This list is shared: ${impact.trainees} enrolled ${impact.trainees === 1 ? 'trainee' : 'trainees'} in ${impact.batches} ongoing ${impact.batches === 1 ? 'batch' : 'batches'} are affected.`
  }

  async function open(next: Dialog) {
    setActionError(null)
    try {
      setWarning(await impactText())
      setDialog(next)
    } catch (e) {
      setActionError(errorText(e))
    }
  }

  async function runConfirm() {
    if (dialog?.kind !== 'confirm') return
    setBusy(true)
    try {
      saved(await dialog.run(), dialog.done)
    } catch (e) {
      setActionError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  async function move(competencyId: string, outcomeId: string | null, step: -1 | 1) {
    if (!current) return
    const categories = current.categories.map((c) => ({ ...c, competencies: [...c.competencies] }))
    for (const group of categories) {
      const index = group.competencies.findIndex((c) => c.id === competencyId)
      if (index < 0) continue
      if (outcomeId === null) {
        const list = group.competencies
        ;[list[index], list[index + step]] = [list[index + step], list[index]]
      } else {
        const outcomes = [...group.competencies[index].outcomes]
        const at = outcomes.findIndex((o) => o.id === outcomeId)
        ;[outcomes[at], outcomes[at + step]] = [outcomes[at + step], outcomes[at]]
        group.competencies[index] = { ...group.competencies[index], outcomes }
      }
    }
    setBusy(true)
    setActionError(null)
    try {
      const order = categories.flatMap((g) =>
        g.competencies.map((c) => ({ competencyId: c.id, outcomeIds: c.outcomes.map((o) => o.id) })),
      )
      saved(await competencySetupApi.reorder(selected, order), 'Order saved.')
    } catch (e) {
      setActionError(errorText(e))
      setVersion((v) => v + 1)
    } finally {
      setBusy(false)
    }
  }

  function confirmChange(kind: 'competencies' | 'outcomes', id: string, name: string, action: 'retire' | 'reactivate' | 'delete') {
    const word = action.charAt(0).toUpperCase() + action.slice(1)
    void open({
      kind: 'confirm',
      title: `${word} ${name}?`,
      message:
        action === 'retire'
          ? 'It is hidden from new grading and from the progress totals. Old results are kept, and you can reactivate it.'
          : action === 'delete'
            ? 'This removes it from the list. It has no results.'
            : 'It returns to grading and to the progress totals.',
      label: word,
      run: () =>
        action === 'delete' ? competencySetupApi.remove(kind, id) : competencySetupApi.setActive(kind, id, action === 'reactivate'),
      done: `${PAST[action]} ${name}.`,
    })
  }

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
  if (!programs) return <p className={emptyClass}>Loading your programs...</p>
  if (programs.length === 0) {
    return <p className={emptyClass}>No program yet. Programs appear here once you are assigned to a batch.</p>
  }

  const all = current?.categories.flatMap((c) => c.competencies) ?? []
  const empty = current !== null && all.length === 0
  const active = all.filter((c) => c.active)
  const activeOutcomes = active.reduce((sum, c) => sum + c.outcomes.filter((o) => o.active).length, 0)

  return (
    <div className="space-y-6">
      <div className={`${cardClass} grid gap-5 p-5 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:items-end`}>
        <label className="block">
          <span className={labelClass}>Program</span>
          <select
            value={selected}
            onChange={(e) => {
              setHistoryPage(1)
              onProgramChange(e.target.value)
            }}
            className={inputClass}
          >
            {programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.programCode})
              </option>
            ))}
          </select>
        </label>
        {current && (
          <dl className="flex gap-10 md:justify-end">
            {[
              ['Active competencies', active.length],
              ['Active outcomes', activeOutcomes],
              ['Retired competencies', all.length - active.length],
            ].map(([label, value]) => (
              <div key={label} className="flex flex-col-reverse">
                <dt className="text-xs text-slate-500">{label}</dt>
                <dd className="text-2xl font-bold text-slate-900">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      <p className="flex items-start gap-3 border border-blue-100 bg-blue-50 p-4 text-sm leading-6 text-blue-900">
        <Info size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
        Each program has one list, shared by its batches. Retire an item that already has results; it keeps its history.
      </p>

      {actionError && !dialog && (
        <p role="alert" className="border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {actionError}
        </p>
      )}
      {!current && <p className={emptyClass}>Loading the list...</p>}
      {empty && <p className={emptyClass}>Nothing is set up for this program yet. Add its first competency under a category below.</p>}

      <div className={`grid gap-6 ${history && history.total > 0 ? 'xl:grid-cols-[minmax(0,1fr)_20rem]' : ''}`}>
        <div className="min-w-0 space-y-6">
          {current?.categories.map((group) => (
            <section key={group.category} className={cardClass}>
              <div className={`flex flex-wrap items-center justify-between gap-3 border-b border-l-4 border-b-slate-200 bg-slate-50 px-5 py-4 ${CATEGORY_LOOK[group.category].accent}`}>
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">{CATEGORY_LABELS[group.category]} competencies</h2>
                  <p className="text-sm text-slate-500">
                    {group.competencies.length === 0
                      ? 'None yet.'
                      : `${group.competencies.length} ${group.competencies.length === 1 ? 'competency' : 'competencies'}`}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="+ Add competency"
                  className={secondaryButtonClass}
                  onClick={() => void open({ kind: 'competency', category: group.category })}
                >
                  <Plus size={15} aria-hidden="true" />
                  Add competency
                </button>
              </div>
              {group.competencies.length > 0 && (
                <ul className="divide-y divide-slate-200">
                  {group.competencies.map((c, index) => (
                    <CompetencyCard
                      key={c.id}
                      competency={c}
                      first={index === 0}
                      last={index === group.competencies.length - 1}
                      busy={busy}
                      onMove={(outcomeId, step) => void move(c.id, outcomeId, step)}
                      onEdit={() => void open({ kind: 'competency', category: c.category, competency: c })}
                      onAddOutcome={() => void open({ kind: 'outcome', competency: c })}
                      onEditOutcome={(outcome) => void open({ kind: 'outcome', competency: c, outcome })}
                      onChange={(action, outcome) =>
                        outcome
                          ? confirmChange('outcomes', outcome.id, `outcome ${outcome.number}`, action)
                          : confirmChange('competencies', c.id, c.code, action)
                      }
                    />
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
        {history && history.total > 0 && <SetupHistoryPanel history={history} onPage={setHistoryPage} />}
      </div>

      {dialog?.kind === 'competency' && (
        <CompetencyDialog
          programId={selected}
          category={dialog.category}
          competency={dialog.competency}
          warning={warning}
          onClose={() => setDialog(null)}
          onSaved={saved}
        />
      )}
      {dialog?.kind === 'outcome' && (
        <OutcomeDialog competency={dialog.competency} outcome={dialog.outcome} warning={warning} onClose={() => setDialog(null)} onSaved={saved} />
      )}
      {dialog?.kind === 'confirm' && (
        <FormDialog
          title={dialog.title}
          dirty={false}
          saving={busy}
          error={actionError}
          saveLabel={dialog.label}
          onSave={() => void runConfirm()}
          onClose={() => {
            setDialog(null)
            setActionError(null)
            setVersion((v) => v + 1)
          }}
        >
          <p className="text-sm leading-6 text-slate-700">{dialog.message}</p>
          {warning && <p className="border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{warning}</p>}
        </FormDialog>
      )}
    </div>
  )
}
