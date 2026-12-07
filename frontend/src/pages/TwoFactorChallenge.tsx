import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import { Alert, Field, Spinner } from '../components/ui'
import { Logo } from '../components/Layout'
import { useI18n } from '../i18n'
import { api, ApiError } from '../lib/api'
import { useAuth } from '../lib/auth'
import type { User } from '../lib/types'

export default function TwoFactorChallenge() {
  const { t } = useI18n()
  const { completeLogin } = useAuth()
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({})
  const [busy, setBusy] = useState(false)

  const challengeToken = sessionStorage.getItem('libri.2fa.challenge') ?? ''

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setFieldErrors({})

    try {
      const result = await api<{ user: User }>('/auth/two-factor/challenge', {
        method: 'POST',
        body: { challenge_token: challengeToken, code: code.trim() },
      })

      sessionStorage.removeItem('libri.2fa.challenge')
      completeLogin(result.user)
      navigate('/admin', { replace: true })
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

  if (!challengeToken) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <Logo />
        <h1 className="mt-8 text-3xl">{t('auth.twoFactor.missingTitle')}</h1>
        <p className="mt-2 text-sm text-muted">{t('auth.twoFactor.missingBody')}</p>
        <Link to="/login" className="btn-primary mt-6 inline-flex">
          {t('auth.signin.cta')}
        </Link>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-12 sm:px-6">
      <Logo />
      <span className="mt-8 inline-flex h-12 w-12 items-center justify-center rounded-full bg-gold-100">
        <ShieldCheck className="h-6 w-6 text-gold-600" />
      </span>
      <h1 className="mt-4 text-3xl">{t('auth.twoFactor.challengeTitle')}</h1>
      <p className="mt-2 text-sm text-muted">{t('auth.twoFactor.challengeSub')}</p>

      <form onSubmit={submit} className="mt-8 space-y-4">
        {error && <Alert tone="error">{error}</Alert>}

        <Field label={t('auth.twoFactor.code')} error={fieldErrors.code?.[0]} required>
          <input
            className="input text-center font-mono tracking-[0.3em]"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="123456"
            required
            autoFocus
          />
        </Field>

        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy && <Spinner className="h-4 w-4" />}
          {t('auth.twoFactor.verify')}
        </button>
      </form>

      <p className="mt-4 text-xs text-muted">{t('auth.twoFactor.recoveryHint')}</p>
      <p className="mt-6 text-sm text-muted">
        <Link to="/login" className="font-semibold text-ink link-underline">
          {t('auth.signInLink')}
        </Link>
      </p>
    </div>
  )
}
