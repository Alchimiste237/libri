import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, BookOpen, Plus, Wallet } from 'lucide-react'
import { BookCover } from '../../components/BookCover'
import { PageLoader, QueryError, StatCard, StatusBadge } from '../../components/ui'
import { useI18n } from '../../i18n'
import { api } from '../../lib/api'
import { formatDate, formatDuration, formatMoney } from '../../lib/format'
import type { Book, Payout } from '../../lib/types'

interface DashboardResponse {
  stats: {
    books_total: number
    books_published: number
    books_pending: number
    books_rejected: number
    total_views: number
    readers: number
    reading_seconds_this_month: number
  }
  earnings: {
    total_earned_xaf: number
    available_xaf: number
    paid_xaf: number
    pending_payouts_xaf: number
  }
  monthly_activity: Array<{ period: string; seconds: number }>
  top_books: Array<{ book_id: number; title: string; slug: string | null; seconds: number; readers: number }>
  recent_books: Book[]
  latest_payouts: Payout[]
}

export default function AuthorDashboard() {
  const { t, locale } = useI18n()
  const { data, isLoading, error } = useQuery({
    queryKey: ['author-dashboard'],
    queryFn: () => api<DashboardResponse>('/author/dashboard'),
  })

  if (isLoading) return <PageLoader />
  if (error || !data) return <QueryError error={error} />

  const maxSeconds = Math.max(1, ...data.monthly_activity.map((row) => row.seconds))

  return (
    <div>
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl">{t('author.dashboard.title')}</h1>
          <p className="mt-1 text-sm text-muted">{t('author.dashboard.welcomeSub')}</p>
        </div>
        <Link to="/author/books/new" className="btn-primary">
          <Plus className="h-4 w-4" /> {t('author.books.new')}
        </Link>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t('author.stat.books')} value={data.stats.books_published} hint={`${data.stats.books_pending} ${t('status.pending')}`} />
        <StatCard label={t('author.stat.readers')} value={data.stats.readers.toLocaleString()} />
        <StatCard label={t('author.stat.views')} value={data.stats.total_views.toLocaleString()} />
        <StatCard label={t('author.stat.month')} value={formatDuration(data.stats.reading_seconds_this_month, locale)} tone="gold" />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t('author.stat.earned')} value={formatMoney(data.earnings.total_earned_xaf, 'XAF', locale)} tone="green" />
        <StatCard label={t('author.stat.available')} value={formatMoney(data.earnings.available_xaf, 'XAF', locale)} />
        <StatCard label={t('author.stat.pending')} value={formatMoney(data.earnings.pending_payouts_xaf, 'XAF', locale)} />
        <StatCard label={t('author.stat.paid')} value={formatMoney(data.earnings.paid_xaf, 'XAF', locale)} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="card p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-xl">{t('author.activity.title')}</h2>
            <Link to="/author/earnings" className="text-xs font-semibold text-gold-600 hover:text-ink">
              {t('author.layout.earnings')} <ArrowRight className="inline h-3.5 w-3.5" />
            </Link>
          </div>

          {data.monthly_activity.length === 0 ? (
            <p className="mt-6 text-sm text-muted">{t('author.activity.empty')}</p>
          ) : (
            <div className="mt-6 flex h-44 items-end gap-3">
              {data.monthly_activity.map((row) => (
                <div key={row.period} className="flex flex-1 flex-col items-center gap-2">
                  <span className="text-[0.6rem] text-muted">{Math.round(row.seconds / 60)}′</span>
                  <div
                    className="w-full rounded-t-md bg-gold-400 transition hover:bg-gold-500"
                    style={{ height: `${Math.max(4, (row.seconds / maxSeconds) * 120)}px` }}
                    title={`${row.period}: ${formatDuration(row.seconds, locale)}`}
                  />
                  <span className="text-[0.6rem] uppercase tracking-wide text-muted">{row.period.slice(2)}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card p-5">
          <h2 className="text-xl">{t('author.top.title')}</h2>
          {data.top_books.length === 0 ? (
            <p className="mt-6 text-sm text-muted">{t('author.top.empty')}</p>
          ) : (
            <ol className="mt-4 divide-y divide-line">
              {data.top_books.map((row, index) => (
                <li key={row.book_id} className="flex items-center gap-3 py-3">
                  <span className="w-5 text-center font-display text-lg text-gold-500">{index + 1}</span>
                  <div className="min-w-0 flex-1">
                    <Link to={row.slug ? `/books/${row.slug}` : '#'} className="block truncate text-sm font-medium hover:text-gold-600">
                      {row.title}
                    </Link>
                    <p className="text-[0.65rem] text-muted">
                      {formatDuration(row.seconds, locale)} · {row.readers} {t('common.readers')}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="card p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-xl">{t('author.recent.title')}</h2>
            <Link to="/author/books" className="text-xs font-semibold text-gold-600 hover:text-ink">
              {t('home.seeAll')} <ArrowRight className="inline h-3.5 w-3.5" />
            </Link>
          </div>

          {data.recent_books.length === 0 ? (
            <div className="mt-6 flex flex-col items-start gap-3 rounded-xl border border-dashed border-line p-5 text-sm text-muted">
              <BookOpen className="h-6 w-6 text-gold-500" />
              {t('author.books.empty')}
              <Link to="/author/books/new" className="btn-primary btn-sm">{t('author.books.emptyCta')}</Link>
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {data.recent_books.map((book) => (
                <li key={book.id} className="flex items-center gap-3 py-3">
                  <BookCover book={book} className="h-16 w-11 shrink-0" showAuthor={false} />
                  <div className="min-w-0 flex-1">
                    <Link to={`/author/books/${book.slug}/edit`} className="block truncate text-sm font-medium hover:text-gold-600">
                      {book.title}
                    </Link>
                    <p className="mt-0.5 text-[0.65rem] text-muted">
                      {book.category?.name} · {book.chapters_count ?? book.page_count} {t('common.chapters')}
                    </p>
                  </div>
                  <StatusBadge status={book.status} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-xl">{t('author.earnings.payouts')}</h2>
            <Wallet className="h-4 w-4 text-gold-600" />
          </div>

          {data.latest_payouts.length === 0 ? (
            <p className="mt-6 text-sm text-muted">{t('author.earnings.payoutsEmpty')}</p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {data.latest_payouts.map((payout) => (
                <li key={payout.id} className="flex items-center justify-between gap-2 py-3">
                  <div>
                    <p className="text-sm font-medium">{formatMoney(payout.amount_xaf, 'XAF', locale)}</p>
                    <p className="text-[0.65rem] text-muted">
                      {payout.period} · {formatDate(payout.paid_at ?? payout.created_at, locale)}
                    </p>
                  </div>
                  <StatusBadge status={payout.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
