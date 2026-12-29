export interface Me {
  id: number
  username: string
  display_name: string
  role: Role
  permissions: string[]
}

export type Role = 'viewer' | 'approver' | 'administrator'

export interface PendingRequest {
  nonce: string
  approval_id: string
  tool: string
  namespace: string
  resource: string
  created_at: string
  expires_at: string
  payload_hash: string
  payload: string
}

export interface Decision {
  approval_id: string
  tool: string
  namespace: string
  resource: string
  outcome: 'approved' | 'executing' | 'completed' | 'failed' | 'rejected'
  decided_by: string
  decided_at: string
  reason: string | null
}

export interface AuditEvent {
  event_id: string
  event_type: string
  actor: string | null
  recorded_at: string
  details: Record<string, unknown>
}

export interface Operator {
  id: number
  username: string
  display_name: string
  email: string
  role: Role
  active: boolean
  last_login: string | null
}

export type NewOperator = Pick<Operator, 'username' | 'display_name' | 'email' | 'role'> & { api_key: string }

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
  }
}

const BASE = import.meta.env.DEV ? '/api' : ''
const KEY = 'veto-ops-key'

// Kept for this browser tab only
export const savedKey = {
  get: () => sessionStorage.getItem(KEY),
  set: (key: string) => sessionStorage.setItem(KEY, key),
  clear: () => sessionStorage.removeItem(KEY),
}

async function send(path: string, method = 'GET', body?: unknown): Promise<Response> {
  const headers = new Headers()
  const key = savedKey.get()
  if (key) headers.set('Authorization', `Api-Key ${key}`)
  if (body !== undefined) headers.set('Content-Type', 'application/json')
  try {
    return await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  } catch {
    throw new ApiError('The proxy could not be reached.', 0)
  }
}

export function explain(text: string, status: number): string {
  try {
    const { detail, message } = JSON.parse(text)
    if (Array.isArray(detail)) return detail.map((item) => `${item.loc?.at(-1)}: ${item.msg}`).join('. ')
    if (detail || message) return String(detail ?? message)
  } catch {
    // Not JSON, so there is no explanation to show
  }
  return status >= 500 ? `The proxy has a problem (error ${status}).` : `The proxy refused this (error ${status}).`
}

async function request<T>(path: string, method?: string, body?: unknown): Promise<T> {
  const response = await send(path, method, body)
  const text = await response.text()
  if (!response.ok) throw new ApiError(explain(text, response.status), response.status)
  return JSON.parse(text) as T
}

export const getMe = () => request<Me>('/approve/me')
export const listPending = () => request<PendingRequest[]>('/approve/pending')
export const listDecisions = () => request<Decision[]>('/approve/decisions')
export const listAudit = () => request<AuditEvent[]>('/approve/audit')
export const listOperators = () => request<Operator[]>('/approve/operators')
export const addOperator = (operator: NewOperator) => request<Operator>('/approve/operators', 'POST', operator)
export const removeOperator = (id: number) => request<unknown>(`/approve/operators/${id}`, 'DELETE')
export const reject = (nonce: string, reason: string) => request<unknown>('/approve/reject', 'POST', { nonce, reason })

export interface Run {
  ok: boolean
  answer: string
}

// The proxy itself answers with these when a request can't be approved. Anything else comes from the server behind it
const NOT_APPROVED = [400, 401, 403, 409, 410]

export async function approve({ nonce, approval_id }: PendingRequest): Promise<Run> {
  const response = await send('/approve/', 'POST', { nonce, approval_id })
  const answer = await response.text()
  if (NOT_APPROVED.includes(response.status)) throw new ApiError(explain(answer, response.status), response.status)
  return { ok: response.ok, answer }
}
