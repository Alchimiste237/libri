import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { KeyRound } from 'lucide-react'
import { Alert, Field, Spinner } from '../components/ui'
import { Logo } from '../components/Layout'
import { useI18n } from '../i18n'
import { api, ApiError } from '../lib/api'

export default function ResetPassword() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const email = params.get('email') ?? ''

  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({})
  const [busy, setBusy] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setFieldErrors({})

    try {
      await api('/auth/reset-password', {
        method: 'POST',
        body: {
          token,
          email,
          password,
          password_confirmation: confirmation,
        },
      })

      navigate('/login?reset=1', { replace: true })
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message)
        setFieldErrors(err.errors)
      } else {
        setError(t('common.error'))
      }
    } finally {
      setBusy(false)
    }
  }

  if (!token || !email) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <Logo />
        <h1 className="mt-8 text-3xl">{t('auth.reset.invalidTitle')}</h1>
        <p className="mt-2 text-sm text-muted">{t('auth.reset.invalidBody')}</p>
        <Link to="/forgot-password" className="btn-primary mt-6 inline-flex">
          {t('auth.forgot.cta')}
        </Link>
      </div>
    )
  }

  return (
    <div className="mx-auto grid min-h-[70vh] max-w-5xl items-start gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1fr_0.8fr]">
      <div>
        <Logo />
        <span className="mt-8 inline-flex h-12 w-12 items-center justify-center rounded-full bg-gold-100">
          <KeyRound className="h-6 w-6 text-gold-600" />
        </span>
        <h1 className="mt-4 text-4xl">{t('auth.reset.title')}</h1>
        <p className="mt-2 text-sm text-muted">{t('auth.reset.sub')}</p>

        <form onSubmit={submit} className="mt-8 max-w-md space-y-4">
          {error && <Alert tone="error">{error}</Alert>}

          <Field label={t('auth.email')} required>
            <input type="email" className="input" value={email} readOnly disabled />
          </Field>

          <Field label={t('auth.password')} error={fieldErrors.password?.[0]} required>
            <input
              type="password"
              className="input"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
            />
          </Field>

          <Field label={t('auth.confirmPassword')} required>
            <input
              type="password"
              className="input"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
            />
          </Field>

          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy && <Spinner className="h-4 w-4" />}
            {t('auth.reset.cta')}
          </button>
        </form>

        <p className="mt-6 text-sm text-muted">
          <Link to="/login" className="font-semibold text-ink link-underline">
            {t('auth.signInLink')}
          </Link>
        </p>
      </div>

      <aside className="rounded-3xl border border-line bg-ink p-7 text-paper">
        <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-gold-300">
          {t('auth.reset.asideTitle')}
        </p>
        <h2 className="mt-3 font-display text-2xl">{t('auth.reset.asideHeading')}</h2>
        <p className="mt-3 text-sm leading-relaxed text-paper/70">{t('auth.reset.asideBody')}</p>
        <ul className="mt-6 space-y-3 text-sm">
          {[t('auth.reset.pointOne'), t('auth.reset.pointTwo'), t('auth.reset.pointThree')].map(
            (line) => (
              <li key={line} className="flex items-start gap-2 text-paper/80">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold-400" /> {line}
              </li>
            ),
          )}
        </ul>
      </aside>
    </div>
  )
}
