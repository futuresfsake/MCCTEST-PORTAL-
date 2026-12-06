import { apiFetch, authHeaders } from '../auth.api'
import type {
  ImportHistoryPage,
  ImportPreview,
  ImportResult,
} from '../../types/data-import.type'

const configuredApiUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000'
const API_URL = configuredApiUrl.replace(/\/$/, '').endsWith('/api')
  ? configuredApiUrl.replace(/\/$/, '')
  : `${configuredApiUrl.replace(/\/$/, '')}/api`

async function errorMessage(response: Response): Promise<string> {
  const body = await response.json().catch(() => null)
  if (response.status === 413) return 'The file is larger than 10 MB.'
  const message = Array.isArray(body?.message) ? body.message.join(', ') : body?.message
  return message ?? 'Request failed'
}

/** Sends the workbook as multipart; the browser sets the content type. */
async function upload(path: string, file: File): Promise<Response> {
  const headers = new Headers(authHeaders())
  headers.delete('Content-Type')
  const body = new FormData()
  body.append('file', file)
  const response = await fetch(`${API_URL}${path}`, { method: 'POST', headers, body })
  if (!response.ok) throw new Error(await errorMessage(response))
  return response
}

export const dataImportApi = {
  /** Checks the file; nothing is saved. */
  preview: async (file: File) =>
    (await (await upload('/admin/import-data/preview', file)).json()) as ImportPreview,

  /** Inserts the rows that are ready, in one transaction. */
  confirm: async (file: File) =>
    (await (await upload('/admin/import-data/confirm', file)).json()) as ImportResult,

  /** The rows that will not be imported, with the reason, as .xlsx. */
  rejectedRows: async (file: File) =>
    (await upload('/admin/import-data/rejected-rows', file)).blob(),

  history: async (page: number, limit: number) => {
    const response = await apiFetch(
      `${API_URL}/admin/import-data/history?${new URLSearchParams({ page: String(page), limit: String(limit) })}`,
      { cache: 'no-store' },
    )
    if (!response.ok) throw new Error(await errorMessage(response))
    return (await response.json()) as ImportHistoryPage
  },
}
