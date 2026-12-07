import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { BookOpen, PenLine } from 'lucide-react'
import { Alert, Field, Spinner } from '../components/ui'
import { Logo } from '../components/Layout'
import { useI18n } from '../i18n'
import { ApiError } from '../lib/api'
import { useAuth } from '../lib/auth'

export default function Register() {
  const { t, locale } = useI18n()
  const { register } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const initialRole = params.get('role') === 'author' ? 'author' : 'reader'
  const [role, setRole] = useState<'reader' | 'author'>(initialRole)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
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
      const result = await register({
        name: name.trim(),
        email: email.trim(),
        password,
        password_confirmation: confirmation,
        role,
        locale,
      })

      navigate(`/verify-email?email=${encodeURIComponent(result.email)}`)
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
        <h1 className="mt-8 text-4xl">{t('auth.register.title')}</h1>
        <p className="mt-2 text-sm text-muted">{t('auth.register.sub')}</p>

        <form onSubmit={submit} className="mt-8 space-y-4">
          {error && <Alert tone="error">{error}</Alert>}

          <div>
            <span className="label">{t('auth.role')}</span>
            <div className="grid gap-2 sm:grid-cols-2">
              {[
                { value: 'reader' as const, label: t('auth.role.reader'), icon: BookOpen },
                { value: 'author' as const, label: t('auth.role.author'), icon: PenLine },
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setRole(option.value)}
                  className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition ${
                    role === option.value
                      ? 'border-ink bg-ink text-paper'
                      : 'border-line bg-white text-ink hover:border-ink/30'
                  }`}
                >
                  <option.icon className="h-4 w-4" />
                  <span className="font-medium">{option.label}</span>
                </button>
              ))}
            </div>
          </div>

          <Field label={t('auth.name')} error={fieldErrors.name?.[0]} required>
            <input className="input" value={name} onChange={(event) => setName(event.target.value)} required autoComplete="name" />
          </Field>

          <Field label={t('auth.email')} error={fieldErrors.email?.[0]} required>
            <input
              type="email"
              className="input"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              autoComplete="email"
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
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
                autoComplete="new-password"
              />
            </Field>
          </div>

          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy && <Spinner className="h-4 w-4" />}
            {t('auth.register.cta')}
          </button>
        </form>

        <p className="mt-5 text-sm text-muted">
          {t('auth.haveAccount')}{' '}
          <Link to="/login" className="font-semibold text-ink link-underline">
            {t('auth.signInLink')}
          </Link>
        </p>
      </div>

      <aside className="rounded-3xl border border-line bg-ink p-7 text-paper">
        <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-gold-300">{t('home.author.title')}</p>
        <h2 className="mt-3 font-display text-2xl">{t('home.author.earn')}</h2>
        <p className="mt-3 text-sm leading-relaxed text-paper/70">{t('home.author.body')}</p>
        <ul className="mt-6 space-y-3 text-sm">
          {[t('home.author.keep'), t('home.author.free'), t('plans.feature.two'), t('plans.feature.three')].map((line) => (
            <li key={line} className="flex items-start gap-2 text-paper/80">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold-400" /> {line}
            </li>
          ))}
        </ul>
        <p className="mt-8 text-xs leading-relaxed text-paper/50">{t('book.details.rights')}</p>
      </aside>
    </div>
  )
}
