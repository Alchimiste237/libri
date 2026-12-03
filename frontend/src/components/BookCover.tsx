import { coverPalette, initials } from '../lib/format'

type CoverBook = {
  title: string
  cover_url?: string | null
  author?: { name: string } | string
}

export function BookCover({
  book,
  className = '',
  showAuthor = true,
}: {
  book: CoverBook
  className?: string
  showAuthor?: boolean
}) {
  const authorName = typeof book.author === 'string' ? book.author : book.author?.name
  const [from, to, accent] = coverPalette(book.title)

  if (book.cover_url) {
    return (
      <div className={`relative overflow-hidden rounded-lg bg-paper-deep ${className}`}>
        <img src={book.cover_url} alt={book.title} className="h-full w-full object-cover" loading="lazy" />
      </div>
    )
  }

  return (
    <div
      className={`relative flex flex-col overflow-hidden rounded-lg shadow-sm ${className}`}
      style={{ background: `linear-gradient(150deg, ${from} 0%, ${to} 100%)` }}
      aria-hidden="true"
    >
      <div className="absolute inset-y-0 left-0 w-2 bg-black/20" />
      <div className="absolute inset-y-0 left-2 w-px bg-white/20" />
      <div className="flex flex-1 flex-col justify-between gap-3 p-3 text-white/95 sm:p-4">
        <div className="flex items-center justify-between text-[0.55rem] font-semibold uppercase tracking-[0.18em] text-white/60">
          <span>Libri</span>
          <span style={{ color: accent }}>{initials(authorName ?? 'L')}</span>
        </div>
        <div>
          <p className="font-display text-base leading-snug sm:text-lg" style={{ textWrap: 'balance' }}>
            {book.title}
          </p>
          {showAuthor && authorName && (
            <p className="mt-2 text-[0.65rem] uppercase tracking-widest text-white/70">{authorName}</p>
          )}
        </div>
        <div className="h-1 w-8 rounded-full" style={{ background: accent }} />
      </div>
    </div>
  )
}
