import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { UnsavedChangesModal } from '../../../../components/common/UnsavedChangesModal'
import { primaryButtonClass } from './form-styles'

const FOCUSABLE = 'input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])'

interface FormDialogProps {
  title: string
  subtitle?: string
  /** True once something was typed. Leaving then asks first. */
  dirty: boolean
  saving: boolean
  error: string | null
  saveLabel?: string
  /** Leave out for a read-only dialog. */
  onSave?: () => void
  onClose: () => void
  children: ReactNode
}

export default function FormDialog({
  title,
  subtitle,
  dirty,
  saving,
  error,
  saveLabel = 'Save',
  onSave,
  onClose,
  children,
}: FormDialogProps) {
  const titleId = useId()
  const [leaving, setLeaving] = useState(false)
  const dialogRef = useRef<HTMLDivElement>(null)
  const confirmRef = useRef<HTMLDivElement>(null)
  /** True while an extra history entry catches the browser's Back button. */
  const guarded = useRef(false)

  // Read before the first render is shown, so an auto-focused field is not it.
  const [opener] = useState(() => document.activeElement as HTMLElement | null)

  // Focus moves into the dialog, and back to where it was on close.
  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.contains(document.activeElement)) {
      dialog.querySelector<HTMLElement>(FOCUSABLE)?.focus()
    }
    return () => opener?.focus()
  }, [opener])

  useEffect(() => {
    if (leaving) confirmRef.current?.querySelector<HTMLElement>('button')?.focus()
  }, [leaving])

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    const push = () => window.history.pushState(window.history.state, '')
    if (!guarded.current) {
      push()
      guarded.current = true
    }
    // Back lands on the same address, so the page stays. Ask, and guard again.
    const back = () => {
      push()
      setLeaving(true)
    }
    window.addEventListener('beforeunload', warn)
    window.addEventListener('popstate', back)
    return () => {
      window.removeEventListener('beforeunload', warn)
      window.removeEventListener('popstate', back)
    }
  }, [dirty])

  // Remove the extra history entry when the dialog goes away.
  useEffect(
    () => () => {
      if (guarded.current) {
        guarded.current = false
        window.history.back()
      }
    },
    [],
  )

  const close = () => {
    if (saving) return
    if (dirty) setLeaving(true)
    else onClose()
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        if (leaving) setLeaving(false)
        else close()
        return
      }
      if (event.key !== 'Tab') return
      // Keep the keyboard inside the dialog on top.
      const root = leaving ? confirmRef.current : dialogRef.current
      const items = Array.from(root?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])
      if (items.length === 0) return
      const first = items[0]
      const last = items[items.length - 1]
      const inside = root?.contains(document.activeElement)
      if (event.shiftKey && (!inside || document.activeElement === first)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (!inside || document.activeElement === last)) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 px-4 py-6">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-full w-full max-w-2xl flex-col border-t-4 border-blue-900 bg-white shadow-2xl"
      >
        <div className="border-b border-slate-200 px-6 py-5 sm:px-8">
          <h2 id={titleId} className="text-xl font-bold text-slate-900">
            {title}
          </h2>
          {subtitle && <p className="mt-1.5 text-sm leading-6 text-slate-600">{subtitle}</p>}
        </div>
        <form
          noValidate
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(e) => {
            e.preventDefault()
            onSave?.()
          }}
        >
          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-6 sm:px-8">
            {children}
            {error && (
              <p role="alert" className="border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {error}
              </p>
            )}
          </div>
          <div className="flex justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4 sm:px-8">
            <button
              type="button"
              onClick={close}
              disabled={saving}
              className="border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-blue-900 hover:text-blue-900 disabled:opacity-50"
            >
              {onSave ? 'Cancel' : 'Close'}
            </button>
            {onSave && (
              <button
                type="submit"
                disabled={saving}
                className={primaryButtonClass}
              >
                {saving ? 'Saving...' : saveLabel}
              </button>
            )}
          </div>
        </form>
      </div>
      <div ref={confirmRef}>
        <UnsavedChangesModal open={leaving} onKeepEditing={() => setLeaving(false)} onDiscard={onClose} />
      </div>
    </div>
  )
}
