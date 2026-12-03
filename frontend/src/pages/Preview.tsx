import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Lock, Minus, Plus, Sun } from 'lucide-react'
import { Alert, PageLoader } from '../components/ui'
import { useI18n } from '../i18n'
import { api, ApiError } from '../lib/api'
import { useAuth } from '../lib/auth'
import type { Chapter } from '../lib/types'

interface PreviewData {
  book: { id: number; slug: string; title: string; author: string; language: string; cover_url: string | null }
  preview_limit: number
  chapters: Chapter[]
  can_read_full: boolean
  total_chapters: number
}

export default function Preview() {
  const { slug = '' } = useParams()
  const { t } = useI18n()
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const [fontSize, setFontSize] = useState(() => Number(localStorage.getItem('libri.preview.font') ?? 20))
  const [activeIndex, setActiveIndex] = useState(0)

  const { data, isLoading, error } = useQuery({
    queryKey: ['preview', slug],
    queryFn: () => api<PreviewData>(`/books/${slug}/preview`),
    enabled: Boolean(slug),
  })

  useEffect(() => {
    if (!data) return

    const requested = Number(params.get('chapter'))
    const index = data.chapters.findIndex((chapter) => chapter.id === requested)

    if (index >= 0) setActiveIndex(index)
  }, [data, params])

  useEffect(() => {
    localStorage.setItem('libri.preview.font', String(fontSize))
  }, [fontSize])

  if (isLoading) return <PageLoader />
  if (error || !data) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <Alert tone="error">{error instanceof ApiError ? error.message : t('reader.notFound')}</Alert>
        <Link to="/catalogue" className="btn-secondary mt-6">{t('notFound.cta')}</Link>
      </div>
    )
  }

  const chapter = data.chapters[activeIndex]
  const readTarget = `/read/${slug}`

  const selectChapter = (index: number) => {
    setActiveIndex(index)
    const next = new URLSearchParams(params)
    next.set('chapter', String(data.chapters[index].id))
    setParams(next, { replace: true })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="reader-shell min-h-screen" data-theme="light">
      <div className="border-b" style={{ borderColor: 'var(--reader-border)' }}>
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <Link to={`/books/${slug}`} className="inline-flex items-center gap-2 text-sm font-medium hover:opacity-70">
            <ArrowLeft className="h-4 w-4" /> {t('reader.back')}
          </Link>
          <div className="flex items-center gap-2">
            <button type="button" className="btn-ghost p-2" onClick={() => setFontSize((value) => Math.max(16, value - 2))} aria-label={t('reader.font.smaller')}>
              <Minus className="h-4 w-4" />
            </button>
            <span className="inline-flex items-center gap-1 text-xs reader-muted"><Sun className="h-4 w-4" /> {fontSize}px</span>
            <button type="button" className="btn-ghost p-2" onClick={() => setFontSize((value) => Math.min(28, value + 2))} aria-label={t('reader.font.larger')}>
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
        <header className="text-center">
          <p className="text-[0.65rem] font-semibold uppercase tracking-[0.2em]" style={{ color: 'var(--reader-accent)' }}>
            {t('book.preview.free')} · {t('book.preview.chapterOf', { current: activeIndex + 1, total: data.chapters.length })}
          </p>
          <h1 className="mt-3 font-display text-3xl sm:text-4xl">{data.book.title}</h1>
          <p className="mt-2 text-sm reader-muted">{data.book.author}</p>
        </header>

        <article className="mt-10">
          <h2 className="font-display text-2xl">{chapter?.title}</h2>
          <div className="mt-5 whitespace-pre-line leading-[1.9]" style={{ fontSize }}>
            {chapter?.content}
          </div>
        </article>

        <nav className="mt-10 flex items-center justify-between gap-3 border-t pt-6" style={{ borderColor: 'var(--reader-border)' }}>
          <button
            type="button"
            className="btn-ghost btn-sm"
            disabled={activeIndex === 0}
            onClick={() => selectChapter(activeIndex - 1)}
          >
            <ArrowLeft className="h-4 w-4" /> {t('reader.chapter.prev')}
          </button>

          <select
            className="input w-auto text-xs"
            value={activeIndex}
            onChange={(event) => selectChapter(Number(event.target.value))}
            aria-label={t('reader.contents')}
          >
            {data.chapters.map((item, index) => (
              <option key={item.id} value={index}>
                {item.position}. {item.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="btn-ghost btn-sm"
            disabled={activeIndex >= data.chapters.length - 1}
            onClick={() => selectChapter(activeIndex + 1)}
          >
            {t('reader.chapter.next')} <ArrowRight className="h-4 w-4" />
          </button>
        </nav>

        <section className="mt-10 rounded-2xl border p-6 text-center" style={{ borderColor: 'var(--reader-border)' }}>
          <Lock className="mx-auto h-6 w-6" style={{ color: 'var(--reader-accent)' }} />
          <h2 className="mt-3 font-display text-2xl">{t('book.preview.end.title')}</h2>
          <p className="mx-auto mt-2 max-w-md text-sm reader-muted">{t('book.preview.end.body')}</p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {data.can_read_full ? (
              <Link to={readTarget} className="btn-primary">{t('book.preview.readFull')}</Link>
            ) : (
              <Link
                to={user ? '/plans' : `/login?next=${encodeURIComponent(readTarget)}`}
                className="btn-primary"
              >
                {user ? t('common.subscribe') : t('nav.signin')}
              </Link>
            )}
            <Link to={`/books/${slug}`} className="btn-secondary">{t('reader.back')}</Link>
          </div>
          <p className="mt-4 text-[0.65rem] reader-muted">
            {t('book.preview.laterChapters')} · {data.total_chapters} {t('common.chapters')}
          </p>
        </section>

        {!data.can_read_full && (
          <p className="mt-8 text-center text-xs reader-muted">{t('plans.guarantee')}</p>
        )}
      </div>
    </div>
  )
}
