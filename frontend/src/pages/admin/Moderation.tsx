import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, ExternalLink, X } from 'lucide-react'
import { BookCover } from '../../components/BookCover'
import { Alert, EmptyState, Field, Modal, PageLoader, QueryError, Spinner, StatusBadge } from '../../components/ui'
import { useI18n } from '../../i18n'
import { api, ApiError } from '../../lib/api'
import { formatDate } from '../../lib/format'
import type { Book, Paginated } from '../../lib/types'

export default function Moderation() {
  const { t, locale } = useI18n()
  const queryClient = useQueryClient()
  const [rejecting, setRejecting] = useState<Book | null>(null)
  const [reason, setReason] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [featureOnApprove, setFeatureOnApprove] = useState(false)

  const { data, isLoading, error: queryError } = useQuery({
    queryKey: ['admin-books', 'pending'],
    queryFn: () => api<Paginated<Book>>('/admin/books?status=pending&per_page=48'),
  })

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-books'] })
    void queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] })
    void queryClient.invalidateQueries({ queryKey: ['books'] })
    void queryClient.invalidateQueries({ queryKey: ['home'] })
  }

  const approve = useMutation({
    mutationFn: (slug: string) =>
      api(`/admin/books/${slug}/approve`, { method: 'POST', body: { is_featured: featureOnApprove } }),
    onSuccess: () => {
      setNotice(t('admin.moderation.approved'))
      setError(null)
      setFeatureOnApprove(false)
      invalidate()
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : t('common.error')),
  })

  const reject = useMutation({
    mutationFn: (slug: string) =>
      api(`/admin/books/${slug}/reject`, { method: 'POST', body: { reason } }),
    onSuccess: () => {
      setRejecting(null)
      setReason('')
      setNotice(t('admin.moderation.rejected'))
      setError(null)
      invalidate()
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : t('common.error')),
  })

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-3xl">{t('admin.moderation.title')}</h1>
        <p className="mt-1 text-sm text-muted">{t('admin.moderation.sub')}</p>
      </header>

      {notice && <div className="mb-4"><Alert tone="success" onDismiss={() => setNotice(null)}>{notice}</Alert></div>}
      {error && <div className="mb-4"><Alert tone="error" onDismiss={() => setError(null)}>{error}</Alert></div>}

      {isLoading ? (
        <PageLoader />
      ) : queryError ? (
        <QueryError error={queryError} />
      ) : !data || data.data.length === 0 ? (
        <EmptyState title={t('admin.queue.empty')} />
      ) : (
        <div className="space-y-4">
          {data.data.map((book) => (
            <article key={book.id} className="card p-5">
              <div className="flex flex-col gap-4 sm:flex-row">
                <BookCover book={book} className="h-36 w-24 shrink-0" showAuthor={false} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-xl">{book.title}</h2>
                    <StatusBadge status={book.status} />
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {book.author?.name} · {book.category?.name ?? '—'} · {book.language.toUpperCase()}
                  </p>
                  <p className="mt-1 text-[0.65rem] text-muted">
                    {t('admin.moderation.chapters')}: {book.chapters_count ?? book.page_count} · {book.word_count.toLocaleString()}{' '}
                    {t('common.words')}
                    {book.submitted_at && ` · ${t('admin.moderation.submitted', { date: formatDate(book.submitted_at, locale) })}`}
                  </p>
                  <p className="mt-2 line-clamp-2 text-sm text-ink/75">{book.description}</p>

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      className="btn-primary btn-sm"
                      onClick={() => approve.mutate(book.slug)}
                      disabled={approve.isPending}
                    >
                      {approve.isPending && <Spinner className="h-3.5 w-3.5" />}
                      <Check className="h-3.5 w-3.5" /> {t('admin.moderation.approve')}
                    </button>
                    <button
                      type="button"
                      className="btn-secondary btn-sm text-red-700"
                      onClick={() => {
                        setRejecting(book)
                        setReason('')
                      }}
                    >
                      <X className="h-3.5 w-3.5" /> {t('admin.moderation.reject')}
                    </button>
                    <Link to={`/books/${book.slug}`} className="btn-ghost btn-sm" target="_blank" rel="noreferrer">
                      <ExternalLink className="h-3.5 w-3.5" /> {t('common.view')}
                    </Link>
                    <label className="ml-auto flex items-center gap-1.5 text-[0.68rem] text-muted">
                      <input
                        type="checkbox"
                        checked={featureOnApprove}
                        onChange={(event) => setFeatureOnApprove(event.target.checked)}
                        className="h-3.5 w-3.5 accent-gold-600"
                      />
                      {t('admin.moderation.featured')}
                    </label>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(rejecting)}
        onClose={() => setRejecting(null)}
        title={t('admin.moderation.rejectTitle')}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setRejecting(null)}>
              {t('common.cancel')}
            </button>
            <button
              type="button"
              className="btn-primary bg-red-700 hover:bg-red-800"
              disabled={!reason.trim() || reject.isPending}
              onClick={() => rejecting && reject.mutate(rejecting.slug)}
            >
              {reject.isPending && <Spinner className="h-4 w-4" />}
              {t('admin.moderation.reject')}
            </button>
          </>
        }
      >
        <Field label={t('admin.moderation.reason')} hint={t('admin.moderation.reason.hint')} required>
          <textarea
            className="input min-h-28 resize-y"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={2000}
          />
        </Field>
      </Modal>
    </div>
  )
}
