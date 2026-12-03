import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { Check } from 'lucide-react'
import { Alert, Field, Spinner } from '../../components/ui'
import { useI18n } from '../../i18n'
import { api, ApiError } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { formatDate } from '../../lib/format'
import type { User } from '../../lib/types'

export default function Profile() {
  const { t, locale, setLocale } = useI18n()
  const { user, setUser } = useAuth()
  const [name, setName] = useState(user?.name ?? '')
  const [email, setEmail] = useState(user?.email ?? '')
  const [profileSaved, setProfileSaved] = useState(false)
  const [profileError, setProfileError] = useState<string | null>(null)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordSaved, setPasswordSaved] = useState(false)
  const [passwordError, setPasswordError] = useState<string | null>(null)

  const saveProfile = useMutation({
    mutationFn: () =>
      api<User>('/auth/profile', {
        method: 'PUT',
        body: { name: name.trim(), email: email.trim(), locale },
      }),
    onSuccess: (updated) => {
      setUser(updated)
      setProfileSaved(true)
      setProfileError(null)
    },
    onError: (err) => {
      setProfileSaved(false)
      setProfileError(err instanceof ApiError ? err.message : t('common.error'))
    },
  })

  const savePassword = useMutation({
    mutationFn: () =>
      api('/auth/password', {
        method: 'PUT',
        body: {
          current_password: currentPassword,
          password: newPassword,
          password_confirmation: confirmPassword,
        },
      }),
    onSuccess: () => {
      setPasswordSaved(true)
      setPasswordError(null)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    },
    onError: (err) => {
      setPasswordSaved(false)
      setPasswordError(err instanceof ApiError ? err.message : t('common.error'))
    },
  })

  if (!user) return null

  return (
    <div className="max-w-3xl">
      <header className="mb-6">
        <h1 className="text-3xl">{t('account.profile.title')}</h1>
        <p className="mt-1 text-sm text-muted">
          {t('account.member', { date: formatDate(user.created_at, locale) })} · {user.role}
        </p>
      </header>

      <form
        className="card space-y-4 p-6"
        onSubmit={(event) => {
          event.preventDefault()
          saveProfile.mutate()
        }}
      >
        {profileError && <Alert tone="error">{profileError}</Alert>}
        {profileSaved && (
          <Alert tone="success" onDismiss={() => setProfileSaved(false)}>
            <span className="inline-flex items-center gap-1"><Check className="h-4 w-4" /> {t('account.profile.updated')}</span>
          </Alert>
        )}

        <Field label={t('account.profile.name')}>
          <input className="input" value={name} onChange={(event) => setName(event.target.value)} required />
        </Field>

        <Field label={t('account.profile.email')}>
          <input type="email" className="input" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </Field>

        <Field label={t('account.profile.locale')}>
          <select
            className="input"
            value={locale}
            onChange={(event) => {
              const next = event.target.value === 'fr' ? 'fr' : 'en'
              setLocale(next)
            }}
          >
            <option value="en">English</option>
            <option value="fr">Français</option>
          </select>
        </Field>

        <button type="submit" className="btn-primary" disabled={saveProfile.isPending}>
          {saveProfile.isPending && <Spinner className="h-4 w-4" />}
          {t('common.save')}
        </button>
      </form>

      <form
        className="card mt-6 space-y-4 p-6"
        onSubmit={(event) => {
          event.preventDefault()
          savePassword.mutate()
        }}
      >
        <h2 className="text-xl">{t('account.profile.password')}</h2>

        {passwordError && <Alert tone="error">{passwordError}</Alert>}
        {passwordSaved && (
          <Alert tone="success" onDismiss={() => setPasswordSaved(false)}>
            <span className="inline-flex items-center gap-1"><Check className="h-4 w-4" /> {t('account.profile.passwordUpdated')}</span>
          </Alert>
        )}

        <Field label={t('account.profile.current')} required>
          <input
            type="password"
            className="input"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            required
            autoComplete="current-password"
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('account.profile.new')} required>
            <input
              type="password"
              className="input"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
            />
          </Field>
          <Field label={t('account.profile.confirm')} required>
            <input
              type="password"
              className="input"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
              autoComplete="new-password"
            />
          </Field>
        </div>

        <button type="submit" className="btn-secondary" disabled={savePassword.isPending}>
          {savePassword.isPending && <Spinner className="h-4 w-4" />}
          {t('common.save')}
        </button>
      </form>

      {user.role === 'author' && (
        <div className="card mt-6 flex flex-wrap items-center justify-between gap-3 p-6">
          <div>
            <h2 className="text-xl">{t('author.profile.payout.title')}</h2>
            <p className="mt-1 text-sm text-muted">{t('author.profile.payout.sub')}</p>
          </div>
          <Link to="/author/profile" className="btn-secondary btn-sm">
            {t('author.layout.profile')}
          </Link>
        </div>
      )}
    </div>
  )
}
