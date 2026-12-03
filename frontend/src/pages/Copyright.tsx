import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { Check, FileWarning } from 'lucide-react'
import { Alert, Field, Spinner } from '../components/ui'
import { useI18n } from '../i18n'
import { api, ApiError } from '../lib/api'
import { useMeta } from '../lib/hooks'

export default function Copyright() {
  const { t } = useI18n()
  const { data: meta } = useMeta()
  const [params] = useSearchParams()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [bookSlug, setBookSlug] = useState(params.get('book') ?? '')
  const [claim, setClaim] = useState('')
  const [reference, setReference] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const submit = useMutation({
    mutationFn: () =>
      api<{ message: string; reference: string }>('/copyright-complaints', {
        method: 'POST',
        body: {
          reporter_name: name,
          reporter_email: email,
          book_slug: bookSlug || null,
          claim,
        },
      }),
    onSuccess: (result) => {
      setReference(result.reference)
      setError(null)
      setName('')
      setEmail('')
      setClaim('')
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : t('common.error')),
  })

  return (
    <div className="mx-auto grid max-w-5xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1fr_0.9fr]">
      <div>
        <p className="eyebrow">{t('footer.legal')}</p>
        <h1 className="mt-2 text-4xl">{t('copyright.title')}</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">{t('copyright.sub')}</p>

        <div className="mt-8 rounded-2xl border border-line bg-white p-6">
          <h2 className="text-xl">{t('copyright.policy')}</h2>
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink/75">
            {meta?.copyright_policy}
          </p>
          <p className="mt-4 text-xs text-muted">
            {t('copyright.contact', { email: meta?.support_email ?? 'support@libri.cm' })}
          </p>
        </div>

        <div className="mt-8">
          <h2 className="text-xl">{t('copyright.process.title')}</h2>
          <ol className="mt-4 space-y-3">
            {[t('copyright.process.one'), t('copyright.process.two'), t('copyright.process.three')].map((step, index) => (
              <li key={step} className="flex gap-3 text-sm text-ink/75">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold-100 font-semibold text-gold-600">
                  {index + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-white p-6">
        <div className="flex items-center gap-2">
          <FileWarning className="h-5 w-5 text-gold-600" />
          <h2 className="text-xl">{t('copyright.form.title')}</h2>
        </div>

        {reference ? (
          <div className="mt-5 space-y-4">
            <Alert tone="success">
              <p>{t('copyright.form.sent')}</p>
              <p className="mt-1 font-mono text-xs">{t('copyright.form.reference', { reference })}</p>
            </Alert>
            <div className="flex gap-2">
              <Link to="/catalogue" className="btn-primary">{t('nav.discover')}</Link>
              <button type="button" className="btn-secondary" onClick={() => setReference(null)}>
                {t('copyright.form.title')}
              </button>
            </div>
          </div>
        ) : (
          <form
            className="mt-5 space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              submit.mutate()
            }}
          >
            {error && <Alert tone="error">{error}</Alert>}

            <Field label={t('copyright.form.name')} required>
              <input className="input" value={name} onChange={(event) => setName(event.target.value)} required />
            </Field>

            <Field label={t('copyright.form.email')} required>
              <input
                type="email"
                className="input"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </Field>

            <Field label={t('copyright.form.book')} hint={t('copyright.form.book.hint')}>
              <input
                className="input"
                value={bookSlug}
                onChange={(event) => setBookSlug(event.target.value)}
                placeholder="the-lantern-keeper"
              />
            </Field>

            <Field label={t('copyright.form.claim')} hint={t('copyright.form.claim.hint')} required>
              <textarea
                className="input min-h-32 resize-y"
                value={claim}
                onChange={(event) => setClaim(event.target.value)}
                required
              />
            </Field>

            <button type="submit" className="btn-primary w-full" disabled={submit.isPending}>
              {submit.isPending ? <Spinner className="h-4 w-4" /> : <Check className="h-4 w-4" />}
              {t('copyright.form.send')}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
