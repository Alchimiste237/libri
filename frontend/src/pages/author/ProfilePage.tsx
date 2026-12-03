import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check } from 'lucide-react'
import { Alert, Field, PageLoader, QueryError, Spinner } from '../../components/ui'
import { useI18n } from '../../i18n'
import { api, ApiError } from '../../lib/api'
import type { AuthorProfile } from '../../lib/types'

interface ProfileResponse {
  profile: AuthorProfile & { user_id: number }
}

export default function AuthorProfilePage() {
  const { t } = useI18n()
  const queryClient = useQueryClient()

  const { data, isLoading, error } = useQuery({
    queryKey: ['author-profile'],
    queryFn: () => api<ProfileResponse>('/author/profile'),
  })

  const [penName, setPenName] = useState('')
  const [bio, setBio] = useState('')
  const [method, setMethod] = useState<'' | 'mobile_money' | 'bank'>('')
  const [provider, setProvider] = useState('')
  const [accountName, setAccountName] = useState('')
  const [accountNumber, setAccountNumber] = useState('')
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    if (!data?.profile) return

    setPenName(data.profile.pen_name ?? '')
    setBio(data.profile.bio ?? '')
    setMethod(data.profile.payout_method ?? '')
    setProvider(data.profile.payout_provider ?? '')
    setAccountName(data.profile.payout_account_name ?? '')
    setAccountNumber(data.profile.payout_account_number ?? '')
  }, [data])

  const save = useMutation({
    mutationFn: () =>
      api<ProfileResponse>('/author/profile', {
        method: 'PUT',
        body: {
          pen_name: penName.trim() || null,
          bio: bio.trim() || null,
          payout_method: method || null,
          payout_provider: provider.trim() || null,
          payout_account_name: accountName.trim() || null,
          payout_account_number: accountNumber.trim() || null,
          payout_currency: 'XAF',
        },
      }),
    onSuccess: () => {
      setSaved(true)
      setSaveError(null)
      void queryClient.invalidateQueries({ queryKey: ['author-profile'] })
      void queryClient.invalidateQueries({ queryKey: ['author-dashboard'] })
    },
    onError: (err) => {
      setSaved(false)
      setSaveError(err instanceof ApiError ? err.message : t('common.error'))
    },
  })

  if (isLoading) return <PageLoader />
  if (error || !data) return <QueryError error={error} />

  const payoutIncomplete = !method || !accountName.trim() || !accountNumber.trim()

  return (
    <div className="max-w-3xl">
      <header className="mb-6">
        <h1 className="text-3xl">{t('author.profile.title')}</h1>
        <p className="mt-1 text-sm text-muted">{t('author.profile.sub')}</p>
      </header>

      {payoutIncomplete && !saved && (
        <div className="mb-5">
          <Alert tone="info">{t('author.profile.notice')}</Alert>
        </div>
      )}

      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault()
          setSaved(false)
          save.mutate()
        }}
      >
        {saveError && <Alert tone="error">{saveError}</Alert>}
        {saved && (
          <Alert tone="success" onDismiss={() => setSaved(false)}>
            <span className="inline-flex items-center gap-1"><Check className="h-4 w-4" /> {t('author.profile.saved')}</span>
          </Alert>
        )}

        <div className="card space-y-4 p-6">
          <Field label={t('author.profile.penName')}>
            <input className="input" value={penName} onChange={(event) => setPenName(event.target.value)} maxLength={120} />
          </Field>

          <Field label={t('author.profile.bio')} hint={t('author.profile.bio.hint')}>
            <textarea
              className="input min-h-28 resize-y"
              value={bio}
              onChange={(event) => setBio(event.target.value)}
              maxLength={3000}
            />
          </Field>
        </div>

        <div className="card space-y-4 p-6">
          <div>
            <h2 className="text-xl">{t('author.profile.payout.title')}</h2>
            <p className="mt-1 text-sm text-muted">{t('author.profile.payout.sub')}</p>
          </div>

          <Field label={t('author.profile.payout.method')}>
            <select className="input" value={method} onChange={(event) => setMethod(event.target.value as typeof method)}>
              <option value="">{t('common.none')}</option>
              <option value="mobile_money">{t('author.profile.payout.momo')}</option>
              <option value="bank">{t('author.profile.payout.bank')}</option>
            </select>
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('author.profile.payout.provider')}>
              <input
                className="input"
                value={provider}
                onChange={(event) => setProvider(event.target.value)}
                placeholder="MTN Mobile Money / UBA"
                maxLength={120}
              />
            </Field>

            <Field label={t('author.profile.payout.accountName')}>
              <input className="input" value={accountName} onChange={(event) => setAccountName(event.target.value)} maxLength={190} />
            </Field>

            <Field label={t('author.profile.payout.accountNumber')}>
              <input
                className="input"
                value={accountNumber}
                onChange={(event) => setAccountNumber(event.target.value)}
                maxLength={60}
              />
            </Field>
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" className="btn-primary" disabled={save.isPending}>
            {save.isPending && <Spinner className="h-4 w-4" />}
            {t('common.save')}
          </button>
        </div>
      </form>
    </div>
  )
}
