// Default is same-origin /api (production behind Caddy). Local dev sets
// VITE_API_URL=http://localhost:8000/api in frontend/.env.
const BASE_URL = (import.meta.env.VITE_API_URL ?? '/api').replace(/\/$/, '')

const LOCALE_KEY = 'libri.locale'

export class ApiError extends Error {
  status: number
  code?: string
  errors: Record<string, string[]>

  constructor(message: string, status: number, errors: Record<string, string[]> = {}, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
    this.code = code
  }

  fieldError(field: string): string | undefined {
    return this.errors[field]?.[0]
  }
}

/**
 * Reads the encrypted XSRF-TOKEN cookie set by Laravel so state-changing
 * requests pass CSRF validation when using httpOnly session cookies.
 */
function xsrfToken(): string | undefined {
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/)
  return match ? decodeURIComponent(match[1]) : undefined
}

export function currentLocale(): 'en' | 'fr' {
  return localStorage.getItem(LOCALE_KEY) === 'fr' ? 'fr' : 'en'
}

export function setStoredLocale(locale: string) {
  localStorage.setItem(LOCALE_KEY, locale)
}

/** Ensures the Laravel session + XSRF-TOKEN cookies exist (idempotent). */
export async function ensureCsrfCookie(): Promise<void> {
  const base = BASE_URL.replace(/\/api$/, '')
  try {
    await fetch(`${base}/sanctum/csrf-cookie`, {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    })
  } catch {
    // Offline or API unreachable — the next request will surface the error.
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  form?: FormData
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? 'GET'
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Locale': currentLocale(),
  }

  const token = xsrfToken()
  if (token && method !== 'GET') {
    headers['X-XSRF-TOKEN'] = token
  }

  let payload: BodyInit | undefined

  if (options.form) {
    payload = options.form
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(options.body)
  }

  let response: Response

  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: payload,
      credentials: 'include',
    })
  } catch {
    throw new ApiError('Cannot reach the Libri server. Is the API running?', 0)
  }

  if (response.status === 204) {
    return undefined as T
  }

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    if (response.status === 401) {
      window.dispatchEvent(new Event('libri:unauthorized'))
    }

    const message =
      (data && typeof data === 'object' && 'message' in data && String(data.message)) ||
      'Something went wrong. Please try again.'

    const errors =
      data && typeof data === 'object' && 'errors' in data
        ? (data.errors as Record<string, string[]>)
        : {}

    const code =
      data && typeof data === 'object' && 'code' in data && typeof data.code === 'string'
        ? data.code
        : undefined

    throw new ApiError(message, response.status, errors, code)
  }

  return data as T
}

export function queryString(params: Record<string, string | number | boolean | undefined | null>): string {
  const search = new URLSearchParams()

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value))
    }
  })

  const result = search.toString()

  return result ? `?${result}` : ''
}

export const API_URL = BASE_URL
