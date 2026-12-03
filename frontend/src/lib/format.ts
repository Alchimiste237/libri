import type { Currency } from './types'

export function formatMoney(amount: number | string, currency: Currency | string = 'XAF', locale = 'en'): string {
  const value = typeof amount === 'string' ? Number(amount) : amount
  const digits = currency === 'XAF' ? 0 : 2

  return new Intl.NumberFormat(locale === 'fr' ? 'fr-FR' : 'en-GB', {
    style: 'currency',
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(Number.isFinite(value) ? value : 0)
}

export function formatDate(value: string | null | undefined, locale = 'en', withTime = false): string {
  if (!value) return '—'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return '—'

  return new Intl.DateTimeFormat(locale === 'fr' ? 'fr-FR' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(date)
}

export function formatDuration(seconds: number, locale = 'en'): string {
  const totalMinutes = Math.round(seconds / 60)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  const h = locale === 'fr' ? 'h' : 'h'
  const m = locale === 'fr' ? 'min' : 'min'

  if (hours === 0) return `${minutes} ${m}`
  if (minutes === 0) return `${hours}${h}`

  return `${hours}${h} ${minutes}${m}`
}

export function formatCompact(value: number, locale = 'en'): string {
  return new Intl.NumberFormat(locale === 'fr' ? 'fr-FR' : 'en-GB', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value)
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

const COVER_GRADIENTS = [
  ['#1d2b3a', '#3f5d72', '#c08a3e'],
  ['#3a2418', '#7a4a2a', '#e0b76d'],
  ['#20362f', '#3f6b58', '#d8c8a3'],
  ['#2a1f36', '#5b4472', '#e0b76d'],
  ['#3b1f24', '#7b3a3f', '#efd9ae'],
  ['#1b2b2b', '#355b5b', '#cfae72'],
  ['#2f2a1c', '#6a5a2f', '#f0dcae'],
]

export function coverPalette(seed: string): [string, string, string] {
  let hash = 0

  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 997
  }

  return COVER_GRADIENTS[hash % COVER_GRADIENTS.length] as [string, string, string]
}

export function isClientError(error: unknown): error is { message: string } {
  return typeof error === 'object' && error !== null && 'message' in error
}

export function plural(count: number, singular: string, pluralForm: string): string {
  return count === 1 ? singular : pluralForm
}
