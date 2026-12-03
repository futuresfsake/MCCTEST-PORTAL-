import { apiFetch } from '../auth.api'
import { ApiError } from './trainer-withdrawal.api'
import type {
  RegistrarClearanceDecision,
  RegistrarClearanceDetail,
  RegistrarClearanceFilter,
  RegistrarClearanceFilterOptions,
  RegistrarClearanceHistoryFilter,
  RegistrarClearanceListResponse,
} from '../../types/registrar-clearance.type'

const configuredApiUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000'
const baseUrl = configuredApiUrl.replace(/\/$/, '')
const API_URL = baseUrl.endsWith('/api') ? baseUrl : `${baseUrl}/api`

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await apiFetch(`${API_URL}${path}`, init)
  const body = await response.json().catch(() => null)
  if (!response.ok) {
    const message = Array.isArray(body?.message) ? body.message.join(', ') : body?.message
    throw new ApiError(message ?? 'Request failed', response.status)
  }
  return body as T
}

export interface RegistrarClearanceListParams {
  page?: number
  limit?: number
  status?: RegistrarClearanceFilter
  search?: string
  programId?: string
  batchId?: string
}

export interface RegistrarClearanceHistoryParams {
  page?: number
  limit?: number
  status?: RegistrarClearanceHistoryFilter
  search?: string
}

function queryString<T extends object>(params: T) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') query.set(key, String(value))
  }
  const serialized = query.toString()
  return serialized ? `?${serialized}` : ''
}

export const registrarClearanceApi = {
  list: (params: RegistrarClearanceListParams = {}) =>
    request<RegistrarClearanceListResponse>(
      `/registrar/clearance-requests${queryString(params)}`,
    ),

  history: (params: RegistrarClearanceHistoryParams = {}) =>
    request<RegistrarClearanceListResponse>(
      `/registrar/clearance-requests/history${queryString(params)}`,
    ),

  filterOptions: () =>
    request<RegistrarClearanceFilterOptions>(
      '/registrar/clearance-requests/filter-options',
    ),

  get: (id: string) =>
    request<RegistrarClearanceDetail>(`/registrar/clearance-requests/${id}`),

  decide: (id: string, decision: RegistrarClearanceDecision) =>
    request<RegistrarClearanceDetail>(`/registrar/clearance-requests/${id}/validate`, {
      method: 'PATCH',
      body: JSON.stringify(decision),
    }),
}
