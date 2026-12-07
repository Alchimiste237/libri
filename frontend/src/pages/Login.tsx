import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, BookOpen, MailWarning, ShieldCheck } from 'lucide-react'
import { Alert, Field, Spinner } from '../components/ui'
import { Logo } from '../components/Layout'
import { useI18n } from '../i18n'
import { ApiError } from '../lib/api'
import { useAuth } from '../lib/auth'

const demoAccounts = [
  { key: 'auth.demo.reader', email: 'reader@libri.test', icon: BookOpen },
  { key: 'auth.demo.author', email: 'ada@libri.test', icon: ArrowRight },
  { key: 'auth.demo.admin', email: 'admin@libri.test', icon: ShieldCheck },
]

export default function Login() {
  const { t } = useI18n()
  const { login } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [needsVerification, setNeedsVerification] = useState(false)
  const [busy, setBusy] = useState(false)

  const next = params.get('next')
  const resetDone = params.get('reset') === '1'

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setNeedsVerification(false)

    try {
      const outcome = await login(email.trim(), password)

      if (outcome.status === 'setup_required') {
        sessionStorage.setItem('libri.2fa.setup', outcome.setupToken)
        navigate('/two-factor/setup')
        return
      }

      if (outcome.status === 'challenge_required') {
        sessionStorage.setItem('libri.2fa.challenge', outcome.challengeToken)
        navigate('/two-factor/challenge')
        return
      }

      const user = outcome.user

      if (next) {
        navigate(next)
      } else if (user.role === 'admin') {
        navigate('/admin')
      } else if (user.role === 'author') {
        navigate('/author')
      } else {
        navigate('/account/library')
      }
    } catch (err) {
      if (err instanceof ApiError && err.code === 'email_not_verified') {
        setNeedsVerification(true)
        setError(err.message)
      } else {
        setError(err instanceof ApiError ? err.message : t('common.error'))
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto grid min-h-[70vh] max-w-5xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-2">
      <div>
        <Logo />
        <h1 className="mt-8 text-4xl">{t('auth.signin.title')}</h1>
        <p className="mt-2 text-sm text-muted">{t('auth.signin.sub')}</p>

        <form onSubmit={submit} className="mt-8 space-y-4">
          {resetDone && <Alert tone="success">{t('auth.reset.done')}</Alert>}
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

          <Field label={t('auth.password')}>
            <input
              type="password"
              required
              autoComplete="current-password"
              className="input"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••"
            />
          </Field>

          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy ? <Spinner className="h-4 w-4" /> : null}
            {t('auth.signin.cta')}
          </button>

          {needsVerification && (
            <div className="rounded-xl border border-gold-400/50 bg-gold-50 p-4">
              <div className="flex items-start gap-3">
                <MailWarning className="mt-0.5 h-4 w-4 shrink-0 text-gold-600" />
                <div className="flex-1 space-y-2">
                  <p className="text-sm text-ink">{t('auth.verify.notice')}</p>
                  <button
                    type="button"
                    onClick={() =>
                      navigate(`/verify-email?email=${encodeURIComponent(email.trim())}`)
                    }
                    className="font-semibold text-ink link-underline"
                  >
                    {t('auth.verify.resendCta')}
                  </button>
                </div>
              </div>
            </div>
          )}
        </form>

        <p className="mt-5 text-sm text-muted">
          {t('auth.noAccount')}{' '}
          <Link to="/register" className="font-semibold text-ink link-underline">
            {t('auth.createOne')}
          </Link>
        </p>

        <p className="mt-5 text-sm text-muted">
          <Link to="/forgot-password" className="font-semibold text-ink link-underline">
            {t('auth.forgot.link')}
          </Link>
        </p>
      </div>

      <div className="rounded-3xl border border-line bg-white p-6 shadow-soft">
        <p className="eyebrow">{t('auth.demo')}</p>
        <p className="mt-2 text-sm text-muted">{t('auth.demo.password')}: <code className="rounded bg-paper px-1.5 py-0.5">password</code></p>

        <div className="mt-4 space-y-2">
          {demoAccounts.map((account) => (
            <button
              key={account.email}
              type="button"
              onClick={() => {
                setEmail(account.email)
                setPassword('password')
                setError(null)
              }}
              className="flex w-full items-center gap-3 rounded-xl border border-line bg-paper/50 px-3 py-2.5 text-left transition hover:border-gold-400 hover:bg-gold-50"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink text-paper">
                <account.icon className="h-4 w-4" />
              </span>
              <span className="flex-1">
                <span className="block text-xs font-semibold">{t(account.key)}</span>
                <span className="block text-[0.68rem] text-muted">{account.email}</span>
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-muted" />
            </button>
          ))}
        </div>

        <div className="mt-6 rounded-xl bg-paper p-4 text-xs leading-relaxed text-muted">
          <p className="font-semibold text-ink">{t('plans.guarantee')}</p>
          <p className="mt-1">{t('home.how.one.body')}</p>
        </div>
      </div>
    </div>
  )
}
