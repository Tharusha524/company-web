/**
 * Small typed API client for the Laravel backend.
 * - Same-domain in production, proxied by Vite in development.
 * - Uses Sanctum cookie authentication: no tokens are stored in localStorage.
 */

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '/api/v1'

export interface ApiErrorBody {
  message: string
  errors?: Record<string, string[]>
}

export class ApiError extends Error {
  readonly status: number
  readonly errors: Record<string, string[]>

  constructor(status: number, body: ApiErrorBody) {
    super(body.message)
    this.name = 'ApiError'
    this.status = status
    this.errors = body.errors ?? {}
  }
}

function readCookie(name: string): string | undefined {
  const match = document.cookie.split('; ').find((row) => row.startsWith(`${name}=`))
  return match ? decodeURIComponent(match.split('=').slice(1).join('=')) : undefined
}

let csrfReady: Promise<void> | null = null

/** Fetches the Sanctum CSRF cookie once before the first state-changing request. */
function ensureCsrf(): Promise<void> {
  csrfReady ??= fetch('/sanctum/csrf-cookie', { credentials: 'include' }).then(() => undefined)
  return csrfReady
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export async function apiRequest<T>(
  method: Method,
  path: string,
  body?: unknown,
  init: RequestInit = {},
): Promise<T> {
  const isWrite = method !== 'GET'
  if (isWrite) await ensureCsrf()

  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  headers.set('X-Requested-With', 'XMLHttpRequest')

  const isForm = body instanceof FormData
  if (body !== undefined && !isForm) headers.set('Content-Type', 'application/json')

  const xsrf = readCookie('XSRF-TOKEN')
  if (isWrite && xsrf) headers.set('X-XSRF-TOKEN', xsrf)

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    method,
    headers,
    credentials: 'include',
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  })

  if (res.status === 204) return undefined as T

  const data: unknown = await res.json().catch(() => ({ message: res.statusText }))
  if (!res.ok) throw new ApiError(res.status, data as ApiErrorBody)
  return data as T
}

export const api = {
  get: <T>(path: string, init?: RequestInit) => apiRequest<T>('GET', path, undefined, init),
  post: <T>(path: string, body?: unknown) => apiRequest<T>('POST', path, body),
  put: <T>(path: string, body?: unknown) => apiRequest<T>('PUT', path, body),
  patch: <T>(path: string, body?: unknown) => apiRequest<T>('PATCH', path, body),
  delete: <T>(path: string) => apiRequest<T>('DELETE', path),
}

/** POST that returns a file (backups). Saves it in the browser with the server's file name. */
export async function apiDownload(path: string, body: unknown): Promise<void> {
  await ensureCsrf()
  const headers = new Headers({ Accept: 'application/json', 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' })
  const xsrf = readCookie('XSRF-TOKEN')
  if (xsrf) headers.set('X-XSRF-TOKEN', xsrf)
  const res = await fetch(`${API_BASE}${path}`, { method: 'POST', headers, credentials: 'include', body: JSON.stringify(body) })
  if (!res.ok) {
    const data: unknown = await res.json().catch(() => ({ message: res.statusText }))
    throw new ApiError(res.status, data as ApiErrorBody)
  }
  const name = /filename="?([^";]+)"?/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? 'backup'
  const url = URL.createObjectURL(await res.blob())
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
