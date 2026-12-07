import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { KeyRound, ShieldCheck } from 'lucide-react'
import { Alert, Field, Spinner } from '../components/ui'
import { Logo } from '../components/Layout'
import { useI18n } from '../i18n'
import { api, ApiError } from '../lib/api'
import { useAuth } from '../lib/auth'
import type { User } from '../lib/types'

type SetupPayload = {
  secret: string
  otpauth_url: string
}

type ConfirmPayload = {
  user: User
  recovery_codes: string[]
}

export default function TwoFactorSetup() {
  const { t } = useI18n()
  const { completeLogin } = useAuth()
  const navigate = useNavigate()
  const [setup, setSetup] = useState<SetupPayload | null>(null)
  const [code, setCode] = useState('')
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({})
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)

  const setupToken = sessionStorage.getItem('libri.2fa.setup') ?? ''

  useEffect(() => {
    if (!setupToken) {
      setLoading(false)
      return
    }

    void (async () => {
      try {
        const result = await api<SetupPayload>('/auth/two-factor/setup', {
          method: 'POST',
          body: { setup_token: setupToken },
        })
        setSetup(result)
      } catch (err) {
        setError(err instanceof ApiError ? err.message : t('common.error'))
      } finally {
        setLoading(false)
      }
    })()
  }, [setupToken, t])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setFieldErrors({})

    try {
      const result = await api<ConfirmPayload>('/auth/two-factor/confirm', {
        method: 'POST',
        body: { setup_token: setupToken, code: code.trim() },
      })

      sessionStorage.removeItem('libri.2fa.setup')
      setRecoveryCodes(result.recovery_codes)
      completeLogin(result.user)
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

  if (recoveryCodes) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <Logo />
        <span className="mt-8 inline-flex h-12 w-12 items-center justify-center rounded-full bg-forest-50">
          <ShieldCheck className="h-6 w-6 text-forest-700" />
        </span>
        <h1 className="mt-4 text-3xl">{t('auth.twoFactor.enabledTitle')}</h1>
        <p className="mt-2 text-sm text-muted">{t('auth.twoFactor.enabledBody')}</p>

        <div className="mt-6 rounded-xl border border-line bg-paper p-4">
          <p className="text-sm font-semibold text-ink">{t('auth.twoFactor.recoveryTitle')}</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {recoveryCodes.map((recoveryCode) => (
              <li
                key={recoveryCode}
                className="rounded-lg bg-white px-3 py-2 font-mono text-sm tracking-wider"
              >
                {recoveryCode}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">{t('auth.twoFactor.recoverySave')}</p>
        </div>

        <button
          type="button"
          className="btn-primary mt-6"
          onClick={() => navigate('/admin', { replace: true })}
        >
          {t('auth.twoFactor.continue')}
        </button>
      </div>
    )
  }

  if (!setupToken) {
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
    <div className="mx-auto max-w-xl px-4 py-12 sm:px-6">
      <Logo />
      <span className="mt-8 inline-flex h-12 w-12 items-center justify-center rounded-full bg-gold-100">
        <KeyRound className="h-6 w-6 text-gold-600" />
      </span>
      <h1 className="mt-4 text-3xl">{t('auth.twoFactor.setupTitle')}</h1>
      <p className="mt-2 text-sm text-muted">{t('auth.twoFactor.setupSub')}</p>

      {loading && (
        <p className="mt-8 flex items-center gap-2 text-sm text-muted">
          <Spinner className="h-4 w-4" /> {t('common.loading')}
        </p>
      )}

      {setup && !loading && (
        <form onSubmit={submit} className="mt-8 space-y-4">
          {error && <Alert tone="error">{error}</Alert>}

          <div className="rounded-xl border border-line bg-paper p-4">
            <p className="text-sm font-semibold text-ink">{t('auth.twoFactor.manualEntry')}</p>
            <p className="mt-1 text-xs text-muted">{t('auth.twoFactor.manualHint')}</p>
            <code className="mt-3 block break-all rounded-lg bg-white px-3 py-2 font-mono text-sm">
              {setup.secret}
            </code>
            <a
              href={setup.otpauth_url}
              className="mt-3 inline-block text-sm font-semibold text-ink link-underline"
              onClick={(event) => event.preventDefault()}
            >
              {t('auth.twoFactor.otpauthHint')}
            </a>
          </div>

          <Field label={t('auth.twoFactor.code')} error={fieldErrors.code?.[0]} required>
            <input
              className="input text-center font-mono tracking-[0.3em]"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="123456"
              required
            />
          </Field>

          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy && <Spinner className="h-4 w-4" />}
            {t('auth.twoFactor.confirm')}
          </button>
        </form>
      )}
    </div>
  )
}
