import { useRef, useState } from 'react'
import AdminPageShell from '../../../../components/admin/AdminPageShell'
import { dataImportApi } from '../../../../api/users/data-import.api'
import type { ImportPreview, ImportResult } from '../../../../types/data-import.type'
import ImportHistoryTable from './components/ImportHistoryTable'
import ImportPreviewTable from './components/ImportPreviewTable'

type Busy = '' | 'preview' | 'confirm' | 'download'

function Stat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="border border-slate-200 bg-white px-4 py-3">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${tone}`}>{value}</p>
    </div>
  )
}

/** Admin Import Data page (/admin/import-data): legacy Excel trainee records (MP-44). */
export default function AdminImportDataPage() {
  const inputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const [result, setResult] = useState<ImportResult | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<Busy>('')
  const [confirming, setConfirming] = useState(false)
  const [historyKey, setHistoryKey] = useState(0)

  const reset = () => {
    setFile(null)
    setPreview(null)
    setConfirming(false)
    setError('')
    if (inputRef.current) inputRef.current.value = ''
  }

  const choose = (chosen: File | null) => {
    setFile(chosen)
    setPreview(null)
    setResult(null)
    setConfirming(false)
    setError('')
  }

  const runPreview = async () => {
    if (!file) return
    setBusy('preview')
    setError('')
    try {
      setPreview(await dataImportApi.preview(file))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy('')
    }
  }

  const runConfirm = async () => {
    if (!file) return
    setBusy('confirm')
    setError('')
    try {
      const done = await dataImportApi.confirm(file)
      setResult(done)
      setHistoryKey((k) => k + 1)
      reset()
    } catch (e) {
      setError((e as Error).message)
      setConfirming(false)
    } finally {
      setBusy('')
    }
  }

  const download = async () => {
    if (!file) return
    setBusy('download')
    setError('')
    try {
      const blob = await dataImportApi.rejectedRows(file)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${file.name.replace(/\.xlsx$/i, '')}_rejected_rows.xlsx`
      link.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy('')
    }
  }

  const counts = preview?.counts
  const notImported = counts ? counts.rejected + counts.existing + counts.duplicates : 0

  return (
    <AdminPageShell
      eyebrow="Data"
      title="Import Data"
      description="Upload old Excel trainee records. Nothing is saved until you check the preview and confirm."
    >
      <div className="space-y-6">
        {result && (
          <div role="status" className="border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
            <span className="font-semibold">{result.fileName}</span>: {result.inserted} trainees imported into{' '}
            {result.program}. {result.notImported} rows were not imported.
          </div>
        )}

        <section className="border border-slate-200 bg-white p-5">
          <label htmlFor="import-file" className="text-sm font-bold text-slate-900">
            Excel file
          </label>
          <p className="mt-1 text-xs text-slate-500">
            An .xlsx workbook in the MIS template or a similar layout, with the batch title (for example
            &ldquo;BATCH 71 AUTOCAD&rdquo;) above the headers. Only the first sheet is read. Up to 10 MB.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <input
              ref={inputRef}
              id="import-file"
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={(e) => choose(e.target.files?.[0] ?? null)}
              className="text-xs text-slate-700 file:mr-3 file:border file:border-slate-300 file:bg-white file:px-3 file:py-2 file:text-xs file:font-semibold file:text-slate-700 hover:file:bg-slate-50"
            />
            <button
              type="button"
              disabled={!file || busy !== ''}
              onClick={runPreview}
              className="bg-blue-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-950 disabled:opacity-50"
            >
              {busy === 'preview' ? 'Checking...' : 'Check file'}
            </button>
          </div>
          {error && (
            <p role="alert" className="mt-4 border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}
        </section>

        {preview && counts && (
          <section className="space-y-4" aria-label="Preview">
            <div className="border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Preview</p>
                  <h2 className="mt-1 text-lg font-bold text-slate-900">{preview.title}</h2>
                  <p className="text-xs text-slate-600">
                    Program: <span className="font-semibold">{preview.program.name}</span> · File:{' '}
                    {preview.fileName} · Sheet: {preview.sheetName}
                  </p>
                  {preview.ignoredColumns.length > 0 && (
                    <p className="mt-1 text-xs text-slate-500">
                      Columns not imported: {preview.ignoredColumns.join(', ')}
                    </p>
                  )}
                  {preview.skippedRows.length > 0 && (
                    <p className="mt-1 text-xs text-slate-500">
                      Skipped (blank or separator): Excel row {preview.skippedRows.join(', ')}
                    </p>
                  )}
                  <p className="mt-1 text-xs text-slate-500">
                    Imported trainees are stored as history: the Registrar can find them when enrolling, but they
                    cannot log in. No enrollment is created; the status shown comes from the records already in the
                    system.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={download}
                    disabled={notImported === 0 || busy !== ''}
                    className="border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                  >
                    {busy === 'download' ? 'Preparing...' : `Download rejected rows (${notImported})`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirming(true)}
                    disabled={counts.ready === 0 || busy !== ''}
                    className="bg-blue-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-950 disabled:opacity-50"
                  >
                    Import {counts.ready} trainees
                  </button>
                </div>
              </div>

              {confirming && (
                <div role="dialog" aria-label="Confirm import" className="mt-4 border border-blue-200 bg-blue-50 p-4">
                  <p className="text-sm text-slate-800">
                    Import <span className="font-semibold">{counts.ready}</span> trainees into{' '}
                    <span className="font-semibold">{preview.program.name}</span>? {notImported} rows will not be
                    imported. The file is checked again when you confirm; if anything fails, nothing is saved.
                  </p>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={runConfirm}
                      disabled={busy !== ''}
                      className="bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-950 disabled:opacity-50"
                    >
                      {busy === 'confirm' ? 'Importing...' : 'Confirm import'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirming(false)}
                      disabled={busy !== ''}
                      className="border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-7">
              <Stat label="Ready" value={counts.ready} tone="text-green-700" />
              <Stat label="Cleaned" value={counts.cleaned} tone="text-sky-700" />
              <Stat label="Check" value={counts.warnings} tone="text-amber-700" />
              <Stat label="Rejected" value={counts.rejected} tone="text-red-700" />
              <Stat label="Already in system" value={counts.existing} tone="text-slate-700" />
              <Stat label="Repeated in file" value={counts.duplicates} tone="text-slate-700" />
              <Stat label="Skipped rows" value={counts.skipped} tone="text-slate-500" />
            </div>

            <ImportPreviewTable rows={preview.rows} />
          </section>
        )}

        <ImportHistoryTable refreshKey={historyKey} />
      </div>
    </AdminPageShell>
  )
}
