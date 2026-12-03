import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ExternalLink, Sparkles, Star, TrendingDown } from 'lucide-react'
import { BookCover } from '../../components/BookCover'
import { Alert, EmptyState, Field, Modal, PageLoader, Pagination, QueryError, Spinner, StatusBadge } from '../../components/ui'
import { useI18n } from '../../i18n'
import { api, ApiError } from '../../lib/api'
import type { Book, Paginated } from '../../lib/types'

export default function AdminBooks() {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [takingDown, setTakingDown] = useState<Book | null>(null)
  const [reason, setReason] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const { data, isLoading, error: queryError } = useQuery({
    queryKey: ['admin-books', status, search, page],
    queryFn: () =>
      api<Paginated<Book>>(
        `/admin/books?page=${page}${status ? `&status=${status}` : ''}${search ? `&q=${encodeURIComponent(search)}` : ''}`,
      ),
  })

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-books'] })
    void queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] })
    void queryClient.invalidateQueries({ queryKey: ['books'] })
    void queryClient.invalidateQueries({ queryKey: ['home'] })
  }

  const feature = useMutation({
    mutationFn: (book: Book) =>
      api(`/admin/books/${book.slug}/feature`, { method: 'PATCH', body: { is_featured: !book.is_featured } }),
    onSuccess: invalidate,
    onError: (err) => setError(err instanceof ApiError ? err.message : t('common.error')),
  })

  const takeDown = useMutation({
    mutationFn: (slug: string) =>
      api(`/admin/books/${slug}/unpublish`, { method: 'POST', body: { reason } }),
    onSuccess: () => {
      setTakingDown(null)
      setReason('')
      setNotice(t('admin.books.takenDown'))
      setError(null)
      invalidate()
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : t('common.error')),
  })

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-3xl">{t('admin.books.title')}</h1>
        <p className="mt-1 text-sm text-muted">{t('admin.books.sub')}</p>
      </header>

      {notice && <div className="mb-4"><Alert tone="success" onDismiss={() => setNotice(null)}>{notice}</Alert></div>}
      {error && <div className="mb-4"><Alert tone="error" onDismiss={() => setError(null)}>{error}</Alert></div>}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input
          className="input max-w-xs py-2 text-xs"
          placeholder={t('admin.filters.search')}
          value={search}
          onChange={(event) => {
            setSearch(event.target.value)
            setPage(1)
          }}
        />
        <select
          className="input w-auto py-2 text-xs"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value)
            setPage(1)
          }}
        >
          <option value="">{t('common.all')}</option>
          <option value="published">{t('status.published')}</option>
          <option value="pending">{t('status.pending')}</option>
          <option value="draft">{t('status.draft')}</option>
          <option value="rejected">{t('status.rejected')}</option>
        </select>
      </div>

      {isLoading ? (
        <PageLoader />
      ) : queryError ? (
        <QueryError error={queryError} />
      ) : !data || data.data.length === 0 ? (
        <EmptyState title={t('common.empty')} />
      ) : (
        <>
          <div className="table-wrap">
            <table className="w-full min-w-[860px]">
              <thead className="border-b border-line bg-paper/60">
                <tr>
                  <th className="th">{t('author.books.form.title')}</th>
                  <th className="th">{t('admin.earnings.author')}</th>
                  <th className="th">{t('common.category')}</th>
                  <th className="th">{t('common.status')}</th>
                  <th className="th">{t('common.views')}</th>
                  <th className="th text-right">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.data.map((book) => (
                  <tr key={book.id}>
                    <td className="td">
                      <div className="flex items-center gap-3">
                        <BookCover book={book} className="h-14 w-10 shrink-0" showAuthor={false} />
                        <div className="min-w-0">
                          <p className="max-w-56 truncate font-medium">{book.title}</p>
                          <p className="text-[0.65rem] text-muted">{book.language.toUpperCase()} · {book.chapters_count ?? 0} {t('common.chapters')}</p>
                        </div>
                      </div>
                    </td>
                    <td className="td">
                      {book.author ? (
                        <Link to={`/authors/${book.author.id}`} className="hover:text-gold-600">{book.author.name}</Link>
                      ) : '—'}
                    </td>
                    <td className="td">{book.category?.name ?? '—'}</td>
                    <td className="td"><StatusBadge status={book.status} /></td>
                    <td className="td">{book.view_count.toLocaleString()}</td>
                    <td className="td">
                      <div className="flex items-center justify-end gap-1">
                        <Link to={`/books/${book.slug}`} target="_blank" rel="noreferrer" className="btn-ghost btn-sm" title={t('common.view')}>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                        {book.status === 'published' && (
                          <button
                            type="button"
                            className="btn-ghost btn-sm"
                            onClick={() => feature.mutate(book)}
                            title={book.is_featured ? t('admin.books.unfeature') : t('admin.books.feature')}
                          >
                            {book.is_featured ? <Star className="h-3.5 w-3.5 fill-gold-500 text-gold-500" /> : <Sparkles className="h-3.5 w-3.5" />}
                          </button>
                        )}
                        {book.status === 'published' && (
                          <button
                            type="button"
                            className="btn-ghost btn-sm text-red-700 hover:bg-red-50"
                            onClick={() => {
                              setTakingDown(book)
                              setReason('')
                            }}
                            title={t('admin.books.unpublish')}
                          >
                            <TrendingDown className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={data.meta} onPage={setPage} />
        </>
      )}

      <Modal
        open={Boolean(takingDown)}
        onClose={() => setTakingDown(null)}
        title={t('admin.books.unpublishTitle')}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setTakingDown(null)}>{t('common.cancel')}</button>
            <button
              type="button"
              className="btn-primary bg-red-700 hover:bg-red-800"
              disabled={!reason.trim() || takeDown.isPending}
              onClick={() => takingDown && takeDown.mutate(takingDown.slug)}
            >
              {takeDown.isPending && <Spinner className="h-4 w-4" />}
              {t('admin.books.unpublish')}
            </button>
          </>
        }
      >
        <p className="mb-4 text-sm text-muted">{t('admin.books.unpublishHint')}</p>
        <Field label={t('admin.moderation.reason')} required>
          <textarea className="input min-h-24 resize-y" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={2000} />
        </Field>
      </Modal>
    </div>
  )
}
