import { useEffect, useState } from 'react'
import { dataImportApi } from '../../../../../api/users/data-import.api'
import type { ImportHistoryPage } from '../../../../../types/data-import.type'

const LIMIT = 10

/** DI-12: who imported, when, and how many rows went in or not. */
export default function ImportHistoryTable({ refreshKey }: { refreshKey: number }) {
  const [page, setPage] = useState(1)
  const [data, setData] = useState<ImportHistoryPage | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setError('')
    dataImportApi
      .history(page, LIMIT)
      .then((result) => active && setData(result))
      .catch((e: Error) => active && setError(e.message))
    return () => {
      active = false
    }
  }, [page, refreshKey])

  const pages = data ? Math.max(1, Math.ceil(data.total / LIMIT)) : 1

  return (
    <section className="border border-slate-200 bg-white" aria-labelledby="import-history-title">
      <div className="border-b border-slate-200 px-4 py-3">
        <h2 id="import-history-title" className="text-sm font-bold text-slate-900">
          Import history
        </h2>
      </div>
      {error ? (
        <p className="px-4 py-6 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : !data ? (
        <p className="px-4 py-6 text-sm text-slate-400">Loading...</p>
      ) : data.items.length === 0 ? (
        <p className="px-4 py-6 text-sm text-slate-500">No imports yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-xs">
            <thead className="bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Date and time</th>
                <th className="px-4 py-3">Imported by</th>
                <th className="px-4 py-3">File</th>
                <th className="px-4 py-3">Program</th>
                <th className="px-4 py-3 text-right">Inserted</th>
                <th className="px-4 py-3 text-right">Not imported</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.items.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-3 text-slate-700">
                    {new Date(item.importedAt).toLocaleString('en-PH')}
                  </td>
                  <td className="px-4 py-3 text-slate-900">{item.importedBy}</td>
                  <td className="px-4 py-3 text-slate-700">{item.fileName}</td>
                  <td className="px-4 py-3 text-slate-700">{item.program}</td>
                  <td className="px-4 py-3 text-right font-semibold text-green-700">{item.inserted}</td>
                  <td className="px-4 py-3 text-right font-semibold text-red-700">{item.rejected}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && pages > 1 && (
        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
          <span>
            Page {page} of {pages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
              className="border border-slate-300 px-3 py-1.5 font-semibold disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page === pages}
              onClick={() => setPage(page + 1)}
              className="border border-slate-300 px-3 py-1.5 font-semibold disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
