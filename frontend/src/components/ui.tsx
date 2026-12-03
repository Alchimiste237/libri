import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { AlertCircle, ChevronLeft, ChevronRight, Inbox, Loader2, X } from 'lucide-react'
import { useI18n } from '../i18n'
import { ApiError } from '../lib/api'
import type { Paginated } from '../lib/types'

export function Spinner({ className = '' }: { className?: string }) {
  return <Loader2 className={`h-5 w-5 animate-spin ${className}`} aria-hidden="true" />
}

export function PageLoader({ label }: { label?: string }) {
  const { t } = useI18n()

  return (
    <div className="flex min-h-[40vh] items-center justify-center gap-3 text-sm text-muted">
      <Spinner className="text-gold-600" />
      <span>{label ?? t('common.loading')}</span>
    </div>
  )
}

export function Field({
  label,
  error,
  hint,
  children,
  required,
}: {
  label?: string
  error?: string
  hint?: string
  children: ReactNode
  required?: boolean
}) {
  return (
    <div>
      {label && (
        <label className="label">
          {label}
          {required && <span className="ml-1 text-gold-600">*</span>}
        </label>
      )}
      {children}
      {hint && !error && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
      {error && <p className="mt-1.5 text-xs font-medium text-red-600">{error}</p>}
    </div>
  )
}

const alertTones = {
  error: 'border-red-200 bg-red-50 text-red-800',
  success: 'border-forest-500/25 bg-forest-50 text-forest-700',
  info: 'border-gold-200 bg-gold-50 text-gold-600',
  warning: 'border-amber-200 bg-amber-50 text-amber-800',
} as const

export function Alert({
  tone = 'error',
  children,
  onDismiss,
}: {
  tone?: keyof typeof alertTones
  children: ReactNode
  onDismiss?: () => void
}) {
  return (
    <div className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${alertTones[tone]}`}>
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="flex-1">{children}</div>
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label="Dismiss" className="opacity-60 hover:opacity-100">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  )
}

export function QueryError({ error }: { error: unknown }) {
  return <Alert tone="error">{error instanceof ApiError ? error.message : 'Something went wrong.'}</Alert>
}

const badgeTones = {
  neutral: 'bg-paper-deep text-ink/70 border-line',
  gold: 'bg-gold-50 text-gold-600 border-gold-200',
  green: 'bg-forest-50 text-forest-700 border-forest-500/25',
  red: 'bg-red-50 text-red-700 border-red-200',
  blue: 'bg-sky-50 text-sky-700 border-sky-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
} as const

export function Badge({
  tone = 'neutral',
  children,
  className = '',
}: {
  tone?: keyof typeof badgeTones
  children: ReactNode
  className?: string
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[0.68rem] font-semibold uppercase tracking-wide ${badgeTones[tone]} ${className}`}
    >
      {children}
    </span>
  )
}

const statusTones: Record<string, keyof typeof badgeTones> = {
  published: 'green',
  active: 'green',
  paid: 'green',
  succeeded: 'green',
  resolved: 'green',
  pending: 'amber',
  processing: 'blue',
  reviewing: 'blue',
  accrued: 'blue',
  calculated: 'blue',
  draft: 'neutral',
  cancelled: 'neutral',
  expired: 'neutral',
  past_due: 'red',
  rejected: 'red',
  failed: 'red',
  refunded: 'amber',
  open: 'amber',
  dismissed: 'neutral',
}

export function StatusBadge({ status }: { status: string }) {
  const { t } = useI18n()
  const tone = statusTones[status] ?? 'neutral'

  return <Badge tone={tone}>{t(`status.${status}`) || status}</Badge>
}

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  wide = false,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  footer?: ReactNode
  wide?: boolean
}) {
  useEffect(() => {
    if (!open) return

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }

    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-0 backdrop-blur-sm sm:items-center sm:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white shadow-soft sm:rounded-2xl ${
          wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'
        }`}
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button type="button" onClick={onClose} className="btn-ghost p-2" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="px-5 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line bg-paper/50 px-5 py-4">{footer}</div>}
      </div>
    </div>
  )
}

export function EmptyState({
  title,
  body,
  action,
  icon,
}: {
  title: string
  body?: string
  action?: ReactNode
  icon?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-white/60 px-6 py-14 text-center">
      <div className="mb-3 text-gold-500">{icon ?? <Inbox className="h-8 w-8" />}</div>
      <h3 className="text-lg">{title}</h3>
      {body && <p className="mt-1 max-w-md text-sm text-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function Pagination({
  meta,
  onPage,
}: {
  meta: Paginated<unknown>['meta']
  onPage: (page: number) => void
}) {
  const { t } = useI18n()

  if (!meta || meta.last_page <= 1) return null

  return (
    <div className="mt-8 flex items-center justify-between gap-3">
      <p className="text-xs text-muted">
        {t('common.page')} {meta.current_page} {t('common.of')} {meta.last_page}
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          className="btn-secondary btn-sm"
          onClick={() => onPage(meta.current_page - 1)}
          disabled={meta.current_page <= 1}
        >
          <ChevronLeft className="h-4 w-4" /> {t('common.previous')}
        </button>
        <button
          type="button"
          className="btn-secondary btn-sm"
          onClick={() => onPage(meta.current_page + 1)}
          disabled={meta.current_page >= meta.last_page}
        >
          {t('common.next')} <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

export function StatCard({
  label,
  value,
  hint,
  tone = 'default',
}: {
  label: string
  value: ReactNode
  hint?: ReactNode
  tone?: 'default' | 'gold' | 'green'
}) {
  const toneClass =
    tone === 'gold'
      ? 'border-gold-200 bg-gold-50/60'
      : tone === 'green'
        ? 'border-forest-500/20 bg-forest-50/70'
        : 'border-line bg-white'

  return (
    <div className={`rounded-2xl border p-4 ${toneClass}`}>
      <p className="text-[0.68rem] font-semibold uppercase tracking-wider text-muted">{label}</p>
      <p className="mt-2 font-display text-2xl text-ink">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  )
}

export function ProgressBar({ percent, className = '' }: { percent: number; className?: string }) {
  return (
    <div className={`h-1.5 w-full overflow-hidden rounded-full bg-paper-deep ${className}`}>
      <div
        className="h-full rounded-full bg-gold-500 transition-all"
        style={{ width: `${Math.max(0, Math.min(100, percent))}%` }}
      />
    </div>
  )
}

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow?: string
  title: string
  subtitle?: string
  action?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2 className="mt-1 text-2xl sm:text-3xl">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}
