import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  ArrowRight,
  Bookmark as BookmarkIcon,
  ChevronLeft,
  List,
  Lock,
  Search,
  Settings2,
  Trash2,
  X,
} from 'lucide-react'
import { BookCover } from '../components/BookCover'
import { Badge, PageLoader, Spinner } from '../components/ui'
import { useI18n } from '../i18n'
import { api, ApiError } from '../lib/api'
import { formatDuration } from '../lib/format'
import type { ReadingContent } from '../lib/types'

type ReaderTheme = 'light' | 'sepia' | 'dark'

function Highlighted({ text, term }: { text: string; term: string }) {
  if (!term.trim()) return <>{text}</>

  const parts = text.split(new RegExp(`(${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'))

  return (
    <>
      {parts.map((part, index) =>
        part.toLowerCase() === term.toLowerCase() ? (
          <mark key={index} className="rounded bg-gold-200 px-0.5 text-ink">
            {part}
          </mark>
        ) : (
          <span key={index}>{part}</span>
        ),
      )}
    </>
  )
}

export default function Reader() {
  const { slug = '' } = useParams()
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const [params] = useSearchParams()

  const [theme, setTheme] = useState<ReaderTheme>(() => {
    const stored = localStorage.getItem('libri.reader.theme')
    return stored === 'sepia' || stored === 'dark' ? stored : 'light'
  })
  const [fontSize, setFontSize] = useState(() => Number(localStorage.getItem('libri.reader.font') ?? 20))
  const [activeId, setActiveId] = useState<number | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [percent, setPercent] = useState(0)
  const [toast, setToast] = useState<string | null>(null)

  const initialized = useRef(false)
  const stateRef = useRef({ activeId: null as number | null, chapters: [] as ReadingContent['chapters'], percent: 0 })
  const articleRef = useRef<HTMLDivElement>(null)
  const heartbeatRef = useRef<((payload: { chapter_id: number | null; seconds: number; percent: number }) => void) | null>(null)

  const { data, isLoading, error } = useQuery({
    queryKey: ['reading', slug],
    queryFn: () => api<ReadingContent>(`/books/${slug}/read`),
    enabled: Boolean(slug),
    retry: false,
  })

  const heartbeat = useMutation({
    mutationFn: (payload: { chapter_id: number | null; seconds: number; percent: number }) =>
      api('/reading/heartbeat', {
        method: 'POST',
        body: { book_slug: slug, ...payload },
      }),
  })

  const addBookmark = useMutation({
    mutationFn: (label: string) =>
      api(`/books/${slug}/bookmarks`, {
        method: 'POST',
        body: { chapter_id: stateRef.current.activeId, label, percent: Math.round(stateRef.current.percent) },
      }),
    onSuccess: () => {
      setToast(t('reader.bookmark.added'))
      void queryClient.invalidateQueries({ queryKey: ['reading', slug] })
    },
  })

  const removeBookmark = useMutation({
    mutationFn: (id: number) => api(`/bookmarks/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setToast(t('reader.bookmark.removed'))
      void queryClient.invalidateQueries({ queryKey: ['reading', slug] })
    },
  })

  const chapters = useMemo(() => data?.chapters ?? [], [data])
  const activeIndex = chapters.findIndex((chapter) => chapter.id === activeId)
  const chapter = activeIndex >= 0 ? chapters[activeIndex] : chapters[0]

  useEffect(() => {
    if (!data || initialized.current) return

    const requested = Number(params.get('chapter'))
    const fromQuery = data.chapters.find((item) => item.id === requested)?.id
    const fromProgress = data.progress?.chapter_id
    const initial = fromQuery ?? fromProgress ?? data.chapters[0]?.id ?? null

    initialized.current = true
    setActiveId(initial)

    if (data.progress?.percent) {
      setPercent(Number(data.progress.percent))
    }
  }, [data, params])

  useEffect(() => {
    stateRef.current.activeId = activeId
    stateRef.current.chapters = chapters
    stateRef.current.percent = percent
  }, [activeId, chapters, percent])

  useEffect(() => {
    localStorage.setItem('libri.reader.theme', theme)
    localStorage.setItem('libri.reader.font', String(fontSize))
  }, [theme, fontSize])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 2400)
    return () => window.clearTimeout(timer)
  }, [toast])

  // Sync reading activity and progress while the tab is visible.
  useEffect(() => {
    if (!data || !activeId) return

    const interval = Math.max(15, data.heartbeat_interval) * 1000

    heartbeatRef.current = heartbeat.mutate

    const id = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return

      heartbeatRef.current?.({
        chapter_id: stateRef.current.activeId,
        seconds: Math.round(interval / 1000),
        percent: Math.round(stateRef.current.percent),
      })
    }, interval)

    return () => window.clearInterval(id)
  }, [data, activeId])

  useEffect(() => {
    let frame = 0

    const onScroll = () => {
      if (frame) return

      frame = window.requestAnimationFrame(() => {
        frame = 0
        const total = stateRef.current.chapters.length || 1
        const index = stateRef.current.chapters.findIndex((item) => item.id === stateRef.current.activeId)
        const article = articleRef.current
        const within = article
          ? Math.min(1, Math.max(0, (window.scrollY - article.offsetTop + window.innerHeight) / Math.max(article.offsetHeight, 1)))
          : 0

        setPercent(Math.min(100, Math.round(((Math.max(index, 0) + within) / total) * 100)))
      })
    }

    window.addEventListener('scroll', onScroll, { passive: true })

    return () => {
      window.removeEventListener('scroll', onScroll)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [])

  const goToChapter = (index: number) => {
    const target = chapters[index]
    if (!target) return

    setActiveId(target.id)
    setSidebarOpen(false)
    setSearchTerm('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const searchResults = useMemo(() => {
    const term = searchTerm.trim().toLowerCase()
    if (term.length < 2) return []

    return chapters
      .map((item, index) => {
        const lower = item.content.toLowerCase()
        const position = lower.indexOf(term)
        if (position === -1) return null

        const snippet = item.content.slice(Math.max(0, position - 70), position + 130).replace(/\s+/g, ' ')

        return { chapter: item, index, snippet }
      })
      .filter(Boolean) as Array<{ chapter: ReadingContent['chapters'][number]; index: number; snippet: string }>
  }, [chapters, searchTerm])

  if (isLoading) return <div className="reader-shell min-h-screen"><PageLoader /></div>

  if (error) {
    const locked = error instanceof ApiError && error.status === 403

    return (
      <div className="reader-shell flex min-h-screen items-center justify-center px-4" data-theme={theme}>
        <div className="w-full max-w-md text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border" style={{ borderColor: 'var(--reader-border)' }}>
            <Lock className="h-6 w-6" style={{ color: 'var(--reader-accent)' }} />
          </span>
          <h1 className="mt-5 font-display text-3xl">
            {locked ? t('reader.locked.title') : t('reader.notFound')}
          </h1>
          <p className="mt-2 text-sm reader-muted">{locked ? t('reader.locked.body') : ''}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to={locked ? '/plans' : '/catalogue'} className="btn-primary">
              {locked ? t('plans.choose') : t('notFound.cta')}
            </Link>
            <Link to={`/books/${slug}`} className="btn-secondary">{t('reader.back')}</Link>
          </div>
        </div>
      </div>
    )
  }

  if (!data || !chapter) return null

  const bookmarks = data.bookmarks ?? []

  return (
    <div className="reader-shell min-h-screen" data-theme={theme}>
      <div
        className="pointer-events-none fixed inset-0 z-0 flex items-center justify-center overflow-hidden opacity-[0.035] select-none"
        aria-hidden="true"
      >
        <p className="rotate-[-24deg] whitespace-nowrap text-4xl font-semibold sm:text-6xl" style={{ color: 'var(--reader-text)' }}>
          {data.watermark}
        </p>
      </div>

      <header
        className="sticky top-0 z-20 border-b backdrop-blur"
        style={{ borderColor: 'var(--reader-border)', background: 'color-mix(in srgb, var(--reader-bg) 88%, transparent)' }}
      >
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-3 sm:px-5">
          <Link to={`/books/${slug}`} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-black/5" aria-label={t('reader.back')}>
            <ArrowLeft className="h-4 w-4" />
          </Link>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{data.book.title}</p>
            <p className="truncate text-[0.65rem] reader-muted">{data.book.author} · {t('reader.progress', { percent })}</p>
          </div>

          <select
            className="hidden max-w-52 rounded-lg border bg-transparent px-2 py-1.5 text-xs sm:block"
            style={{ borderColor: 'var(--reader-border)', color: 'var(--reader-text)' }}
            value={activeId ?? ''}
            onChange={(event) => {
              const index = chapters.findIndex((item) => item.id === Number(event.target.value))
              if (index >= 0) goToChapter(index)
            }}
            aria-label={t('reader.contents')}
          >
            {chapters.map((item) => (
              <option key={item.id} value={item.id}>
                {item.position}. {item.title}
              </option>
            ))}
          </select>

          <button type="button" onClick={() => setSearchOpen((value) => !value)} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-black/5" aria-label={t('reader.search')}>
            <Search className="h-4 w-4" />
          </button>

          <button type="button" onClick={() => setSidebarOpen((value) => !value)} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-black/5 lg:hidden" aria-label={t('reader.contents')}>
            <List className="h-4 w-4" />
          </button>

          <button type="button" onClick={() => setSettingsOpen((value) => !value)} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-black/5" aria-label={t('reader.settings')}>
            <Settings2 className="h-4 w-4" />
          </button>
        </div>

        <div className="h-0.5 w-full" style={{ background: 'var(--reader-border)' }}>
          <div className="h-full transition-all" style={{ width: `${percent}%`, background: 'var(--reader-accent)' }} />
        </div>

        {settingsOpen && (
          <div className="border-t px-4 py-4" style={{ borderColor: 'var(--reader-border)' }}>
            <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-6">
              <div>
                <p className="mb-2 text-[0.65rem] font-semibold uppercase tracking-wider reader-muted">{t('reader.theme')}</p>
                <div className="flex gap-1.5">
                  {(['light', 'sepia', 'dark'] as ReaderTheme[]).map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setTheme(option)}
                      className="rounded-full border px-3 py-1.5 text-xs font-medium capitalize"
                      style={{
                        borderColor: theme === option ? 'var(--reader-accent)' : 'var(--reader-border)',
                        background: theme === option ? 'var(--reader-accent)' : 'transparent',
                        color: theme === option ? 'var(--reader-bg)' : 'var(--reader-text)',
                      }}
                    >
                      {t(`reader.theme.${option}`)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-2 text-[0.65rem] font-semibold uppercase tracking-wider reader-muted">{t('reader.font')}</p>
                <div className="flex items-center gap-2">
                  <button type="button" className="rounded-full border px-3 py-1 text-sm" style={{ borderColor: 'var(--reader-border)' }} onClick={() => setFontSize((value) => Math.max(15, value - 1))}>A−</button>
                  <span className="text-sm reader-muted">{fontSize}px</span>
                  <button type="button" className="rounded-full border px-3 py-1 text-sm" style={{ borderColor: 'var(--reader-border)' }} onClick={() => setFontSize((value) => Math.min(30, value + 1))}>A+</button>
                </div>
              </div>

              <button type="button" className="btn-primary btn-sm" onClick={() => addBookmark.mutate(chapter.title)}>
                <BookmarkIcon className="h-3.5 w-3.5" /> {t('reader.bookmark.add')}
              </button>

              <div className="ml-auto max-w-xs text-right text-[0.65rem] reader-muted">
                {t('reader.watermark', { name: data.watermark })}
              </div>
            </div>
          </div>
        )}

        {searchOpen && (
          <div className="border-t px-4 py-3" style={{ borderColor: 'var(--reader-border)' }}>
            <div className="mx-auto flex max-w-6xl items-center gap-2">
              <Search className="h-4 w-4 shrink-0" />
              <input
                autoFocus
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder={t('reader.search.placeholder')}
                className="w-full bg-transparent text-sm outline-none placeholder:opacity-50"
                style={{ color: 'var(--reader-text)' }}
              />
              <button type="button" onClick={() => { setSearchOpen(false); setSearchTerm('') }} aria-label={t('common.close')}>
                <X className="h-4 w-4" />
              </button>
            </div>
            {searchTerm.trim().length >= 2 && (
              <div className="mx-auto mt-2 max-w-6xl space-y-1">
                <p className="text-[0.65rem] reader-muted">{t('reader.search.results', { count: searchResults.length })}</p>
                {searchResults.length === 0 && <p className="text-xs reader-muted">{t('reader.search.none')}</p>}
                {searchResults.slice(0, 5).map((result) => (
                  <button
                    key={result.chapter.id}
                    type="button"
                    onClick={() => {
                      goToChapter(result.index)
                      setSearchOpen(false)
                    }}
                    className="block w-full rounded-lg border px-3 py-2 text-left text-xs"
                    style={{ borderColor: 'var(--reader-border)' }}
                  >
                    <span className="font-semibold">{result.chapter.title}</span>
                    <span className="mt-0.5 block opacity-70">…{result.snippet}…</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </header>

      <div className="mx-auto flex max-w-6xl gap-8 px-3 py-6 sm:px-5">
        <aside
          className={`fixed inset-y-0 left-0 z-30 w-80 overflow-y-auto border-r p-4 transition-transform lg:sticky lg:top-24 lg:z-0 lg:block lg:h-[calc(100vh-8rem)] lg:w-64 lg:translate-x-0 lg:border-0 lg:bg-transparent ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
          style={{
            borderColor: 'var(--reader-border)',
            background: 'color-mix(in srgb, var(--reader-bg) 96%, transparent)',
          }}
        >
          <div className="mb-4 flex items-center justify-between lg:hidden">
            <p className="text-sm font-semibold">{t('reader.contents')}</p>
            <button type="button" onClick={() => setSidebarOpen(false)} aria-label={t('common.close')}>
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="hidden items-start gap-3 lg:flex">
            <BookCover book={{ ...data.book }} className="h-24 w-16 shrink-0" />
            <div>
              <p className="font-display text-base leading-snug">{data.book.title}</p>
              <p className="mt-1 text-[0.65rem] reader-muted">{data.book.author}</p>
              <Badge tone="gold" className="mt-2">{data.book.language.toUpperCase()}</Badge>
            </div>
          </div>

          <div className="mt-6">
            <p className="mb-2 text-[0.65rem] font-semibold uppercase tracking-wider reader-muted">{t('reader.contents')}</p>
            <ol className="space-y-0.5">
              {chapters.map((item, index) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => goToChapter(index)}
                    className="flex w-full items-baseline gap-2 rounded-lg px-2 py-1.5 text-left text-xs leading-snug transition hover:bg-black/5"
                    style={{
                      background: item.id === activeId ? 'color-mix(in srgb, var(--reader-accent) 14%, transparent)' : undefined,
                      fontWeight: item.id === activeId ? 600 : 400,
                    }}
                  >
                    <span style={{ color: 'var(--reader-accent)' }}>{item.position}</span>
                    <span className="flex-1">{item.title}</span>
                    <span className="reader-muted">{Math.max(1, Math.round(item.word_count / 200))} {t('common.minutes')}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>

          <div className="mt-6">
            <p className="mb-2 text-[0.65rem] font-semibold uppercase tracking-wider reader-muted">{t('reader.bookmarks')}</p>
            {bookmarks.length === 0 && <p className="text-xs reader-muted">{t('reader.noBookmarks')}</p>}
            <ul className="space-y-1">
              {bookmarks.map((bookmark) => (
                <li key={bookmark.id} className="group flex items-center gap-2">
                  <button
                    type="button"
                    className="flex-1 truncate rounded px-2 py-1 text-left text-xs hover:bg-black/5"
                    onClick={() => {
                      const index = chapters.findIndex((item) => item.id === bookmark.chapter_id)
                      if (index >= 0) goToChapter(index)
                    }}
                  >
                    <BookmarkIcon className="mr-1 inline h-3 w-3" style={{ color: 'var(--reader-accent)' }} />
                    {bookmark.label || t('reader.bookmarks')} · {Math.round(bookmark.percent)}%
                  </button>
                  <button
                    type="button"
                    onClick={() => removeBookmark.mutate(bookmark.id)}
                    className="opacity-0 transition group-hover:opacity-60"
                    aria-label={t('common.delete')}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-8 rounded-xl border p-3 text-[0.65rem] leading-relaxed reader-muted" style={{ borderColor: 'var(--reader-border)' }}>
            <p>{t('reader.watermark', { name: data.watermark })}</p>
            <p className="mt-1">{t('book.details.rights')}</p>
          </div>
        </aside>

        {sidebarOpen && (
          <button
            type="button"
            className="fixed inset-0 z-20 bg-black/30 lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-label={t('common.close')}
          />
        )}

        <main className="min-w-0 flex-1">
          <div ref={articleRef} className="reader-paper mx-auto max-w-2xl rounded-2xl border px-5 py-10 sm:px-12 sm:py-14">
            <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em]" style={{ color: 'var(--reader-accent)' }}>
              {t('book.preview.chapterOf', { current: activeIndex + 1, total: chapters.length })}
            </p>
            <h1 className="mt-3 font-display text-3xl sm:text-4xl">{chapter.title}</h1>
            <div className="mt-2 flex items-center gap-3 text-xs reader-muted">
              <span>{data.book.author}</span>
              <span>·</span>
              <span>{formatDuration(Math.round((chapter.word_count / 200) * 60), document.documentElement.lang)}</span>
            </div>

            <div className="mt-8 space-y-6" style={{ fontSize, lineHeight: 1.85 }}>
              {chapter.content.split(/\n{2,}/).map((paragraph, index) => (
                <p key={index}>
                  <Highlighted text={paragraph} term={searchTerm.trim().length >= 2 ? searchTerm.trim() : ''} />
                </p>
              ))}
            </div>

            <div className="mt-12 flex items-center justify-between gap-3 border-t pt-6" style={{ borderColor: 'var(--reader-border)' }}>
              <button type="button" className="btn-ghost btn-sm" onClick={() => goToChapter(activeIndex - 1)} disabled={activeIndex <= 0}>
                <ChevronLeft className="h-4 w-4" /> {t('reader.chapter.prev')}
              </button>
              <button type="button" className="btn-primary btn-sm" onClick={() => addBookmark.mutate(chapter.title)}>
                <BookmarkIcon className="h-3.5 w-3.5" /> {t('common.save')}
              </button>
              <button
                type="button"
                className="btn-ghost btn-sm"
                onClick={() => goToChapter(activeIndex + 1)}
                disabled={activeIndex >= chapters.length - 1}
              >
                {t('reader.chapter.next')} <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {activeIndex === chapters.length - 1 && (
            <div className="reader-paper mx-auto mt-6 max-w-2xl rounded-2xl border p-8 text-center">
              <h2 className="font-display text-2xl">{t('reader.end.title')}</h2>
              <p className="mt-2 text-sm reader-muted">{t('reader.end.body')}</p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <Link to={`/books/${slug}`} className="btn-secondary">{t('reader.back')}</Link>
                <Link to="/catalogue" className="btn-primary">{t('nav.discover')}</Link>
              </div>
            </div>
          )}

          <div className="mx-auto mt-6 flex max-w-2xl items-center justify-between text-[0.65rem] reader-muted">
            <span>{t('reader.progress', { percent })}</span>
            {heartbeat.isPending && <Spinner className="h-3 w-3" />}
          </div>
        </main>
      </div>

      {toast && (
        <div className="fixed bottom-5 left-1/2 z-40 -translate-x-1/2 rounded-full bg-ink px-4 py-2 text-xs font-semibold text-paper shadow-soft">
          {toast}
        </div>
      )}
    </div>
  )
}
