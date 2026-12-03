import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Pagination } from '../../../../components/common/Pagination'
import Footer from '../../../../components/layout/Footer'
import Header from '../../../../components/layout/Header'
import Sidebar from '../../../../components/layout/Sidebar'
import { registrarClearanceApi } from '../../../../api/users/registrar-clearance.api'
import type {
  RegistrarClearanceFilter,
  RegistrarClearanceFilterOptions,
  RegistrarClearanceHistoryFilter,
  RegistrarClearanceListResponse,
} from '../../../../types/registrar-clearance.type'
import { formatDate } from '../../../../components/withdrawal/withdrawal-pipeline'
import RegistrarClearancePanel from './RegistrarClearancePanel'

const DEFAULT_LIMIT = 10
const STATUS_LABELS: Record<RegistrarClearanceListResponse['data'][number]['status'], string> = {
  PENDING_VALIDATION: 'Waiting for trainer',
  TRAINER_VALIDATED: 'Waiting for registrar',
  REGISTRAR_VALIDATED: 'Validated by registrar',
  PROCESSED: 'Processed by encoder',
  RELEASED: 'Released',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled',
}
const CERTIFICATE_LABELS: Record<string, string> = {
  COC: 'COC',
  COT: 'COT',
  OTHER: 'Other',
}
const selectClass =
  'mt-1 border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-700'

function readMainStatus(value: string | null): RegistrarClearanceFilter {
  return value === 'ALL' || value === 'VALIDATED' || value === 'REJECTED' ? value : 'WAITING'
}

function readHistoryStatus(value: string | null): RegistrarClearanceHistoryFilter {
  return value === 'REGISTRAR_VALIDATED' || value === 'REJECTED' ? value : 'ALL'
}

function pageNumber(value: string | null) {
  return Math.max(1, Number(value) || 1)
}

function pageLimit(value: string | null) {
  const parsed = Number(value)
  return [10, 20, 50].includes(parsed) ? parsed : DEFAULT_LIMIT
}

function certificateNames(certificates: RegistrarClearanceListResponse['data'][number]['certificates']) {
  return certificates.map((certificate) => (
    certificate.type === 'OTHER' && certificate.otherSpecify
      ? `${CERTIFICATE_LABELS[certificate.type]}: ${certificate.otherSpecify}`
      : CERTIFICATE_LABELS[certificate.type]
  )).join(', ')
}

export default function RegistrarClearancePage() {
  const [params, setParams] = useSearchParams()
  const page = pageNumber(params.get('page'))
  const limit = pageLimit(params.get('limit'))
  const status = readMainStatus(params.get('status'))
  const search = params.get('search') ?? ''
  const programId = params.get('programId') ?? ''
  const batchId = params.get('batchId') ?? ''
  const requestId = params.get('request')
  const historyPage = pageNumber(params.get('historyPage'))
  const historyLimit = pageLimit(params.get('historyLimit'))
  const historyStatus = readHistoryStatus(params.get('historyStatus'))
  const historySearch = params.get('historySearch') ?? ''

  const [result, setResult] = useState<RegistrarClearanceListResponse | null>(null)
  const [history, setHistory] = useState<RegistrarClearanceListResponse | null>(null)
  const [options, setOptions] = useState<RegistrarClearanceFilterOptions | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [optionsError, setOptionsError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [searchInput, setSearchInput] = useState(search)
  const [historySearchInput, setHistorySearchInput] = useState(historySearch)
  const searchTimer = useRef<number | undefined>(undefined)
  const historySearchTimer = useRef<number | undefined>(undefined)

  useEffect(() => {
    let active = true
    registrarClearanceApi.filterOptions()
      .then((response) => {
        if (active) {
          setOptions(response)
          setOptionsError(null)
        }
      })
      .catch((cause: unknown) => {
        if (active) setOptionsError(cause instanceof Error ? cause.message : 'Unable to load filter options.')
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    registrarClearanceApi
      .list({ page, limit, status, search, programId, batchId })
      .then((response) => {
        if (!active) return
        setResult(response)
        setError(null)
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Unable to load clearance requests.')
      })
    return () => { active = false }
  }, [page, limit, status, search, programId, batchId, reloadKey])

  useEffect(() => {
    let active = true
    registrarClearanceApi
      .history({ page: historyPage, limit: historyLimit, status: historyStatus, search: historySearch })
      .then((response) => {
        if (!active) return
        setHistory(response)
        setHistoryError(null)
      })
      .catch((cause: unknown) => {
        if (active) setHistoryError(cause instanceof Error ? cause.message : 'Unable to load request history.')
      })
    return () => { active = false }
  }, [historyPage, historyLimit, historyStatus, historySearch, reloadKey])

  useEffect(() => {
    setSearchInput(search)
  }, [search])
  useEffect(() => {
    setHistorySearchInput(historySearch)
  }, [historySearch])
  useEffect(() => () => {
    window.clearTimeout(searchTimer.current)
    window.clearTimeout(historySearchTimer.current)
  }, [])

  const update = useCallback((changes: Record<string, string | null>) => {
    setParams((current) => {
      const next = new URLSearchParams(current)
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value)
        else next.delete(key)
      }
      return next
    }, { replace: true })
  }, [setParams])

  function handleSearch(value: string) {
    setSearchInput(value)
    window.clearTimeout(searchTimer.current)
    searchTimer.current = window.setTimeout(
      () => update({ search: value.trim() || null, page: null }),
      300,
    )
  }

  function handleHistorySearch(value: string) {
    setHistorySearchInput(value)
    window.clearTimeout(historySearchTimer.current)
    historySearchTimer.current = window.setTimeout(
      () => update({ historySearch: value.trim() || null, historyPage: null }),
      300,
    )
  }

  const closePanel = useCallback(() => update({ request: null }), [update])
  const loading = result === null && error === null
  const historyLoading = history === null && historyError === null
  const filtered = Boolean(search || programId || batchId)
  const batchChoices = (options?.batches ?? []).filter((batch) => !programId || batch.programId === programId)

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Header />
      <div className="relative flex min-h-0 flex-1">
        <Sidebar variant="registrar" />
        <main className="min-w-0 flex-1">
          <section className="mx-auto max-w-7xl px-6 py-12 lg:px-8">
            <header className="mb-8">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-blue-800">Registrar</p>
              <h1 className="mt-2 text-3xl font-bold text-slate-900">Clearance requests</h1>
              <p className="mt-2 max-w-3xl text-slate-600">
                Review trainer-validated requests. Confirm the trainee surrendered their ID, settled fees and submitted
                required documents before clearing the request for the Encoder.
              </p>
            </header>

            {optionsError && (
              <div role="alert" className="mb-4 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                Filter options could not be loaded: {optionsError}
              </div>
            )}

            <section aria-labelledby="waiting-title" className="mb-12">
              <h2 id="waiting-title" className="mb-4 text-xl font-bold text-slate-900">Clearance requests</h2>
              <div className="mb-4 flex flex-wrap items-end gap-4">
                <div>
                  <label htmlFor="registrar-clearance-status" className="block text-sm font-medium text-slate-700">Show</label>
                  <select
                    id="registrar-clearance-status"
                    value={status}
                    onChange={(event) => update({ status: event.target.value, page: null })}
                    className={selectClass}
                  >
                    <option value="WAITING">Waiting for me</option>
                    <option value="ALL">All requests</option>
                    <option value="VALIDATED">Validated by me</option>
                    <option value="REJECTED">Rejected by me</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="registrar-clearance-program" className="block text-sm font-medium text-slate-700">Program</label>
                  <select
                    id="registrar-clearance-program"
                    value={programId}
                    onChange={(event) => update({ programId: event.target.value || null, batchId: null, page: null })}
                    className={selectClass}
                  >
                    <option value="">All programs</option>
                    {(options?.programs ?? []).map((program) => <option key={program.id} value={program.id}>{program.name}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="registrar-clearance-batch" className="block text-sm font-medium text-slate-700">Batch</label>
                  <select
                    id="registrar-clearance-batch"
                    value={batchId}
                    onChange={(event) => update({ batchId: event.target.value || null, page: null })}
                    className={selectClass}
                  >
                    <option value="">All batches</option>
                    {batchChoices.map((batch) => <option key={batch.id} value={batch.id}>{batch.name}</option>)}
                  </select>
                </div>
                <div className="min-w-[14rem] flex-1 sm:max-w-sm">
                  <label htmlFor="registrar-clearance-search" className="block text-sm font-medium text-slate-700">Search trainee or control number</label>
                  <input
                    id="registrar-clearance-search"
                    type="search"
                    value={searchInput}
                    onChange={(event) => handleSearch(event.target.value)}
                    placeholder="Name, system ID or control number"
                    maxLength={100}
                    className="mt-1 w-full border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {error && (
                <div role="alert" className="mb-4 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                  {error}{' '}
                  <button type="button" className="font-semibold underline" onClick={() => setReloadKey((key) => key + 1)}>Try again</button>
                </div>
              )}
              {loading && <p className="text-sm text-slate-500">Loading requests…</p>}
              {result && result.data.length === 0 && (
                <div className="border border-slate-200 bg-white px-6 py-12 text-center">
                  <p className="font-semibold text-slate-900">
                    {filtered ? 'No requests match your filters.' : status === 'WAITING' ? 'No requests are waiting for you.' : 'No requests with this status.'}
                  </p>
                  {status === 'WAITING' && !filtered && (
                    <p className="mt-1 text-sm text-slate-600">Requests appear after the trainer validates them.</p>
                  )}
                </div>
              )}
              {result && result.data.length > 0 && (
                <>
                  <div className="overflow-x-auto border border-slate-200 bg-white">
                    <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                      <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                        <tr>
                          <th scope="col" className="px-5 py-3">Control number</th>
                          <th scope="col" className="px-5 py-3">Trainee</th>
                          <th scope="col" className="px-5 py-3">Program and batch</th>
                          <th scope="col" className="px-5 py-3">Certificates</th>
                          <th scope="col" className="px-5 py-3">Requested</th>
                          <th scope="col" className="px-5 py-3">Status</th>
                          <th scope="col" className="px-5 py-3"><span className="sr-only">Open</span></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {result.data.map((item) => (
                          <tr key={item.id} className="hover:bg-slate-50">
                            <td className="whitespace-nowrap px-5 py-4 font-medium text-slate-900">{item.controlNumber ?? '—'}</td>
                            <td className="px-5 py-4">
                              <p className="font-medium text-slate-900">{item.trainee.name ?? 'Unknown trainee'}</p>
                              <p className="text-slate-500">{item.trainee.systemId ?? '—'}</p>
                            </td>
                            <td className="px-5 py-4">
                              <p className="text-slate-900">{item.programName}</p>
                              <p className="text-slate-500">{item.batchName}</p>
                            </td>
                            <td className="max-w-xs px-5 py-4 text-slate-700">{certificateNames(item.certificates) || '—'}</td>
                            <td className="whitespace-nowrap px-5 py-4 text-slate-700">{formatDate(item.requestedAt)}</td>
                            <td className="whitespace-nowrap px-5 py-4 text-slate-700">{STATUS_LABELS[item.status]}</td>
                            <td className="whitespace-nowrap px-5 py-4 text-right">
                              <button type="button" onClick={() => update({ request: item.id })} className="font-semibold text-blue-800 hover:underline">
                                {item.status === 'TRAINER_VALIDATED' ? 'Review' : 'View'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="mt-4">
                    <Pagination
                      page={result.meta.page}
                      limit={result.meta.limit}
                      total={result.meta.total}
                      totalPages={result.meta.totalPages}
                      onPageChange={(next) => update({ page: next > 1 ? String(next) : null })}
                      onLimitChange={(next) => update({ limit: next === DEFAULT_LIMIT ? null : String(next), page: null })}
                    />
                  </div>
                </>
              )}
            </section>

            <section aria-labelledby="history-title">
              <h2 id="history-title" className="mb-4 text-xl font-bold text-slate-900">Request history</h2>
              <p className="mb-4 text-sm text-slate-600">Requests you have validated or rejected.</p>
              <div className="mb-4 flex flex-wrap items-end gap-4">
                <div>
                  <label htmlFor="registrar-clearance-history-status" className="block text-sm font-medium text-slate-700">Status</label>
                  <select
                    id="registrar-clearance-history-status"
                    value={historyStatus}
                    onChange={(event) => update({ historyStatus: event.target.value, historyPage: null })}
                    className={selectClass}
                  >
                    <option value="ALL">All decisions</option>
                    <option value="REGISTRAR_VALIDATED">Validated by me</option>
                    <option value="REJECTED">Rejected by me</option>
                  </select>
                </div>
                <div className="min-w-[14rem] flex-1 sm:max-w-sm">
                  <label htmlFor="registrar-clearance-history-search" className="block text-sm font-medium text-slate-700">Search history</label>
                  <input
                    id="registrar-clearance-history-search"
                    type="search"
                    value={historySearchInput}
                    onChange={(event) => handleHistorySearch(event.target.value)}
                    placeholder="Name, system ID or control number"
                    maxLength={100}
                    className="mt-1 w-full border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>
              {historyError && (
                <div role="alert" className="mb-4 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                  {historyError}{' '}
                  <button type="button" className="font-semibold underline" onClick={() => setReloadKey((key) => key + 1)}>Try again</button>
                </div>
              )}
              {historyLoading && <p className="text-sm text-slate-500">Loading request history…</p>}
              {history && history.data.length === 0 && (
                <div className="border border-slate-200 bg-white px-6 py-10 text-center text-sm text-slate-600">
                  {historySearch ? 'No requests match your search.' : 'No requests in your history.'}
                </div>
              )}
              {history && history.data.length > 0 && (
                <>
                  <div className="overflow-x-auto border border-slate-200 bg-white">
                    <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                      <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                        <tr>
                          <th scope="col" className="px-5 py-3">Control number</th>
                          <th scope="col" className="px-5 py-3">Trainee</th>
                          <th scope="col" className="px-5 py-3">Program and batch</th>
                          <th scope="col" className="px-5 py-3">Decision status</th>
                          <th scope="col" className="px-5 py-3">Requested</th>
                          <th scope="col" className="px-5 py-3"><span className="sr-only">Open</span></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {history.data.map((item) => (
                          <tr key={item.id} className="hover:bg-slate-50">
                            <td className="whitespace-nowrap px-5 py-4 font-medium text-slate-900">{item.controlNumber ?? '—'}</td>
                            <td className="px-5 py-4">
                              <p className="font-medium text-slate-900">{item.trainee.name ?? 'Unknown trainee'}</p>
                              <p className="text-slate-500">{item.trainee.systemId ?? '—'}</p>
                            </td>
                            <td className="px-5 py-4">
                              <p>{item.programName}</p><p className="text-slate-500">{item.batchName}</p>
                            </td>
                            <td className="whitespace-nowrap px-5 py-4 text-slate-700">{STATUS_LABELS[item.status]}</td>
                            <td className="whitespace-nowrap px-5 py-4 text-slate-700">{formatDate(item.requestedAt)}</td>
                            <td className="whitespace-nowrap px-5 py-4 text-right">
                              <button type="button" onClick={() => update({ request: item.id })} className="font-semibold text-blue-800 hover:underline">View</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="mt-4">
                    <Pagination
                      page={history.meta.page}
                      limit={history.meta.limit}
                      total={history.meta.total}
                      totalPages={history.meta.totalPages}
                      onPageChange={(next) => update({ historyPage: next > 1 ? String(next) : null })}
                      onLimitChange={(next) => update({ historyLimit: next === DEFAULT_LIMIT ? null : String(next), historyPage: null })}
                    />
                  </div>
                </>
              )}
            </section>
          </section>
        </main>
      </div>
      <Footer />
      {requestId && (
        <RegistrarClearancePanel
          key={requestId}
          requestId={requestId}
          onClose={closePanel}
          onChanged={() => setReloadKey((key) => key + 1)}
        />
      )}
    </div>
  )
}
