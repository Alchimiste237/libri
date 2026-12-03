import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { BookOpen } from 'lucide-react'
import { BookCard } from '../components/BookCard'
import { PageLoader, Pagination, QueryError } from '../components/ui'
import { useI18n } from '../i18n'
import { api } from '../lib/api'
import { formatDate, initials } from '../lib/format'
import type { Book, Paginated } from '../lib/types'

interface AuthorResponse {
  author: {
    id: number
    name: string
    bio: string | null
    books_count: number
    joined_at: string | null
  }
  books: Paginated<Book>
}

export default function AuthorPublic() {
  const { id = '' } = useParams()
  const { t, locale } = useI18n()
  const [page, setPage] = useState(1)

  const { data, isLoading, error } = useQuery({
    queryKey: ['author', id, page],
    queryFn: () => api<AuthorResponse>(`/authors/${id}?page=${page}`),
    enabled: Boolean(id),
  })

  if (isLoading) return <PageLoader />
  if (error || !data) return <div className="mx-auto max-w-2xl px-4 py-16"><QueryError error={error} /></div>

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <header className="flex flex-col items-start gap-6 rounded-3xl border border-line bg-white p-6 sm:flex-row sm:items-center sm:p-8">
        <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-ink font-display text-2xl text-paper">
          {initials(data.author.name)}
        </span>
        <div className="flex-1">
          <p className="eyebrow">{t('authorPublic.about')}</p>
          <h1 className="mt-1 text-3xl">{data.author.name}</h1>
          {data.author.bio && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">{data.author.bio}</p>}
          <div className="mt-3 flex flex-wrap gap-4 text-xs text-muted">
            <span className="inline-flex items-center gap-1">
              <BookOpen className="h-3.5 w-3.5" /> {t('catalogue.results', { count: data.author.books_count })}
            </span>
            {data.author.joined_at && <span>{t('authorPublic.member', { date: formatDate(data.author.joined_at, locale) })}</span>}
          </div>
        </div>
      </header>

      <h2 className="mt-10 text-2xl">{t('authorPublic.books', { name: data.author.name })}</h2>

      {data.books.data.length === 0 ? (
        <p className="mt-4 text-sm text-muted">{t('authorPublic.noBooks')}</p>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
            {data.books.data.map((book) => (
              <BookCard key={book.id} book={book} />
            ))}
          </div>
          <Pagination meta={data.books.meta} onPage={setPage} />
        </>
      )}
    </div>
  )
}
