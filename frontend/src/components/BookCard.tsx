import { Link } from 'react-router-dom'
import { BookOpen, Star } from 'lucide-react'
import { useI18n } from '../i18n'
import { formatCompact } from '../lib/format'
import type { Book } from '../lib/types'
import { BookCover } from './BookCover'
import { ProgressBar, StatusBadge } from './ui'

export function BookCard({
  book,
  adminView = false,
  progress,
}: {
  book: Book
  adminView?: boolean
  progress?: number | null
}) {
  const { t, locale } = useI18n()
  const href = adminView ? `/admin/books?focus=${book.slug}` : `/books/${book.slug}`

  return (
    <article className="group flex flex-col">
      <Link to={href} className="relative block">
        <BookCover book={book} className="aspect-[2/3] w-full transition duration-300 group-hover:-translate-y-1 group-hover:shadow-soft" />
        {book.is_featured && book.status === 'published' && (
          <span className="absolute right-2 top-2 rounded-full bg-gold-500 px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-wider text-ink">
            {t('home.featured')}
          </span>
        )}
        {book.status !== 'published' && (
          <span className="absolute left-2 top-2">
            <StatusBadge status={book.status} />
          </span>
        )}
      </Link>

      <div className="mt-3 flex flex-1 flex-col">
        <div className="flex items-center gap-2 text-[0.65rem] uppercase tracking-wider text-muted">
          {book.category && <span>{book.category.name}</span>}
          <span aria-hidden="true">·</span>
          <span>{book.language.toUpperCase()}</span>
        </div>

        <Link to={href} className="mt-1.5">
          <h3 className="font-display text-lg leading-snug text-ink hover:text-gold-600">{book.title}</h3>
        </Link>

        {book.author && (
          <Link
            to={`/authors/${book.author.id}`}
            className="mt-0.5 text-xs text-muted hover:text-ink"
          >
            {book.author.name}
          </Link>
        )}

        <div className="mt-2 flex items-center gap-3 text-xs text-muted">
          {book.rating_avg ? (
            <span className="inline-flex items-center gap-1">
              <Star className="h-3.5 w-3.5 fill-gold-500 text-gold-500" />
              {book.rating_avg.toFixed(1)}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-muted/70">
              <Star className="h-3.5 w-3.5" /> — 
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <BookOpen className="h-3.5 w-3.5" />
            {book.chapters_count ?? book.page_count} {t('common.chapters')}
          </span>
          {book.view_count > 0 && <span>{formatCompact(book.view_count, locale)} {t('common.views')}</span>}
        </div>

        {typeof progress === 'number' && (
          <div className="mt-3">
            <ProgressBar percent={progress} />
            <p className="mt-1 text-[0.65rem] text-muted">{t('reader.progress', { percent: Math.round(progress) })}</p>
          </div>
        )}
      </div>
    </article>
  )
}
