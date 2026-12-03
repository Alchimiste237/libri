import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  ChevronDown,
  Globe2,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  UserRound,
  X,
} from 'lucide-react'
import { useI18n } from '../i18n'
import type { Locale } from '../i18n'
import { useAuth } from '../lib/auth'
import { useMeta } from '../lib/hooks'
import { initials } from '../lib/format'

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="Libri home">
      <span
        className={`flex h-9 w-9 items-center justify-center rounded-xl ${
          light ? 'bg-paper text-ink' : 'bg-ink text-paper'
        }`}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
          <path d="M5 4h6a3 3 0 0 1 3 3v13a3 3 0 0 0-3-3H5V4Z" fill="currentColor" opacity=".95" />
          <path d="M19 4h-6a3 3 0 0 0-3 3v13a3 3 0 0 1 3-3h6V4Z" fill="#c08a3e" />
        </svg>
      </span>
      <span className={`font-display text-2xl font-semibold tracking-tight ${light ? 'text-paper' : 'text-ink'}`}>
        Libri
      </span>
    </Link>
  )
}

function LanguageSwitch() {
  const { locale, setLocale } = useI18n()
  const queryClient = useQueryClient()

  const change = (next: Locale) => {
    if (next === locale) return
    setLocale(next)
    void queryClient.invalidateQueries()
  }

  return (
    <div
      className="inline-flex items-center rounded-full border border-line bg-white p-0.5 text-xs font-semibold"
      aria-label="Language"
    >
      {(['en', 'fr'] as Locale[]).map((code) => (
        <button
          key={code}
          type="button"
          onClick={() => change(code)}
          className={`rounded-full px-2.5 py-1 uppercase tracking-wide transition ${
            locale === code ? 'bg-ink text-paper' : 'text-muted hover:text-ink'
          }`}
        >
          {code}
        </button>
      ))}
    </div>
  )
}

function SearchBox({ onDone }: { onDone?: () => void }) {
  const { t } = useI18n()
  const navigate = useNavigate()
  const [term, setTerm] = useState('')

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        navigate(`/catalogue?q=${encodeURIComponent(term.trim())}`)
        onDone?.()
        setTerm('')
      }}
      className="relative w-full"
      role="search"
    >
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
      <input
        value={term}
        onChange={(event) => setTerm(event.target.value)}
        placeholder={t('nav.search')}
        aria-label={t('nav.search')}
        className="input rounded-full py-2 pl-9 pr-4 text-xs"
      />
    </form>
  )
}

function UserMenu() {
  const { user, logout } = useAuth()
  const { t } = useI18n()
  const navigate = useNavigate()

  if (!user) return null

  return (
    <details className="group relative">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full border border-line bg-white py-1 pl-1 pr-3 text-sm font-semibold hover:border-ink/25">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-ink text-[0.65rem] font-bold text-paper">
          {initials(user.name)}
        </span>
        <span className="hidden max-w-28 truncate sm:block">{user.name.split(' ')[0]}</span>
        <ChevronDown className="h-3.5 w-3.5 text-muted" />
      </summary>
      <div className="absolute right-0 z-40 mt-2 w-56 overflow-hidden rounded-xl border border-line bg-white p-1.5 shadow-soft">
        <div className="border-b border-line px-3 pb-2 pt-1.5">
          <p className="truncate text-sm font-semibold">{user.name}</p>
          <p className="truncate text-xs text-muted">{user.email}</p>
        </div>
        <Link to="/account/library" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-paper">
          <Library className="h-4 w-4 text-muted" /> {t('nav.library')}
        </Link>
        <Link to="/account/profile" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-paper">
          <UserRound className="h-4 w-4 text-muted" /> {t('nav.account')}
        </Link>
        {user.role === 'author' && (
          <Link to="/author" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-paper">
            <LayoutDashboard className="h-4 w-4 text-muted" /> {t('nav.dashboard')}
          </Link>
        )}
        {user.role === 'admin' && (
          <Link to="/admin" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-paper">
            <ShieldCheck className="h-4 w-4 text-muted" /> {t('nav.admin')}
          </Link>
        )}
        <button
          type="button"
          onClick={() => {
            void logout().then(() => navigate('/'))
          }}
          className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50"
        >
          <LogOut className="h-4 w-4" /> {t('nav.signout')}
        </button>
      </div>
    </details>
  )
}

export function PublicLayout() {
  const { t } = useI18n()
  const { user } = useAuth()
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const { data: meta } = useMeta()

  useEffect(() => {
    setOpen(false)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [location.pathname, location.search])

  const navLink = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium transition ${isActive ? 'text-ink' : 'text-ink/60 hover:text-ink'}`

  return (
    <div className="flex min-h-screen flex-col">
      <div className="hidden bg-ink py-1.5 text-center text-[0.7rem] font-medium tracking-wide text-paper/80 sm:block">
        {t('home.author.earn')} ·{' '}
        <Link to="/register?role=author" className="text-gold-300 underline-offset-2 hover:underline">
          {t('home.cta.publish')} →
        </Link>
      </div>

      <header className="sticky top-0 z-30 border-b border-line/80 bg-paper/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
          <Logo />

          <nav className="ml-6 hidden items-center gap-6 lg:flex" aria-label="Main">
            <NavLink to="/catalogue" className={navLink}>
              {t('nav.discover')}
            </NavLink>
            <NavLink to="/plans" className={navLink}>
              {t('nav.plans')}
            </NavLink>
            <NavLink to="/register?role=author" className={navLink}>
              {t('nav.authors')}
            </NavLink>
          </nav>

          <div className="ml-auto hidden w-64 xl:block">
            <SearchBox />
          </div>

          <div className="ml-auto flex items-center gap-2 xl:ml-0">
            <div className="hidden sm:block">
              <LanguageSwitch />
            </div>

            {user ? (
              <UserMenu />
            ) : (
              <>
                <Link to="/login" className="btn-ghost hidden sm:inline-flex">
                  {t('nav.signin')}
                </Link>
                <Link to="/register" className="btn-primary btn-sm sm:px-4 sm:py-2">
                  {t('nav.start')}
                </Link>
              </>
            )}

            <button
              type="button"
              className="btn-ghost p-2 lg:hidden"
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
              onClick={() => setOpen((value) => !value)}
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {open && (
          <div className="border-t border-line bg-paper px-4 pb-5 pt-4 lg:hidden">
            <SearchBox onDone={() => setOpen(false)} />
            <nav className="mt-4 grid gap-1" aria-label="Mobile">
              <Link to="/catalogue" className="rounded-lg px-2 py-2 text-sm hover:bg-white">
                {t('nav.discover')}
              </Link>
              <Link to="/plans" className="rounded-lg px-2 py-2 text-sm hover:bg-white">
                {t('nav.plans')}
              </Link>
              <Link to="/copyright" className="rounded-lg px-2 py-2 text-sm hover:bg-white">
                {t('footer.copyright')}
              </Link>
              {user && (
                <>
                  <Link to="/account/library" className="rounded-lg px-2 py-2 text-sm hover:bg-white">
                    {t('nav.library')}
                  </Link>
                  {user.role === 'author' && (
                    <Link to="/author" className="rounded-lg px-2 py-2 text-sm hover:bg-white">
                      {t('nav.dashboard')}
                    </Link>
                  )}
                  {user.role === 'admin' && (
                    <Link to="/admin" className="rounded-lg px-2 py-2 text-sm hover:bg-white">
                      {t('nav.admin')}
                    </Link>
                  )}
                </>
              )}
              {!user && (
                <Link to="/login" className="rounded-lg px-2 py-2 text-sm hover:bg-white">
                  {t('nav.signin')}
                </Link>
              )}
            </nav>
            <div className="mt-4">
              <LanguageSwitch />
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="mt-20 border-t border-line bg-paper-deep/60">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">{t('footer.about')}</p>
            <p className="mt-4 text-xs text-muted">{t('footer.note')}</p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink">{t('footer.explore')}</h3>
            <ul className="mt-3 space-y-2 text-sm text-muted">
              <li>
                <Link to="/catalogue" className="hover:text-ink">
                  {t('nav.discover')}
                </Link>
              </li>
              <li>
                <Link to="/plans" className="hover:text-ink">
                  {t('footer.plans')}
                </Link>
              </li>
              <li>
                <Link to="/account/library" className="hover:text-ink">
                  {t('nav.library')}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink">{t('footer.authors')}</h3>
            <ul className="mt-3 space-y-2 text-sm text-muted">
              <li>
                <Link to="/register?role=author" className="hover:text-ink">
                  {t('footer.publish')}
                </Link>
              </li>
              <li>
                <Link to="/author/earnings" className="hover:text-ink">
                  {t('footer.earnings')}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink">{t('footer.legal')}</h3>
            <ul className="mt-3 space-y-2 text-sm text-muted">
              <li>
                <Link to="/copyright" className="hover:text-ink">
                  {t('footer.copyright')}
                </Link>
              </li>
              <li>
                <a href={`mailto:${meta?.support_email ?? 'support@libri.cm'}`} className="hover:text-ink">
                  {t('footer.support')}
                </a>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-line">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-5 text-xs text-muted sm:px-6">
            <p>{t('footer.rights', { year: CURRENT_YEAR })}</p>
            <p className="inline-flex items-center gap-1.5">
              <Globe2 className="h-3.5 w-3.5" /> English · Français
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}

const CURRENT_YEAR = new Date().getFullYear()

export function ScrollToTop() {
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return null
}

