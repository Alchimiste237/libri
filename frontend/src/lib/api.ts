const BASE_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api').replace(/\/$/, '')

const TOKEN_KEY = 'libri.token'
const LOCALE_KEY = 'libri.locale'

export class ApiError extends Error {
  status: number
  errors: Record<string, string[]>

  constructor(message: string, status: number, errors: Record<string, string[]> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
  }

  fieldError(field: string): string | undefined {
    return this.errors[field]?.[0]
  }
}

export const authToken = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

export function currentLocale(): 'en' | 'fr' {
  return localStorage.getItem(LOCALE_KEY) === 'fr' ? 'fr' : 'en'
}

export function setStoredLocale(locale: string) {
  localStorage.setItem(LOCALE_KEY, locale)
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  form?: FormData
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Locale': currentLocale(),
  }

  const token = authToken.get()
  if (token) {
    headers.Authorization = `Bearer ${token}`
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
      method: options.method ?? 'GET',
      headers,
      body: payload,
    })
  } catch {
    throw new ApiError('Cannot reach the Libri server. Is the API running?', 0)
  }

  if (response.status === 204) {
    return undefined as T
  }

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    if (response.status === 401 && token) {
      window.dispatchEvent(new Event('libri:unauthorized'))
    }

    const message =
      (data && typeof data === 'object' && 'message' in data && String(data.message)) ||
      'Something went wrong. Please try again.'

    const errors =
      data && typeof data === 'object' && 'errors' in data
        ? (data.errors as Record<string, string[]>)
        : {}

    throw new ApiError(message, response.status, errors)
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
