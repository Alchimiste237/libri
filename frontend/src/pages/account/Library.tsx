import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { BookOpen } from 'lucide-react'
import { BookCard } from '../../components/BookCard'
import { EmptyState, PageLoader, Pagination, QueryError } from '../../components/ui'
import { useI18n } from '../../i18n'
import { api } from '../../lib/api'
import type { Book, Paginated } from '../../lib/types'

export default function AccountLibrary() {
  const { t } = useI18n()
  const [page, setPage] = useState(1)

  const { data, isLoading, error } = useQuery({
    queryKey: ['library', page],
    queryFn: () => api<Paginated<Book>>(`/library?page=${page}`),
  })

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-3xl">{t('account.library.title')}</h1>
        <p className="mt-1 text-sm text-muted">{t('account.library.sub')}</p>
      </header>

      {isLoading ? (
        <PageLoader />
      ) : error ? (
        <QueryError error={error} />
      ) : data && data.data.length > 0 ? (
        <>
          <div className="grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
            {data.data.map((book) => (
              <BookCard
                key={book.id}
                book={book}
                progress={book.reading_progress ? Number(book.reading_progress.percent) : null}
              />
            ))}
          </div>
          <Pagination meta={data.meta} onPage={setPage} />
        </>
      ) : (
        <EmptyState
          icon={<BookOpen className="h-7 w-7" />}
          title={t('account.library.empty')}
          action={
            <Link to="/catalogue" className="btn-primary">
              {t('account.library.browse')}
            </Link>
          }
        />
      )}
    </div>
  )
}
