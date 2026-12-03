import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Eye, Star } from 'lucide-react'
import { BookCover } from '../../components/BookCover'
import { PageLoader, QueryError, StatCard } from '../../components/ui'
import { useI18n } from '../../i18n'
import { api } from '../../lib/api'
import { formatDate, formatDuration } from '../../lib/format'
import type { Book } from '../../lib/types'

interface StatsResponse {
  book: Book
  stats: {
    view_count: number
    readers: number
    qualified_seconds: number
    rating_avg: number
    reviews_count: number
  }
  activity_last_30_days: Array<{ date: string; seconds: number }>
}

export default function BookStats() {
  const { slug = '' } = useParams()
  const { t, locale } = useI18n()

  const { data, isLoading, error } = useQuery({
    queryKey: ['author-book-stats', slug],
    queryFn: () => api<StatsResponse>(`/author/books/${slug}/stats`),
    enabled: Boolean(slug),
  })

  if (isLoading) return <PageLoader />
  if (error || !data) return <QueryError error={error} />

  const max = Math.max(1, ...data.activity_last_30_days.map((row) => row.seconds))

  return (
    <div>
      <Link to="/author/books" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> {t('author.layout.books')}
      </Link>

      <header className="mt-4 flex flex-wrap items-center gap-4">
        <BookCover book={data.book} className="h-24 w-16" showAuthor={false} />
        <div>
          <p className="eyebrow">{t('author.books.stats')}</p>
          <h1 className="mt-1 text-3xl">{data.book.title}</h1>
          <p className="mt-1 text-xs text-muted">
            {data.book.category?.name} · {formatDate(data.book.published_at, locale)}
          </p>
        </div>
      </header>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t('author.stat.readers')} value={data.stats.readers.toLocaleString()} />
        <StatCard label={t('author.stats.time')} value={formatDuration(data.stats.qualified_seconds, locale)} tone="gold" />
        <StatCard label={t('common.views')} value={data.stats.view_count.toLocaleString()} />
        <StatCard
          label={t('author.stats.rating')}
          value={
            <span className="inline-flex items-center gap-1">
              {data.stats.rating_avg || '—'}
              <Star className="h-4 w-4 fill-gold-500 text-gold-500" />
            </span>
          }
          hint={`${data.stats.reviews_count} ${t('common.reviews')}`}
        />
      </div>

      <section className="card mt-6 p-5">
        <h2 className="text-xl">{t('author.stats.activity')}</h2>

        {data.activity_last_30_days.length === 0 ? (
          <p className="mt-6 text-sm text-muted">{t('author.stats.noActivity')}</p>
        ) : (
          <div className="mt-6 flex h-40 items-end gap-1">
            {data.activity_last_30_days.map((row) => (
              <div key={row.date} className="group relative flex-1">
                <div
                  className="w-full rounded-t bg-forest-500/70 transition group-hover:bg-forest-600"
                  style={{ height: `${Math.max(3, (row.seconds / max) * 140)}px` }}
                />
                <div className="pointer-events-none absolute -top-8 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded bg-ink px-2 py-1 text-[0.6rem] text-paper group-hover:block">
                  {row.date} · {formatDuration(row.seconds, locale)}
                </div>
              </div>
            ))}
          </div>
        )}

        <p className="mt-4 inline-flex items-center gap-1 text-xs text-muted">
          <Eye className="h-3.5 w-3.5" /> {t('author.stats.readers')}: {data.stats.readers}
        </p>
      </section>
    </div>
  )
}
