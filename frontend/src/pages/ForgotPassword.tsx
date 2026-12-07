import { useState } from 'react'
import { Link } from 'react-router-dom'
import { KeyRound, MailCheck } from 'lucide-react'
import { Alert, Field, Spinner } from '../components/ui'
import { Logo } from '../components/Layout'
import { useI18n } from '../i18n'
import { api, ApiError } from '../lib/api'

export default function ForgotPassword() {
  const { t } = useI18n()
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({})
  const [busy, setBusy] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setMessage(null)
    setError(null)
    setFieldErrors({})

    try {
      const result = await api<{ message: string }>('/auth/forgot-password', {
        method: 'POST',
        body: { email: email.trim() },
      })
      setMessage(result.message)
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

  return (
    <div className="mx-auto grid min-h-[70vh] max-w-5xl items-start gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1fr_0.8fr]">
      <div>
        <Logo />
        <h1 className="mt-8 text-4xl">{t('auth.forgot.title')}</h1>
        <p className="mt-2 text-sm text-muted">{t('auth.forgot.sub')}</p>

        <form onSubmit={submit} className="mt-8 max-w-md space-y-4">
          {message && (
            <Alert tone="success">
              <span className="flex items-start gap-2">
                <MailCheck className="mt-0.5 h-4 w-4 shrink-0" />
                {message}
              </span>
            </Alert>
          )}
          {error && <Alert tone="error">{error}</Alert>}

          <Field label={t('auth.email')} error={fieldErrors.email?.[0]} required>
            <input
              type="email"
              required
              autoComplete="email"
              className="input"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
            />
          </Field>

          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy && <Spinner className="h-4 w-4" />}
            {t('auth.forgot.cta')}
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
          {t('auth.forgot.asideTitle')}
        </p>
        <h2 className="mt-3 font-display text-2xl">{t('auth.forgot.asideHeading')}</h2>
        <p className="mt-3 text-sm leading-relaxed text-paper/70">{t('auth.forgot.asideBody')}</p>
        <ul className="mt-6 space-y-3 text-sm">
          {[t('auth.forgot.pointOne'), t('auth.forgot.pointTwo'), t('auth.forgot.pointThree')].map(
            (line) => (
              <li key={line} className="flex items-start gap-2 text-paper/80">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold-400" /> {line}
              </li>
            ),
          )}
        </ul>
        <span className="mt-8 inline-flex h-10 w-10 items-center justify-center rounded-full bg-gold-400/20">
          <KeyRound className="h-5 w-5 text-gold-300" />
        </span>
      </aside>
    </div>
  )
}
