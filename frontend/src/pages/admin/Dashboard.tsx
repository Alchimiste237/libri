import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, BookOpen, ShieldCheck } from 'lucide-react'
import { PageLoader, QueryError, StatCard, StatusBadge } from '../../components/ui'
import { useI18n } from '../../i18n'
import { api } from '../../lib/api'
import { formatDate, formatMoney } from '../../lib/format'
import type { Book, Payment } from '../../lib/types'

interface AdminDashboardResponse {
  stats: {
    users_total: number
    readers: number
    authors: number
    suspended: number
    books_total: number
    books_published: number
    books_pending: number
    books_rejected: number
    active_subscriptions: number
    revenue_this_month_xaf: number
    payments_this_month: number
    reading_minutes_this_month: number
    open_complaints: number
    pending_payouts_xaf: number
  }
  moderation_queue: Book[]
  latest_payments: Payment[]
}

export default function AdminDashboard() {
  const { t, locale } = useI18n()

  const { data, isLoading, error } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: () => api<AdminDashboardResponse>('/admin/dashboard'),
  })

  if (isLoading) return <PageLoader />
  if (error || !data) return <QueryError error={error} />

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">{t('admin.dashboard.title')}</h1>
          <p className="mt-1 text-sm text-muted">{t('admin.dashboard.sub')}</p>
        </div>
        <Link to="/admin/settings" className="btn-secondary btn-sm">{t('admin.layout.settings')}</Link>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t('admin.stat.users')} value={data.stats.users_total.toLocaleString()} hint={`${data.stats.authors} ${t('admin.stat.authors')}`} />
        <StatCard label={t('admin.stat.subs')} value={data.stats.active_subscriptions.toLocaleString()} tone="green" />
        <StatCard label={t('admin.stat.revenue')} value={formatMoney(data.stats.revenue_this_month_xaf, 'XAF', locale)} hint={`${data.stats.payments_this_month} ${t('admin.payments.count')}`} tone="gold" />
        <StatCard label={t('admin.stat.books')} value={data.stats.books_published.toLocaleString()} hint={`${data.stats.books_pending} ${t('status.pending')}`} />
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t('admin.stat.reading')} value={data.stats.reading_minutes_this_month.toLocaleString()} />
        <StatCard label={t('admin.stat.complaints')} value={data.stats.open_complaints} />
        <StatCard label={t('admin.stat.payouts')} value={formatMoney(data.stats.pending_payouts_xaf, 'XAF', locale)} />
        <StatCard label={t('admin.stat.books')} value={data.stats.books_total} hint={`${data.stats.books_rejected} ${t('status.rejected')}`} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <section className="card p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-xl">{t('admin.queue.title')}</h2>
            <Link to="/admin/moderation" className="text-xs font-semibold text-gold-600 hover:text-ink">
              {t('admin.layout.moderation')} <ArrowRight className="inline h-3.5 w-3.5" />
            </Link>
          </div>

          {data.moderation_queue.length === 0 ? (
            <p className="mt-5 inline-flex items-center gap-2 text-sm text-muted">
              <ShieldCheck className="h-4 w-4 text-forest-500" /> {t('admin.queue.empty')}
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {data.moderation_queue.map((book) => (
                <li key={book.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <Link to="/admin/moderation" className="block truncate text-sm font-medium hover:text-gold-600">
                      <BookOpen className="mr-1 inline h-3.5 w-3.5 text-muted" /> {book.title}
                    </Link>
                    <p className="truncate text-[0.65rem] text-muted">
                      {book.author?.name} · {book.category?.name} ·{' '}
                      {book.submitted_at ? t('admin.moderation.submitted', { date: formatDate(book.submitted_at, locale) }) : ''}
                    </p>
                  </div>
                  <StatusBadge status={book.status} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-5">
          <h2 className="text-xl">{t('admin.latestPayments')}</h2>
          <ul className="mt-4 divide-y divide-line">
            {data.latest_payments.map((payment) => (
              <li key={payment.id} className="flex items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{payment.user?.name ?? payment.reference}</p>
                  <p className="text-[0.65rem] text-muted">
                    {formatDate(payment.paid_at ?? payment.created_at, locale)} · {payment.method.replace('_', ' ')}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold">{formatMoney(payment.amount, payment.currency, locale)}</p>
                  <StatusBadge status={payment.status} />
                </div>
              </li>
            ))}
          </ul>
          {data.latest_payments.length === 0 && <p className="mt-4 text-sm text-muted">{t('common.empty')}</p>}
        </section>
      </div>
    </div>
  )
}
