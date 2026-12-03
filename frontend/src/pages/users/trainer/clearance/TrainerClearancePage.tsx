import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Header from '../../../../components/layout/Header'
import Sidebar from '../../../../components/layout/Sidebar'
import Footer from '../../../../components/layout/Footer'
import { Pagination } from '../../../../components/common/Pagination'
import { trainerClearanceApi } from '../../../../api/users/trainer-clearance.api'
import type {
  TrainerClearanceFilterOptions,
  TrainerClearanceListItem,
  TrainerClearanceListResponse,
  TrainerClearanceView,
} from '../../../../types/clearance.type'
import ClearanceStatusBadge from '../../../../components/clearance/ClearanceStatusBadge'
import { certificateText, formatDate } from '../../../../components/clearance/clearance-format'
import TrainerClearancePanel from './components/TrainerClearancePanel'

const DEFAULT_LIMIT = 10
const LOG_LIMIT = 10

const VIEW_LABELS: Record<Exclude<TrainerClearanceView, 'DECIDED'>, string> = {
  WAITING: 'Waiting for me',
  ALL: 'All requests',
  VALIDATED_BY_ME: 'Validated by me',
  REJECTED_BY_ME: 'Rejected by me',
}
type MainView = keyof typeof VIEW_LABELS
const MAIN_VIEWS = Object.keys(VIEW_LABELS) as MainView[]

/** The Request history table: every decision, or only one kind. */
const LOG_VIEWS: { value: TrainerClearanceView; label: string }[] = [
  { value: 'DECIDED', label: 'All my decisions' },
  { value: 'VALIDATED_BY_ME', label: 'Validated by me' },
  { value: 'REJECTED_BY_ME', label: 'Rejected by me' },
]

function readView(value: string | null): MainView {
  return MAIN_VIEWS.includes(value as MainView) ? (value as MainView) : 'WAITING'
}

function readLogView(value: string | null): TrainerClearanceView {
  return LOG_VIEWS.some((view) => view.value === value) ? (value as TrainerClearanceView) : 'DECIDED'
}

const inputClass =
  'mt-1 w-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-700'

/** One row per request. Used by the main list and by the Request history table. */
function RequestsTable({
  items,
  onOpen,
  decisions = false,
}: {
  items: TrainerClearanceListItem[]
  onOpen: (id: string) => void
  /** The history table: show this trainer's decision instead of a border. */
  decisions?: boolean
}) {
  return (
    <div className={`overflow-x-auto bg-white ${decisions ? '' : 'border border-slate-200'}`}>
      <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
        <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
          <tr>
            <th scope="col" className="whitespace-nowrap px-5 py-3">Control no.</th>
            <th scope="col" className="whitespace-nowrap px-5 py-3">Trainee</th>
            <th scope="col" className="whitespace-nowrap px-5 py-3">Program and batch</th>
            <th scope="col" className="whitespace-nowrap px-5 py-3">Certificate</th>
            <th scope="col" className="whitespace-nowrap px-5 py-3">Requested</th>
            <th scope="col" className="whitespace-nowrap px-5 py-3">{decisions ? 'My decision' : 'Status'}</th>
            <th scope="col" className="px-5 py-3"><span className="sr-only">Open</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {items.map((item) => (
            <tr key={item.id} className="hover:bg-slate-50">
              <td className="whitespace-nowrap px-5 py-4 font-mono text-slate-700">{item.controlNumber ?? '—'}</td>
              <td className="px-5 py-4">
                <p className="font-medium text-slate-900">{item.trainee.name ?? 'Unknown trainee'}</p>
                {item.trainee.systemId && <p className="text-slate-500">{item.trainee.systemId}</p>}
              </td>
              <td className="px-5 py-4">
                <p className="text-slate-900">{item.programName}</p>
                <p className="text-slate-500">{item.batchName}</p>
              </td>
              <td className="max-w-xs px-5 py-4 text-slate-700">
                {item.certificates.map((certificate) => (
                  <p key={certificate.type} className="truncate" title={certificateText(certificate)}>
                    {certificateText(certificate)}
                  </p>
                ))}
              </td>
              <td className="whitespace-nowrap px-5 py-4 text-slate-700">{formatDate(item.requestedAt)}</td>
              <td className="px-5 py-4">
                {decisions && item.myDecision ? (
                  <>
                    <p className={item.myDecision.decision === 'VALIDATED' ? 'font-medium text-green-800' : 'font-medium text-red-700'}>
                      {item.myDecision.decision === 'VALIDATED' ? 'Validated' : 'Rejected'}
                    </p>
                    <p className="text-slate-500">{formatDate(item.myDecision.at)}</p>
                  </>
                ) : (
                  <ClearanceStatusBadge status={item.status} />
                )}
              </td>
              <td className="whitespace-nowrap px-5 py-4 text-right">
                <button
                  type="button"
                  onClick={() => onOpen(item.id)}
                  className="font-semibold text-blue-800 hover:underline"
                  aria-label={`Open the request from ${item.trainee.name ?? 'this trainee'}`}
                >
                  {item.status === 'PENDING_VALIDATION' ? 'Review' : 'View'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/**
 * True when the page asked for is now past the end, for example after the last
 * request on it was decided. Rows remain on earlier pages.
 */
function pastLastPage(response: TrainerClearanceListResponse, page: number): boolean {
  return response.data.length === 0 && response.meta.total > 0 && page > response.meta.totalPages
}

/** The address with one page number changed; page 1 is left out. */
function withPage(current: URLSearchParams, key: string, page: number): URLSearchParams {
  const next = new URLSearchParams(current)
  if (page > 1) next.set(key, String(page))
  else next.delete(key)
  return next
}

/**
 * The trainer's side of the clearance pipeline (MP-61): requests from trainees
 * in their own batches. Opening one shows a side panel with the four checks,
 * Validate and Reject.
 */
export default function TrainerClearancePage() {
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get('page')) || 1)
  const limit = [10, 20, 50].includes(Number(params.get('limit'))) ? Number(params.get('limit')) : DEFAULT_LIMIT
  const view = readView(params.get('status'))
  const batchId = params.get('batch') ?? ''
  const search = params.get('search') ?? ''
  const openId = params.get('request')
  const logPage = Math.max(1, Number(params.get('logPage')) || 1)
  const logSearch = params.get('logSearch') ?? ''
  const logView = readLogView(params.get('logStatus'))

  const [options, setOptions] = useState<TrainerClearanceFilterOptions | null>(null)
  const [result, setResult] = useState<TrainerClearanceListResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [logResult, setLogResult] = useState<TrainerClearanceListResponse | null>(null)
  const [logError, setLogError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [searchInput, setSearchInput] = useState(search)
  const searchTimer = useRef<number | undefined>(undefined)
  const [logSearchInput, setLogSearchInput] = useState(logSearch)
  const logSearchTimer = useRef<number | undefined>(undefined)

  // When the address changes another way (the Back button), show its search in the box.
  const [shownSearch, setShownSearch] = useState(search)
  if (search !== shownSearch) {
    setShownSearch(search)
    if (searchInput.trim() !== search) setSearchInput(search)
  }
  const [shownLogSearch, setShownLogSearch] = useState(logSearch)
  if (logSearch !== shownLogSearch) {
    setShownLogSearch(logSearch)
    if (logSearchInput.trim() !== logSearch) setLogSearchInput(logSearch)
  }

  useEffect(() => {
    let active = true
    trainerClearanceApi
      .filterOptions()
      .then((response) => {
        if (active) setOptions(response)
      })
      // The batch filter is optional; the list still works without it.
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    trainerClearanceApi
      .list({ page, limit, status: view, search, batchId: batchId || undefined })
      .then((response) => {
        if (!active) return
        if (pastLastPage(response, page)) {
          setParams((current) => withPage(current, 'page', response.meta.totalPages), { replace: true })
          return
        }
        setResult(response)
        setError(null)
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load clearance requests.')
      })
    return () => {
      active = false
    }
  }, [page, limit, view, search, batchId, reloadKey, setParams])

  // The Request history: what this trainer already validated or rejected, so a decision never drops out of sight.
  useEffect(() => {
    let active = true
    trainerClearanceApi
      .list({ page: logPage, limit: LOG_LIMIT, status: logView, search: logSearch })
      .then((response) => {
        if (!active) return
        if (pastLastPage(response, logPage)) {
          setParams((current) => withPage(current, 'logPage', response.meta.totalPages), { replace: true })
          return
        }
        setLogResult(response)
        setLogError(null)
      })
      .catch((err: unknown) => {
        if (active) setLogError(err instanceof Error ? err.message : 'Unable to load the request history.')
      })
    return () => {
      active = false
    }
  }, [logPage, logSearch, logView, reloadKey, setParams])

  useEffect(
    () => () => {
      window.clearTimeout(searchTimer.current)
      window.clearTimeout(logSearchTimer.current)
    },
    [],
  )

  // Built from the address as it is when the change lands, so a delayed search
  // never undoes another filter or the other search box.
  const update = useCallback(
    (changes: Record<string, string | null>) => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          for (const [key, value] of Object.entries(changes)) {
            if (value) next.set(key, value)
            else next.delete(key)
          }
          return next
        },
        { replace: true },
      )
    },
    [setParams],
  )

  function handleSearch(value: string) {
    setSearchInput(value)
    window.clearTimeout(searchTimer.current)
    searchTimer.current = window.setTimeout(() => update({ search: value.trim() || null, page: null }), 300)
  }

  function handleLogSearch(value: string) {
    setLogSearchInput(value)
    window.clearTimeout(logSearchTimer.current)
    logSearchTimer.current = window.setTimeout(() => update({ logSearch: value.trim() || null, logPage: null }), 300)
  }

  const closePanel = useCallback(() => update({ request: null }), [update])
  const loading = result === null && error === null
  const filtered = Boolean(search || batchId)

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Header />
      <div className="relative flex min-h-0 flex-1">
        <Sidebar variant="trainer" />
        <main className="min-w-0 flex-1">
          <section className="mx-auto max-w-7xl px-6 py-12 lg:px-8">
            <div className="mb-8">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-blue-800">Training</p>
              <h1 className="mt-2 text-3xl font-bold text-slate-900">Clearance requests</h1>
              <p className="mt-2 max-w-2xl text-slate-600">
                Clearance and certificate requests from trainees in your batches. You check them first: hours and
                attendance, assessments, portfolio, and tools. Validated requests go on to the Registrar.
              </p>
            </div>

            <div className="mb-4 flex flex-wrap items-end gap-4">
              <div>
                <label htmlFor="trainer-cl-status" className="block text-sm font-medium text-slate-700">
                  Show
                </label>
                <select
                  id="trainer-cl-status"
                  value={view}
                  onChange={(e) => update({ status: e.target.value === 'WAITING' ? null : e.target.value, page: null })}
                  className={inputClass}
                >
                  {MAIN_VIEWS.map((value) => (
                    <option key={value} value={value}>
                      {VIEW_LABELS[value]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="trainer-cl-batch" className="block text-sm font-medium text-slate-700">
                  Batch
                </label>
                <select
                  id="trainer-cl-batch"
                  value={batchId}
                  onChange={(e) => update({ batch: e.target.value || null, page: null })}
                  className={inputClass}
                >
                  <option value="">All my batches</option>
                  {options?.batches.map((batch) => (
                    <option key={batch.id} value={batch.id}>
                      {batch.batchName} · {batch.programName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="min-w-[14rem] flex-1 sm:max-w-sm">
                <label htmlFor="trainer-cl-search" className="block text-sm font-medium text-slate-700">
                  Search trainee
                </label>
                <input
                  id="trainer-cl-search"
                  type="search"
                  value={searchInput}
                  onChange={(e) => handleSearch(e.target.value)}
                  placeholder="Name or system ID"
                  maxLength={100}
                  className={inputClass}
                />
              </div>
            </div>

            {error && (
              <div role="alert" className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                {error}{' '}
                <button type="button" className="font-semibold underline" onClick={() => setReloadKey((k) => k + 1)}>
                  Try again
                </button>
              </div>
            )}

            {loading && <p className="text-sm text-slate-500">Loading requests…</p>}

            {result && result.data.length === 0 && (
              <div className="border border-slate-200 bg-white px-6 py-12 text-center">
                <p className="font-semibold text-slate-900">
                  {filtered
                    ? 'No requests match your search.'
                    : view === 'WAITING'
                      ? 'No requests are waiting for you.'
                      : 'No requests to show.'}
                </p>
                {view === 'WAITING' && !filtered && (
                  <p className="mt-1 text-sm text-slate-600">
                    New clearance requests from your trainees will show up here.
                  </p>
                )}
              </div>
            )}

            {result && result.data.length > 0 && (
              <>
                <RequestsTable items={result.data} onOpen={(id) => update({ request: id })} />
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

            <section aria-labelledby="trainer-cl-log" className="mt-12 border border-slate-200 bg-white">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 px-5 py-5">
                <div className="min-w-0">
                  <h2 id="trainer-cl-log" className="text-xl font-bold text-slate-900">
                    Request history
                  </h2>
                  <p className="mt-1 max-w-xl text-sm text-slate-600">
                    The requests you already validated or rejected, newest decision first.
                  </p>
                </div>
                <div className="flex w-full flex-wrap gap-3 sm:w-auto">
                  <div>
                    <label htmlFor="trainer-cl-log-status" className="block text-sm font-medium text-slate-700">
                      Decision
                    </label>
                    <select
                      id="trainer-cl-log-status"
                      value={logView}
                      onChange={(e) =>
                        update({ logStatus: e.target.value === 'DECIDED' ? null : e.target.value, logPage: null })
                      }
                      className={inputClass}
                    >
                      {LOG_VIEWS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="min-w-[12rem] flex-1 sm:w-64">
                    <label htmlFor="trainer-cl-log-search" className="block text-sm font-medium text-slate-700">
                      Search trainee
                    </label>
                    <input
                      id="trainer-cl-log-search"
                      type="search"
                      value={logSearchInput}
                      onChange={(e) => handleLogSearch(e.target.value)}
                      placeholder="Name or system ID"
                      maxLength={100}
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>
              {logError && (
                <div role="alert" className="m-5 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                  {logError}{' '}
                  <button type="button" className="font-semibold underline" onClick={() => setReloadKey((k) => k + 1)}>
                    Try again
                  </button>
                </div>
              )}
              {!logResult && !logError && <p className="px-5 py-6 text-sm text-slate-500">Loading history…</p>}
              {logResult && logResult.data.length === 0 && (
                <p className="px-5 py-10 text-center text-sm text-slate-600">
                  {logSearch ? 'No requests match your search.' : 'You have not validated or rejected any request yet.'}
                </p>
              )}
              {logResult && logResult.data.length > 0 && (
                <>
                  <RequestsTable decisions items={logResult.data} onOpen={(id) => update({ request: id })} />
                  <div className="border-t border-slate-200 px-5 py-4">
                    <Pagination
                      page={logResult.meta.page}
                      limit={logResult.meta.limit}
                      total={logResult.meta.total}
                      totalPages={logResult.meta.totalPages}
                      onPageChange={(next) => update({ logPage: next > 1 ? String(next) : null })}
                    />
                  </div>
                </>
              )}
            </section>
          </section>
        </main>
      </div>
      <Footer />

      {openId && (
        <TrainerClearancePanel
          key={openId}
          requestId={openId}
          onClose={closePanel}
          onChanged={() => setReloadKey((k) => k + 1)}
        />
      )}
    </div>
  )
}
