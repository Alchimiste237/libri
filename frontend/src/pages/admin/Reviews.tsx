import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Star } from 'lucide-react'
import { Badge, EmptyState, PageLoader, Pagination, QueryError } from '../../components/ui'
import { useI18n } from '../../i18n'
import { api, ApiError } from '../../lib/api'
import { formatDate } from '../../lib/format'
import type { Paginated, Review } from '../../lib/types'

export default function AdminReviews() {
  const { t, locale } = useI18n()
  const queryClient = useQueryClient()
  const [hidden, setHidden] = useState('')
  const [page, setPage] = useState(1)
  const [error, setError] = useState<string | null>(null)

  const { data, isLoading, error: queryError } = useQuery({
    queryKey: ['admin-reviews', hidden, page],
    queryFn: () => api<Paginated<Review>>(`/admin/reviews?page=${page}${hidden ? `&hidden=${hidden}` : ''}`),
  })

  const toggle = useMutation({
    mutationFn: (review: Review) =>
      api(`/admin/reviews/${review.id}`, { method: 'PATCH', body: { is_hidden: !review.is_hidden } }),
    onSuccess: () => {
      setError(null)
      void queryClient.invalidateQueries({ queryKey: ['admin-reviews'] })
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : t('common.error')),
  })

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-3xl">{t('admin.reviews.title')}</h1>
        <p className="mt-1 text-sm text-muted">{t('admin.reviews.sub')}</p>
      </header>

      {error && <div className="mb-4 text-sm text-red-600">{error}</div>}

      <div className="mb-4">
        <select className="input w-auto py-2 text-xs" value={hidden} onChange={(event) => { setHidden(event.target.value); setPage(1) }}>
          <option value="">{t('common.all')}</option>
          <option value="0">{t('admin.reviews.visible')}</option>
          <option value="1">{t('admin.reviews.hidden')}</option>
        </select>
      </div>

      {isLoading ? (
        <PageLoader />
      ) : queryError || !data ? (
        <QueryError error={queryError} />
      ) : data.data.length === 0 ? (
        <EmptyState title={t('common.empty')} />
      ) : (
        <>
          <div className="space-y-3">
            {data.data.map((review) => (
              <article key={review.id} className="card p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold">{review.user?.name ?? 'Reader'}</p>
                      <span className="inline-flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star key={star} className={`h-3 w-3 ${star <= review.rating ? 'fill-gold-500 text-gold-500' : 'text-line'}`} />
                        ))}
                      </span>
                      {review.is_hidden && <Badge tone="red">{t('admin.reviews.hidden')}</Badge>}
                    </div>
                    <p className="mt-0.5 text-[0.65rem] text-muted">
                      {review.book ? `${review.book.title} · ` : ''}{formatDate(review.created_at, locale)}
                    </p>
                  </div>
                  <button type="button" className="btn-secondary btn-sm" onClick={() => toggle.mutate(review)} disabled={toggle.isPending}>
                    {review.is_hidden ? t('admin.reviews.show') : t('admin.reviews.hide')}
                  </button>
                </div>
                {review.comment && <p className="mt-2 text-sm text-ink/80">{review.comment}</p>}
              </article>
            ))}
          </div>
          <Pagination meta={data.meta} onPage={setPage} />
        </>
      )}
    </div>
  )
}
