import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen, Check, Sparkles, Star } from 'lucide-react'
import { BookCard } from '../components/BookCard'
import { BookCover } from '../components/BookCover'
import { PageLoader, QueryError, SectionHeading } from '../components/ui'
import { useI18n } from '../i18n'
import { formatCompact, formatMoney } from '../lib/format'
import { useHome } from '../lib/hooks'

export default function Home() {
  const { t, locale } = useI18n()
  const { data, isLoading, error } = useHome()

  if (isLoading) return <PageLoader />
  if (error || !data) return <div className="mx-auto max-w-3xl px-4 py-16"><QueryError error={error} /></div>

  const heroBooks = [...data.featured, ...data.new_releases].slice(0, 3)

  return (
    <div>
      {/* Hero */}
      <section className="border-b border-line bg-[radial-gradient(circle_at_top_left,#f6eedd_0%,#faf7f0_45%,#faf7f0_100%)]">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16 lg:py-20">
          <div className="animate-rise">
            <span className="inline-flex items-center gap-2 rounded-full border border-gold-200 bg-gold-50 px-3 py-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.15em] text-gold-600">
              <Sparkles className="h-3.5 w-3.5" /> {t('home.eyebrow')}
            </span>
            <h1 className="mt-5 text-[2.6rem] leading-[1.05] tracking-tight sm:text-6xl">
              {t('home.title')}
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-muted sm:text-lg">{t('home.subtitle')}</p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/catalogue" className="btn-primary">
                {t('home.cta.explore')} <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/register?role=author" className="btn-secondary">
                {t('home.cta.publish')}
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-forest-500" /> {t('plans.feature.one')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-forest-500" /> {t('home.author.free')}
              </span>
            </div>
          </div>

          <div className="relative hidden h-[420px] md:block" aria-hidden="true">
            <div className="absolute inset-0 rounded-[2rem] bg-gold-100/50 blur-2xl" />
            {heroBooks.map((book, index) => {
              const positions = [
                'left-0 top-8 h-80 w-56 -rotate-6',
                'left-36 top-0 h-[22rem] w-60 rotate-2',
                'right-0 top-16 h-80 w-56 rotate-6',
              ]

              return (
                <div key={book.id} className={`absolute ${positions[index] ?? positions[0]}`}>
                  <BookCover book={book} className="h-full w-full shadow-soft" />
                </div>
              )
            })}
            <div className="absolute -bottom-4 left-8 flex max-w-[15rem] items-center gap-3 rounded-2xl border border-line bg-white/95 px-4 py-3 shadow-soft backdrop-blur">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-ink text-paper">
                <BookOpen className="h-5 w-5" />
              </span>
              <div>
                <p className="font-display text-xl leading-none">60%</p>
                <p className="mt-1 text-[0.65rem] leading-tight text-muted">{t('home.stat.pool')}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <SectionHeading
          eyebrow={t('home.featured.sub')}
          title={t('home.featured')}
          action={
            <Link to="/catalogue" className="inline-flex items-center gap-1 text-sm font-semibold text-gold-600 hover:text-ink">
              {t('home.seeAll')} <ArrowRight className="h-4 w-4" />
            </Link>
          }
        />
        <div className="grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 lg:grid-cols-6">
          {data.featured.map((book) => (
            <BookCard key={book.id} book={book} />
          ))}
        </div>
      </section>

      {/* Categories */}
      <section className="border-y border-line bg-white/60">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
          <SectionHeading title={t('home.categories')} />
          <div className="flex flex-wrap gap-2.5">
            {data.categories.map((category) => (
              <Link
                key={category.id}
                to={`/catalogue?category=${category.slug}`}
                className="group inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2 text-sm transition hover:border-gold-400 hover:bg-gold-50"
              >
                <span className="font-medium">{category.name}</span>
                <span className="rounded-full bg-paper-deep px-2 py-0.5 text-[0.65rem] font-semibold text-muted group-hover:bg-white">
                  {category.books_count ?? 0}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* New releases */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <SectionHeading
          eyebrow={t('home.new.sub')}
          title={t('home.new')}
          action={
            <Link to="/catalogue?sort=newest" className="inline-flex items-center gap-1 text-sm font-semibold text-gold-600 hover:text-ink">
              {t('home.seeAll')} <ArrowRight className="h-4 w-4" />
            </Link>
          }
        />
        <div className="grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 lg:grid-cols-4">
          {data.new_releases.slice(0, 4).map((book) => (
            <BookCard key={book.id} book={book} />
          ))}
        </div>
      </section>

      {/* Popular */}
      <section className="border-t border-line bg-paper-deep/30">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <p className="eyebrow">{t('home.popular.sub')}</p>
            <h2 className="mt-2 text-3xl">{t('home.popular')}</h2>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted">
              {t('home.how.two.body')}
            </p>
            <Link to="/catalogue?sort=popular" className="btn-secondary mt-6">
              {t('home.seeAll')} <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="divide-y divide-line rounded-2xl border border-line bg-white">
            {data.popular.slice(0, 5).map((book, index) => (
              <Link
                key={book.id}
                to={`/books/${book.slug}`}
                className="flex items-center gap-4 px-4 py-3.5 transition hover:bg-paper/70"
              >
                <span className="w-6 text-center font-display text-xl text-gold-500">{index + 1}</span>
                <BookCover book={book} className="h-20 w-14 shrink-0" showAuthor={false} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-base">{book.title}</p>
                  <p className="truncate text-xs text-muted">{book.author?.name}</p>
                  <div className="mt-1 flex items-center gap-3 text-[0.65rem] text-muted">
                    <span className="inline-flex items-center gap-1">
                      <Star className="h-3 w-3 fill-gold-500 text-gold-500" />
                      {book.rating_avg ? book.rating_avg.toFixed(1) : '—'}
                    </span>
                    <span>{formatCompact(book.view_count, locale)} {t('common.views')}</span>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <SectionHeading title={t('home.how.title')} subtitle={t('home.how.sub')} />
        <div className="grid gap-5 md:grid-cols-3">
          {[
            { n: '01', title: t('home.how.one.title'), body: t('home.how.one.body') },
            { n: '02', title: t('home.how.two.title'), body: t('home.how.two.body') },
            { n: '03', title: t('home.how.three.title'), body: t('home.how.three.body') },
          ].map((step) => (
            <div key={step.n} className="card p-6">
              <span className="font-display text-3xl text-gold-400">{step.n}</span>
              <h3 className="mt-3 text-xl">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{step.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Author band */}
      <section className="bg-ink text-paper">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-gold-300">{t('nav.authors')}</p>
            <h2 className="mt-3 text-3xl sm:text-4xl">{t('home.author.title')}</h2>
            <p className="mt-4 max-w-xl leading-relaxed text-paper/70">{t('home.author.body')}</p>
            <Link to="/register?role=author" className="btn-gold mt-7">
              {t('home.author.cta')} <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="space-y-3">
            {[t('home.author.earn'), t('home.author.keep'), t('home.author.free'), t('plans.feature.one')].map((line) => (
              <div key={line} className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-gold-300" />
                <p className="text-sm text-paper/85">{line}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Plans */}
      <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
        <SectionHeading title={t('plans.title')} subtitle={t('plans.sub')} />
        <div className="grid gap-5 sm:grid-cols-2">
          {data.plans.map((plan) => (
            <div
              key={plan.id}
              className={`relative rounded-2xl border p-6 ${
                plan.interval === 'year' ? 'border-gold-400 bg-gold-50/60' : 'border-line bg-white'
              }`}
            >
              {plan.interval === 'year' && (
                <span className="absolute -top-2.5 left-6 rounded-full bg-gold-500 px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-wider text-ink">
                  {t('plans.save')}
                </span>
              )}
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-xl">{plan.name}</h3>
                <p className="font-display text-2xl">{formatMoney(plan.prices.XAF, 'XAF', locale)}</p>
              </div>
              <p className="mt-1 text-xs text-muted">
                {plan.interval === 'year' ? t('plans.perYear') : t('plans.perMonth')}
              </p>
              <ul className="mt-5 space-y-2 text-sm text-ink/75">
                <li className="flex items-center gap-2"><Check className="h-4 w-4 text-gold-600" /> {t('plans.feature.one')}</li>
                <li className="flex items-center gap-2"><Check className="h-4 w-4 text-gold-600" /> {t('plans.feature.two')}</li>
                <li className="flex items-center gap-2"><Check className="h-4 w-4 text-gold-600" /> {t('plans.feature.four')}</li>
              </ul>
              <Link to="/plans" className="btn-primary mt-6 w-full">
                {t('plans.choose')}
              </Link>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
