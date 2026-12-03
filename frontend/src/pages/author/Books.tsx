import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BarChart3, Pencil, Plus, Send, Trash2 } from 'lucide-react'
import { BookCover } from '../../components/BookCover'
import { Alert, EmptyState, PageLoader, Pagination, QueryError, StatusBadge } from '../../components/ui'
import { useI18n } from '../../i18n'
import { api, ApiError } from '../../lib/api'
import { formatDate } from '../../lib/format'
import type { Book, Paginated } from '../../lib/types'

const statusFilters = ['', 'draft', 'pending', 'published', 'rejected'] as const

export default function AuthorBooks() {
  const { t, locale } = useI18n()
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<string>('')
  const [page, setPage] = useState(1)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const { data, isLoading, error: queryError } = useQuery({
    queryKey: ['author-books', status, page],
    queryFn: () => api<Paginated<Book>>(`/author/books?page=${page}${status ? `&status=${status}` : ''}`),
  })

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['author-books'] })
    void queryClient.invalidateQueries({ queryKey: ['author-dashboard'] })
  }

  const submit = useMutation({
    mutationFn: (slug: string) => api(`/author/books/${slug}/submit`, { method: 'POST' }),
    onSuccess: () => {
      setNotice(t('author.books.submitted'))
      setError(null)
      invalidate()
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : t('common.error')),
  })

  const remove = useMutation({
    mutationFn: (slug: string) => api(`/author/books/${slug}`, { method: 'DELETE' }),
    onSuccess: () => {
      setNotice(t('author.books.deleted'))
      setError(null)
      invalidate()
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : t('common.error')),
  })

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl">{t('author.books.title')}</h1>
          <p className="mt-1 text-sm text-muted">{t('author.books.sub')}</p>
        </div>
        <Link to="/author/books/new" className="btn-primary">
          <Plus className="h-4 w-4" /> {t('author.books.new')}
        </Link>
      </header>

      {notice && <div className="mb-4"><Alert tone="success" onDismiss={() => setNotice(null)}>{notice}</Alert></div>}
      {error && <div className="mb-4"><Alert tone="error" onDismiss={() => setError(null)}>{error}</Alert></div>}

      <div className="mb-4 flex flex-wrap gap-2">
        {statusFilters.map((option) => (
          <button
            key={option || 'all'}
            type="button"
            onClick={() => {
              setStatus(option)
              setPage(1)
            }}
            className={`chip ${status === option ? 'chip-active' : ''}`}
          >
            {option ? t(`status.${option}`) : t('common.all')}
          </button>
        ))}
      </div>

      {isLoading ? (
        <PageLoader />
      ) : queryError ? (
        <QueryError error={queryError} />
      ) : !data || data.data.length === 0 ? (
        <EmptyState
          title={t('author.books.empty')}
          action={<Link to="/author/books/new" className="btn-primary">{t('author.books.emptyCta')}</Link>}
        />
      ) : (
        <>
          <div className="space-y-3">
            {data.data.map((book) => {
              const editable = book.status === 'draft' || book.status === 'rejected'
              const submittable = editable

              return (
                <article key={book.id} className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                  <BookCover book={book} className="h-28 w-20 shrink-0" showAuthor={false} />

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-lg">{book.title}</h2>
                      <StatusBadge status={book.status} />
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      {book.category?.name ?? '—'} · {book.language.toUpperCase()} · {book.chapters_count ?? book.page_count}{' '}
                      {t('common.chapters')} · {book.word_count.toLocaleString()} {t('common.words')}
                    </p>
                    <p className="mt-1 text-[0.65rem] text-muted">
                      {book.published_at
                        ? `${t('status.published')} ${formatDate(book.published_at, locale)}`
                        : book.submitted_at
                          ? `${t('admin.moderation.submitted', { date: formatDate(book.submitted_at, locale) })}`
                          : t('status.draft')}
                      {book.view_count > 0 && ` · ${book.view_count} ${t('common.views')}`}
                    </p>
                    {book.rejection_reason && (
                      <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                        <strong>{t('author.books.reason')}:</strong> {book.rejection_reason}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-stretch">
                    {editable && (
                      <Link to={`/author/books/${book.slug}/edit`} className="btn-secondary btn-sm">
                        <Pencil className="h-3.5 w-3.5" /> {t('common.edit')}
                      </Link>
                    )}
                    {submittable && (
                      <button
                        type="button"
                        className="btn-primary btn-sm"
                        onClick={() => submit.mutate(book.slug)}
                        disabled={submit.isPending}
                      >
                        <Send className="h-3.5 w-3.5" /> {t('author.books.submit')}
                      </button>
                    )}
                    <Link to={`/author/books/${book.slug}/stats`} className="btn-ghost btn-sm">
                      <BarChart3 className="h-3.5 w-3.5" /> {t('author.books.stats')}
                    </Link>
                    {editable && (
                      <button
                        type="button"
                        className="btn-ghost btn-sm text-red-700 hover:bg-red-50"
                        onClick={() => {
                          if (window.confirm(t('author.books.deleteConfirm'))) {
                            remove.mutate(book.slug)
                          }
                        }}
                        disabled={remove.isPending}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> {t('common.delete')}
                      </button>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
          <Pagination meta={data.meta} onPage={setPage} />
        </>
      )}
    </div>
  )
}
