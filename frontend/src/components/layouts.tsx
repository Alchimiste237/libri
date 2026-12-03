import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import type { ReactNode } from 'react'
import { ArrowLeft, LogOut, Menu, X } from 'lucide-react'
import { useI18n } from '../i18n'
import { useAuth } from '../lib/auth'
import { initials } from '../lib/format'
import { Logo } from './Layout'

export type DashboardNavItem = {
  to: string
  label: string
  icon: ReactNode
  end?: boolean
}

export function DashboardShell({
  area,
  nav,
  children,
}: {
  area: string
  nav: DashboardNavItem[]
  children: ReactNode
}) {
  const { user, logout } = useAuth()
  const { t } = useI18n()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  const links = (
    <nav className="grid gap-0.5" aria-label={area}>
      {nav.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={() => setMobileOpen(false)}
          className={({ isActive }) =>
            `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
              isActive ? 'bg-ink text-paper' : 'text-ink/65 hover:bg-paper hover:text-ink'
            }`
          }
        >
          <span className="[&>svg]:h-4 [&>svg]:w-4">{item.icon}</span>
          {item.label}
        </NavLink>
      ))}
    </nav>
  )

  return (
    <div className="min-h-screen bg-paper lg:flex">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-line bg-white lg:flex">
        <div className="border-b border-line px-5 py-5">
          <Logo />
          <p className="mt-3 text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-gold-600">{area}</p>
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-4">{links}</div>
        <div className="border-t border-line p-3">
          <Link to="/" className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-muted hover:bg-paper hover:text-ink">
            <ArrowLeft className="h-4 w-4" /> {t('common.back')} — Libri
          </Link>
          <button
            type="button"
            onClick={() => void logout().then(() => navigate('/'))}
            className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
          >
            <LogOut className="h-4 w-4" /> {t('nav.signout')}
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 border-b border-line bg-paper/90 backdrop-blur lg:hidden">
          <div className="flex h-16 items-center justify-between px-4">
            <Logo />
            <button
              type="button"
              onClick={() => setMobileOpen((value) => !value)}
              className="btn-ghost p-2"
              aria-label="Menu"
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
          {mobileOpen && <div className="border-t border-line px-3 py-3">{links}</div>}
        </header>

        <div className="hidden items-center justify-between border-b border-line bg-white px-6 py-3 lg:flex">
          <p className="text-xs uppercase tracking-[0.18em] text-muted">{area}</p>
          <div className="flex items-center gap-2 text-sm">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-paper-deep text-[0.62rem] font-bold">
              {initials(user?.name ?? '')}
            </span>
            <span className="font-medium">{user?.name}</span>
            <span className="text-muted">·</span>
            <span className="text-xs text-muted">
              {user?.role === 'admin' ? t('nav.admin') : t('nav.dashboard')}
            </span>
          </div>
        </div>

        <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  )
}

export function AccountLayout() {
  const { t } = useI18n()
  const { user } = useAuth()

  const nav: DashboardNavItem[] = [
    { to: '/account/library', label: t('account.library'), icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 19.5V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14.5M4 19.5A2.5 2.5 0 0 1 6.5 22H20M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /></svg> },
    { to: '/account/subscription', label: t('account.subscription'), icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20" /></svg> },
    { to: '/account/payments', label: t('account.payments'), icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 4h16v16H4zM8 8h8M8 12h8M8 16h5" /></svg> },
    { to: '/account/profile', label: t('account.profile'), icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg> },
  ]

  return (
    <DashboardShell area={`${t('account.title')}${user ? ` · ${user.email}` : ''}`} nav={nav}>
      <Outlet />
    </DashboardShell>
  )
}

export function AuthorLayout() {
  const { t } = useI18n()

  const nav: DashboardNavItem[] = [
    { to: '/author', label: t('author.layout.dashboard'), icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="7" height="9" rx="1" /><rect x="14" y="3" width="7" height="5" rx="1" /><rect x="14" y="12" width="7" height="9" rx="1" /><rect x="3" y="16" width="7" height="5" rx="1" /></svg>, end: true },
    { to: '/author/books', label: t('author.layout.books'), icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 5a2 2 0 0 1 2-2h13v18H6a2 2 0 0 1-2-2V5Z" /><path d="M8 7h7M8 11h7" /></svg> },
    { to: '/author/earnings', label: t('author.layout.earnings'), icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9" /><path d="M15 9.5c-.6-.9-1.7-1.5-3-1.5-1.7 0-3 .8-3 2s1.3 1.8 3 2 3 .8 3 2-1.3 2-3 2c-1.3 0-2.4-.6-3-1.5M12 6v2m0 8v2" /></svg> },
    { to: '/author/profile', label: t('author.layout.profile'), icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg> },
  ]

  return (
    <DashboardShell area={t('author.dashboard.title')} nav={nav}>
      <Outlet />
    </DashboardShell>
  )
}

export function AdminLayout() {
  const { t } = useI18n()

  const nav: DashboardNavItem[] = [
    { to: '/admin', label: t('admin.layout.overview'), icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="7" height="9" rx="1" /><rect x="14" y="3" width="7" height="5" rx="1" /><rect x="14" y="12" width="7" height="9" rx="1" /><rect x="3" y="16" width="7" height="5" rx="1" /></svg>, end: true },
    { to: '/admin/moderation', label: t('admin.layout.moderation'), icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="m9 12 2 2 4-4" /><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z" /></svg> },
    { to: '/admin/books', label: t('admin.layout.books'), icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 5a2 2 0 0 1 2-2h13v18H6a2 2 0 0 1-2-2V5Z" /><path d="M8 7h7M8 11h7" /></svg> },
    { to: '/admin/users', label: t('admin.layout.users'), icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3.5 6" /></svg> },
    { to: '/admin/categories', label: t('admin.layout.categories'), icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" /></svg> },
    { to: '/admin/payments', label: t('admin.layout.payments'), icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20" /></svg> },
    { to: '/admin/subscriptions', label: t('admin.layout.subscriptions'), icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 3v18M5 8h14M7 16h10" /></svg> },
    { to: '/admin/earnings', label: t('admin.layout.earnings'), icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 20h18M6 16V9M11 16V4M16 16v-5M21 16v-8" /></svg> },
    { to: '/admin/payouts', label: t('admin.layout.payouts'), icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18M8 15h4" /></svg> },
    { to: '/admin/complaints', label: t('admin.layout.complaints'), icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 3 3 20h18L12 3Z" /><path d="M12 9v5M12 17.5v.5" /></svg> },
    { to: '/admin/reviews', label: t('admin.layout.reviews'), icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M21 12a8 8 0 0 1-8 8H4l2-3a8 8 0 1 1 15-5Z" /></svg> },
    { to: '/admin/settings', label: t('admin.layout.settings'), icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" /></svg> },
  ]

  return (
    <DashboardShell area={t('admin.title')} nav={nav}>
      <Outlet />
    </DashboardShell>
  )
}
