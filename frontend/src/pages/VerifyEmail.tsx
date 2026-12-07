import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { MailCheck, MailWarning, Send } from 'lucide-react'
import { Alert, Field, Spinner } from '../components/ui'
import { Logo } from '../components/Layout'
import { useI18n } from '../i18n'
import { api, ApiError } from '../lib/api'

type Status = 'success' | 'invalid' | 'pending' | null

export default function VerifyEmail() {
  const { t } = useI18n()
  const [params] = useSearchParams()
  const statusParam = params.get('status')
  const emailParam = params.get('email') ?? ''

  const status: Status =
    statusParam === 'success' || statusParam === 'invalid' ? statusParam : emailParam ? 'pending' : null

  const [email, setEmail] = useState(emailParam)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const resend = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setMessage(null)
    setError(null)

    try {
      const result = await api<{ message: string }>('/auth/email/resend', {
        method: 'POST',
        body: { email: email.trim() },
      })
      setMessage(result.message)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('common.error'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto grid min-h-[70vh] max-w-3xl items-start gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1fr_0.85fr]">
      <div>
        <Logo />

        {status === 'success' ? (
          <>
            <span className="mt-8 inline-flex h-12 w-12 items-center justify-center rounded-full bg-forest-50">
              <MailCheck className="h-6 w-6 text-forest-700" />
            </span>
            <h1 className="mt-4 text-4xl">{t('auth.verify.successTitle')}</h1>
            <p className="mt-2 text-sm text-muted">{t('auth.verify.successBody')}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/login" className="btn-primary">
                {t('auth.signin.cta')}
              </Link>
              <Link to="/" className="btn-secondary">
                {t('common.back')}
              </Link>
            </div>
          </>
        ) : status === 'invalid' ? (
          <>
            <span className="mt-8 inline-flex h-12 w-12 items-center justify-center rounded-full bg-gold-100">
              <MailWarning className="h-6 w-6 text-gold-600" />
            </span>
            <h1 className="mt-4 text-4xl">{t('auth.verify.invalidTitle')}</h1>
            <p className="mt-2 text-sm text-muted">{t('auth.verify.invalidBody')}</p>
          </>
        ) : (
          <>
            <span className="mt-8 inline-flex h-12 w-12 items-center justify-center rounded-full bg-gold-100">
              <Send className="h-6 w-6 text-gold-600" />
            </span>
            <h1 className="mt-4 text-4xl">{t('auth.verify.sentTitle')}</h1>
            <p className="mt-2 text-sm text-muted">{t('auth.verify.sentBody')}</p>
          </>
        )}

        {(status === 'invalid' || status === 'pending') && (
          <form onSubmit={resend} className="mt-8 max-w-md space-y-4">
            {message && <Alert tone="success">{message}</Alert>}
            {error && <Alert tone="error">{error}</Alert>}

            <Field label={t('auth.email')}>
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
              {t('auth.verify.resendCta')}
            </button>
          </form>
        )}

        <p className="mt-6 text-sm text-muted">
          <Link to="/login" className="font-semibold text-ink link-underline">
            {t('auth.signInLink')}
          </Link>
        </p>
      </div>

      <aside className="rounded-3xl border border-line bg-ink p-7 text-paper">
        <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-gold-300">
          {t('auth.verify.asideTitle')}
        </p>
        <h2 className="mt-3 font-display text-2xl">{t('auth.verify.asideHeading')}</h2>
        <p className="mt-3 text-sm leading-relaxed text-paper/70">{t('auth.verify.asideBody')}</p>
        <ul className="mt-6 space-y-3 text-sm">
          {[t('auth.verify.pointOne'), t('auth.verify.pointTwo'), t('auth.verify.pointThree')].map(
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
