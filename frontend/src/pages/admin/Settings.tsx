import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check } from 'lucide-react'
import { Alert, Field, PageLoader, QueryError, Spinner } from '../../components/ui'
import { useI18n } from '../../i18n'
import { api, ApiError } from '../../lib/api'

interface SettingsResponse {
  settings: Record<string, string | null>
}

export default function AdminSettings() {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin-settings'],
    queryFn: () => api<SettingsResponse>('/admin/settings'),
  })

  const [platformName, setPlatformName] = useState('')
  const [poolShare, setPoolShare] = useState('0.6')
  const [fee, setFee] = useState('2.5')
  const [minPayout, setMinPayout] = useState('10000')
  const [preview, setPreview] = useState('1')
  const [email, setEmail] = useState('')
  const [copyright, setCopyright] = useState('')
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    if (!data) return

    setPlatformName(data.settings.platform_name ?? 'Libri')
    setPoolShare(data.settings.author_pool_share ?? '0.60')
    setFee(data.settings.processing_fee_percent ?? '2.5')
    setMinPayout(data.settings.min_payout_xaf ?? '10000')
    setPreview(data.settings.preview_chapters ?? '1')
    setEmail(data.settings.support_email ?? '')
    setCopyright(data.settings.copyright_policy ?? '')
  }, [data])

  const save = useMutation({
    mutationFn: () =>
      api<SettingsResponse>('/admin/settings', {
        method: 'PUT',
        body: {
          platform_name: platformName,
          author_pool_share: Number(poolShare),
          processing_fee_percent: Number(fee),
          min_payout_xaf: Number(minPayout),
          preview_chapters: Number(preview),
          support_email: email,
          copyright_policy: copyright,
        },
      }),
    onSuccess: () => {
      setSaved(true)
      setSaveError(null)
      void queryClient.invalidateQueries({ queryKey: ['admin-settings'] })
      void queryClient.invalidateQueries({ queryKey: ['meta'] })
    },
    onError: (err) => {
      setSaved(false)
      setSaveError(err instanceof ApiError ? err.message : t('common.error'))
    },
  })

  if (isLoading) return <PageLoader />
  if (error || !data) return <QueryError error={error} />

  return (
    <div className="max-w-3xl">
      <header className="mb-6">
        <h1 className="text-3xl">{t('admin.settings.title')}</h1>
        <p className="mt-1 text-sm text-muted">{t('admin.settings.sub')}</p>
      </header>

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
            <span className="inline-flex items-center gap-1"><Check className="h-4 w-4" /> {t('admin.settings.saved')}</span>
          </Alert>
        )}

        <div className="card space-y-4 p-6">
          <Field label={t('admin.settings.platform')}>
            <input className="input" value={platformName} onChange={(event) => setPlatformName(event.target.value)} />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('admin.settings.pool')} hint={t('admin.settings.pool.hint')}>
              <input
                type="number"
                step="0.01"
                min={0}
                max={1}
                className="input"
                value={poolShare}
                onChange={(event) => setPoolShare(event.target.value)}
              />
            </Field>

            <Field label={t('admin.settings.fee')}>
              <input
                type="number"
                step="0.1"
                min={0}
                max={100}
                className="input"
                value={fee}
                onChange={(event) => setFee(event.target.value)}
              />
            </Field>

            <Field label={t('admin.settings.minPayout')}>
              <input
                type="number"
                min={0}
                step="500"
                className="input"
                value={minPayout}
                onChange={(event) => setMinPayout(event.target.value)}
              />
            </Field>

            <Field label={t('admin.settings.preview')}>
              <select className="input" value={preview} onChange={(event) => setPreview(event.target.value)}>
                {[1, 2, 3, 4, 5].map((value) => (
                  <option key={value} value={value}>{value}</option>
                ))}
              </select>
            </Field>
          </div>

          <Field label={t('admin.settings.email')}>
            <input type="email" className="input" value={email} onChange={(event) => setEmail(event.target.value)} />
          </Field>

          <Field label={t('admin.settings.copyright')}>
            <textarea
              className="input min-h-32 resize-y"
              value={copyright}
              onChange={(event) => setCopyright(event.target.value)}
              maxLength={5000}
            />
          </Field>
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
