import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Search, SlidersHorizontal } from 'lucide-react'
import { BookCard } from '../components/BookCard'
import { EmptyState, PageLoader, Pagination, QueryError } from '../components/ui'
import { useI18n } from '../i18n'
import { useBooks, useCategories } from '../lib/hooks'

export default function Catalogue() {
  const { t } = useI18n()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState(params.get('q') ?? '')

  const page = Number(params.get('page') ?? 1)
  const category = params.get('category') ?? ''
  const language = params.get('language') ?? ''
  const sort = params.get('sort') ?? 'newest'

  const { data: categories } = useCategories()
  const { data, isLoading, error, isFetching } = useBooks({
    q: params.get('q') ?? undefined,
    category: category || undefined,
    language: language || undefined,
    sort,
    page,
    per_page: 12,
  })

  useEffect(() => {
    setSearch(params.get('q') ?? '')
  }, [params])

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    if (key !== 'page') next.delete('page')
    setParams(next)
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <header className="max-w-2xl">
        <p className="eyebrow">{t('nav.discover')}</p>
        <h1 className="mt-2 text-4xl">{t('catalogue.title')}</h1>
        <p className="mt-2 text-sm text-muted">{t('catalogue.sub')}</p>
      </header>

      <div className="mt-8 flex flex-col gap-4 rounded-2xl border border-line bg-white p-4 lg:flex-row lg:items-center">
        <form
          className="relative flex-1"
          onSubmit={(event) => {
            event.preventDefault()
            update('q', search.trim())
          }}
        >
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('catalogue.searchPlaceholder')}
            className="input pl-10"
            aria-label={t('common.search')}
          />
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <SlidersHorizontal className="hidden h-4 w-4 text-muted sm:block" />
          <select
            className="input w-auto min-w-36 py-2 text-xs"
            value={category}
            onChange={(event) => update('category', event.target.value)}
            aria-label={t('common.category')}
          >
            <option value="">{t('common.all')} — {t('common.category')}</option>
            {categories?.map((item) => (
              <option key={item.id} value={item.slug}>
                {item.name}
              </option>
            ))}
          </select>

          <select
            className="input w-auto min-w-32 py-2 text-xs"
            value={language}
            onChange={(event) => update('language', event.target.value)}
            aria-label={t('common.language')}
          >
            <option value="">{t('catalogue.language.any')}</option>
            <option value="en">English</option>
            <option value="fr">Français</option>
          </select>

          <select
            className="input w-auto min-w-36 py-2 text-xs"
            value={sort}
            onChange={(event) => update('sort', event.target.value)}
            aria-label={t('common.filter')}
          >
            <option value="newest">{t('catalogue.sort.newest')}</option>
            <option value="popular">{t('catalogue.sort.popular')}</option>
            <option value="rating">{t('catalogue.sort.rating')}</option>
            <option value="title">{t('catalogue.sort.title')}</option>
          </select>

          {(params.get('q') || category || language) && (
            <button type="button" className="btn-ghost btn-sm" onClick={() => setParams({})}>
              {t('common.clear')}
            </button>
          )}
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between">
        <p className="text-xs text-muted">
          {data ? t('catalogue.results', { count: data.meta.total }) : ' '}
          {isFetching && <span className="ml-2 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-gold-500" />}
        </p>
      </div>

      {isLoading ? (
        <PageLoader />
      ) : error ? (
        <QueryError error={error} />
      ) : data && data.data.length > 0 ? (
        <>
          <div className="mt-4 grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {data.data.map((book) => (
              <BookCard key={book.id} book={book} />
            ))}
          </div>
          <Pagination meta={data.meta} onPage={(next) => update('page', String(next))} />
        </>
      ) : (
        <div className="mt-6">
          <EmptyState
            title={t('catalogue.empty')}
            body={t('catalogue.emptyHint')}
            action={
              <Link to="/catalogue" className="btn-secondary">
                {t('common.clear')}
              </Link>
            }
          />
        </div>
      )}
    </div>
  )
}
