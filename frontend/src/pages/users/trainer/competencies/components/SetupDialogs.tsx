import { useState } from 'react'
import { competencySetupApi } from '../../../../../api/users/trainer-competencies.api'
import {
  CATEGORIES,
  CATEGORY_LABELS,
  LIMITS,
  type CompetencyCategory,
  type ProgramStructure,
  type SetupCompetency,
  type SetupOutcome,
} from '../../../../../types/competency.type'
import FormDialog from '../../shared/FormDialog'
import { errorText, inputClass, labelClass } from '../../shared/form-styles'

interface CommonProps {
  /** Text about who else the change affects, when grading has started. */
  warning: string | null
  onClose: () => void
  onSaved: (structure: ProgramStructure, message: string) => void
}

export function CompetencyDialog({
  programId,
  competency,
  category: startCategory,
  warning,
  onClose,
  onSaved,
}: CommonProps & { programId: string; competency?: SetupCompetency; category: CompetencyCategory }) {
  const [category, setCategory] = useState(startCategory)
  const [code, setCode] = useState(competency?.code ?? '')
  const [title, setTitle] = useState(competency?.title ?? '')
  const [source, setSource] = useState(competency?.sourceReference ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const dirty =
    category !== startCategory ||
    code !== (competency?.code ?? '') ||
    title !== (competency?.title ?? '') ||
    source !== (competency?.sourceReference ?? '')

  async function save() {
    if (!code.trim() || !title.trim()) {
      setError('Enter the code and the title.')
      return
    }
    setSaving(true)
    setError(null)
    const input = { category, code: code.trim(), title: title.trim(), sourceReference: source.trim() || null }
    try {
      const structure = competency
        ? await competencySetupApi.updateCompetency(competency.id, { ...input, expectedUpdatedAt: competency.updatedAt })
        : await competencySetupApi.createCompetency(programId, input)
      onSaved(structure, 'Competency saved.')
    } catch (err) {
      setError(errorText(err))
      setSaving(false)
    }
  }

  return (
    <FormDialog
      title={competency ? 'Edit competency' : 'Add competency'}
      dirty={dirty}
      saving={saving}
      error={error}
      onSave={() => void save()}
      onClose={onClose}
    >
      {warning && <p className="border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{warning}</p>}
      <label className="block">
        <span className={labelClass}>Category *</span>
        <select value={category} onChange={(e) => setCategory(e.target.value as CompetencyCategory)} className={inputClass}>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABELS[c]}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className={labelClass}>Code *</span>
        <input autoFocus value={code} maxLength={LIMITS.code} onChange={(e) => setCode(e.target.value)} className={inputClass} />
      </label>
      <label className="block">
        <span className={labelClass}>Title *</span>
        <input value={title} maxLength={LIMITS.title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
      </label>
      <label className="block">
        <span className={labelClass}>Source note (for example the Training Regulations name and version)</span>
        <input value={source} maxLength={LIMITS.sourceReference} onChange={(e) => setSource(e.target.value)} className={inputClass} />
      </label>
    </FormDialog>
  )
}

export function OutcomeDialog({
  competency,
  outcome,
  warning,
  onClose,
  onSaved,
}: CommonProps & { competency: SetupCompetency; outcome?: SetupOutcome }) {
  const nextNumber = Math.max(0, ...competency.outcomes.map((o) => o.number)) + 1
  const startNumber = String(outcome?.number ?? nextNumber)
  const [number, setNumber] = useState(startNumber)
  const [description, setDescription] = useState(outcome?.description ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const dirty = number !== startNumber || description !== (outcome?.description ?? '')

  async function save() {
    const value = Number(number)
    if (!Number.isInteger(value) || value < 1 || value > LIMITS.numberMax) {
      setError(`The number must be a whole number from 1 to ${LIMITS.numberMax}.`)
      return
    }
    if (!description.trim()) {
      setError('Enter the description.')
      return
    }
    setSaving(true)
    setError(null)
    const input = { number: value, description: description.trim() }
    try {
      const structure = outcome
        ? await competencySetupApi.updateOutcome(outcome.id, { ...input, expectedUpdatedAt: outcome.updatedAt })
        : await competencySetupApi.createOutcome(competency.id, input)
      onSaved(structure, 'Learning outcome saved.')
    } catch (err) {
      setError(errorText(err))
      setSaving(false)
    }
  }

  return (
    <FormDialog
      title={outcome ? 'Edit learning outcome' : 'Add learning outcome'}
      subtitle={`${competency.code} · ${competency.title}`}
      dirty={dirty}
      saving={saving}
      error={error}
      onSave={() => void save()}
      onClose={onClose}
    >
      {warning && <p className="border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{warning}</p>}
      <label className="block">
        <span className={labelClass}>Number *</span>
        <input type="number" min={1} max={LIMITS.numberMax} value={number} onChange={(e) => setNumber(e.target.value)} className={inputClass} />
      </label>
      <label className="block">
        <span className={labelClass}>Description *</span>
        <textarea autoFocus rows={3} maxLength={LIMITS.description} value={description} onChange={(e) => setDescription(e.target.value)} className={inputClass} />
      </label>
    </FormDialog>
  )
}
