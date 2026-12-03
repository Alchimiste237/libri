import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  Flag,
  Lock,
  Play,
  ShieldCheck,
  Star,
} from 'lucide-react'
import { BookCard } from '../components/BookCard'
import { BookCover } from '../components/BookCover'
import { Alert, Badge, PageLoader, QueryError, SectionHeading, Spinner } from '../components/ui'
import { useI18n } from '../i18n'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { formatDate } from '../lib/format'
import type { Book, Paginated, Review } from '../lib/types'

function Stars({ value, className = 'h-4 w-4' }: { value: number; className?: string }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} / 5`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`${className} ${star <= Math.round(value) ? 'fill-gold-500 text-gold-500' : 'text-line'}`}
        />
      ))}
    </span>
  )
}

export default function BookDetail() {
  const { slug = '' } = useParams()
  const { t, locale } = useI18n()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [reviewError, setReviewError] = useState<string | null>(null)

  const { data, isLoading, error } = useQuery({
    queryKey: ['book', slug],
    queryFn: () => api<{ data: Book }>(`/books/${slug}`),
    enabled: Boolean(slug),
  })

  const { data: reviews } = useQuery({
    queryKey: ['book-reviews', slug],
    queryFn: () => api<Paginated<Review>>(`/books/${slug}/reviews`),
    enabled: Boolean(slug),
  })

  const saveMutation = useMutation({
    mutationFn: () => api<{ saved: boolean }>(`/library/${slug}`, { method: 'POST' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['book', slug] })
      void queryClient.invalidateQueries({ queryKey: ['library'] })
    },
  })

  const reviewMutation = useMutation({
    mutationFn: () =>
      api(`/books/${slug}/reviews`, {
        method: 'POST',
        body: { rating, comment: comment.trim() || null },
      }),
    onSuccess: () => {
      setComment('')
      setReviewError(null)
      void queryClient.invalidateQueries({ queryKey: ['book-reviews', slug] })
      void queryClient.invalidateQueries({ queryKey: ['book', slug] })
    },
    onError: (err) => setReviewError(err instanceof Error ? err.message : t('common.error')),
  })

  const book = data?.data

  if (isLoading) return <PageLoader />
  if (error || !book) return <div className="mx-auto max-w-3xl px-4 py-16"><QueryError error={error} /></div>

  const readTarget = `/read/${book.slug}`
  const nextTarget = `/login?next=${encodeURIComponent(readTarget)}`
  const reviewsList = reviews?.data ?? []

  return (
    <div>
      <section className="border-b border-line bg-paper-deep/30">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[280px_1fr] lg:gap-14">
          <div className="mx-auto w-full max-w-[280px]">
            <BookCover book={book} className="aspect-[2/3] w-full shadow-soft" />
            <div className="mt-4 flex items-center justify-center gap-2 text-[0.65rem] uppercase tracking-wider text-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-forest-500" />
              {t('book.details.rights')}
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              {book.category && (
                <Link to={`/catalogue?category=${book.category.slug}`} className="chip">
                  {book.category.name}
                </Link>
              )}
              <Badge tone="neutral">{book.language === 'fr' ? 'Français' : 'English'}</Badge>
              {book.is_featured && <Badge tone="gold">{t('home.featured')}</Badge>}
              {book.is_owned && <Badge tone="blue">{t('author.books.title')}</Badge>}
            </div>

            <h1 className="mt-4 text-4xl leading-tight sm:text-5xl">{book.title}</h1>

            {book.author && (
              <p className="mt-3 text-sm text-muted">
                {t('book.by')}{' '}
                <Link to={`/authors/${book.author.id}`} className="font-semibold text-ink hover:text-gold-600">
                  {book.author.name}
                </Link>
              </p>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
              <span className="inline-flex items-center gap-2">
                <Stars value={book.rating_avg ?? 0} />
                <span className="text-muted">
                  {book.rating_avg ? book.rating_avg.toFixed(1) : '—'} · {book.reviews_count ?? 0} {t('common.reviews')}
                </span>
              </span>
              <span className="text-muted">
                {book.page_count} {t('common.chapters')} · {book.word_count.toLocaleString()} {t('common.words')}
              </span>
            </div>

            <p className="mt-6 max-w-2xl leading-relaxed text-ink/80">{book.description}</p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              {book.can_read_full ? (
                <Link to={readTarget} className="btn-primary">
                  <Play className="h-4 w-4" /> {book.reading_progress ? t('book.readNow') : t('book.startReading')}
                </Link>
              ) : user ? (
                <Link to={`/plans?book=${book.slug}`} className="btn-primary">
                  <BookOpen className="h-4 w-4" /> {t('common.subscribe')}
                </Link>
              ) : (
                <Link to={nextTarget} className="btn-primary">
                  <BookOpen className="h-4 w-4" /> {t('book.signInToRead')}
                </Link>
              )}

              <Link to={`/books/${book.slug}/preview`} className="btn-secondary">
                {t('common.preview')}
              </Link>

              <button
                type="button"
                className={book.saved_in_library ? 'btn-secondary' : 'btn-ghost'}
                disabled={!user || saveMutation.isPending}
                onClick={() => saveMutation.mutate()}
                title={!user ? t('book.signInToRead') : undefined}
              >
                {saveMutation.isPending ? <Spinner className="h-4 w-4" /> : <Bookmark className={`h-4 w-4 ${book.saved_in_library ? 'fill-current' : ''}`} />}
                {book.saved_in_library ? t('book.saved') : t('book.save')}
              </button>
            </div>

            {!user && (
              <p className="mt-3 text-xs text-muted">
                {t('book.previewAvailable', { count: book.preview_chapters })} ·{' '}
                <Link to={nextTarget} className="link-underline">{t('nav.signin')}</Link>
              </p>
            )}

            {book.rejection_reason && book.is_owned && (
              <div className="mt-6">
                <Alert tone="warning">
                  <strong>{t('author.books.reason')}:</strong> {book.rejection_reason}
                </Alert>
              </div>
            )}

            <dl className="mt-8 grid max-w-xl grid-cols-2 gap-x-8 gap-y-3 border-t border-line pt-6 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-[0.65rem] uppercase tracking-wider text-muted">{t('book.details.language')}</dt>
                <dd className="mt-0.5">{book.language === 'fr' ? 'Français' : 'English'}</dd>
              </div>
              <div>
                <dt className="text-[0.65rem] uppercase tracking-wider text-muted">{t('book.details.format')}</dt>
                <dd className="mt-0.5 uppercase">{book.file_format ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-[0.65rem] uppercase tracking-wider text-muted">{t('book.details.published')}</dt>
                <dd className="mt-0.5">{formatDate(book.published_at, locale)}</dd>
              </div>
              <div>
                <dt className="text-[0.65rem] uppercase tracking-wider text-muted">{t('book.details.isbn')}</dt>
                <dd className="mt-0.5">{book.isbn ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-[0.65rem] uppercase tracking-wider text-muted">{t('book.details.publisher')}</dt>
                <dd className="mt-0.5">{t('book.details.publisher.value')}</dd>
              </div>
            </dl>

            <Link
              to={`/copyright?book=${book.slug}`}
              className="mt-6 inline-flex items-center gap-1.5 text-xs text-muted hover:text-ink"
            >
              <Flag className="h-3.5 w-3.5" /> {t('book.report')}
            </Link>
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-12 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_340px]">
        <div>
          <h2 className="text-2xl">{t('book.details')}</h2>
          <p className="mt-3 leading-relaxed text-ink/75">{book.description}</p>

          <div className="mt-10">
            <h2 className="text-2xl">{t('book.contents')}</h2>
            <ol className="mt-4 divide-y divide-line rounded-2xl border border-line bg-white">
              {(book.chapters ?? []).map((chapter) => {
                const unlocked = chapter.is_preview || book.can_read_full
                const target = book.can_read_full
                  ? `${readTarget}?chapter=${chapter.id}`
                  : `/books/${book.slug}/preview?chapter=${chapter.id}`

                return (
                  <li key={chapter.id}>
                    <Link
                      to={unlocked ? target : '/plans'}
                      className={`flex items-center gap-4 px-4 py-3.5 transition ${
                        unlocked ? 'hover:bg-paper/70' : 'opacity-60 hover:bg-paper/40'
                      }`}
                    >
                      <span className="w-6 text-center font-display text-gold-500">{chapter.position}</span>
                      <span className="flex-1">{chapter.title}</span>
                      <span className="text-xs text-muted">{chapter.word_count.toLocaleString()} {t('common.words')}</span>
                      {unlocked ? <ArrowRight className="h-4 w-4 text-muted" /> : <Lock className="h-4 w-4 text-muted" />}
                    </Link>
                  </li>
                )
              })}
            </ol>
          </div>

          <div className="mt-12">
            <SectionHeading title={t('book.reviews')} />
            <div className="space-y-4">
              {reviewsList.length === 0 && <p className="text-sm text-muted">{t('book.reviews.empty')}</p>}
              {reviewsList.map((review) => (
                <div key={review.id} className="rounded-2xl border border-line bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">{review.user?.name ?? 'Reader'}</p>
                      <p className="text-[0.65rem] text-muted">{formatDate(review.created_at, locale)}</p>
                    </div>
                    <Stars value={review.rating} />
                  </div>
                  {review.comment && <p className="mt-2 text-sm leading-relaxed text-ink/80">{review.comment}</p>}
                </div>
              ))}
            </div>

            {user && !book.is_owned && (
              <form
                className="mt-8 rounded-2xl border border-line bg-white p-5"
                onSubmit={(event) => {
                  event.preventDefault()
                  reviewMutation.mutate()
                }}
              >
                <h3 className="text-lg">{t('book.review.write')}</h3>
                <div className="mt-3 flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`${star} stars`}
                      className="p-0.5"
                    >
                      <Star
                        className={`h-6 w-6 ${star <= rating ? 'fill-gold-500 text-gold-500' : 'text-line'} hover:text-gold-400`}
                      />
                    </button>
                  ))}
                </div>
                <textarea
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  rows={3}
                  maxLength={2000}
                  placeholder={t('book.review.placeholder')}
                  className="input mt-3 resize-y"
                />
                {reviewError && <p className="mt-2 text-xs text-red-600">{reviewError}</p>}
                {reviewMutation.isSuccess && (
                  <p className="mt-2 inline-flex items-center gap-1 text-xs text-forest-600">
                    <Check className="h-3.5 w-3.5" /> {t('book.review.thanks')}
                  </p>
                )}
                <button type="submit" className="btn-primary btn-sm mt-3" disabled={reviewMutation.isPending}>
                  {reviewMutation.isPending && <Spinner className="h-3.5 w-3.5" />}
                  {t('book.review.submit')}
                </button>
              </form>
            )}
          </div>
        </div>

        <aside className="space-y-5">
          {book.author && (
            <div className="card p-5">
              <p className="eyebrow">{t('authorPublic.about')}</p>
              <Link to={`/authors/${book.author.id}`} className="mt-2 block font-display text-xl hover:text-gold-600">
                {book.author.name}
              </Link>
              {book.author.bio && <p className="mt-2 text-sm leading-relaxed text-muted">{book.author.bio}</p>}
            </div>
          )}

          <div className="rounded-2xl border border-gold-200 bg-gold-50/70 p-5">
            <p className="font-display text-lg">{book.can_read_full ? t('book.included') : t('plans.title')}</p>
            <p className="mt-1 text-xs leading-relaxed text-ink/70">{t('plans.sub')}</p>
            {!book.can_read_full && (
              <Link to={user ? '/plans' : nextTarget} className="btn-primary btn-sm mt-4 w-full">
                {t('common.subscribe')}
              </Link>
            )}
          </div>
        </aside>
      </div>

      {book.related && book.related.length > 0 && (
        <section className="mx-auto max-w-6xl border-t border-line px-4 py-14 sm:px-6">
          <SectionHeading title={t('book.related')} />
          <div className="grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 lg:grid-cols-4">
            {book.related.map((related) => (
              <BookCard key={related.id} book={related} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
