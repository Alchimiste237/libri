import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, CreditCard } from 'lucide-react'
import { Alert, Badge, PageLoader, QueryError, Spinner } from '../../components/ui'
import { useI18n } from '../../i18n'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { formatDate, formatMoney } from '../../lib/format'
import type { Subscription } from '../../lib/types'

interface SubscriptionResponse {
  subscription: Subscription | null
  has_access: boolean
}

export default function SubscriptionPage() {
  const { t, locale } = useI18n()
  const { refresh } = useAuth()
  const queryClient = useQueryClient()

  const { data, isLoading, error } = useQuery({
    queryKey: ['subscription'],
    queryFn: () => api<SubscriptionResponse>('/subscriptions/current'),
  })

  const cancel = useMutation({
    mutationFn: (id: number) => api(`/subscriptions/${id}/cancel`, { method: 'POST' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['subscription'] })
      void refresh()
    },
  })

  if (isLoading) return <PageLoader />
  if (error || !data) return <QueryError error={error} />

  const subscription = data.subscription

  return (
    <div className="max-w-3xl">
      <header className="mb-6">
        <h1 className="text-3xl">{t('account.subscription.title')}</h1>
        <p className="mt-1 text-sm text-muted">{t('plans.sub')}</p>
      </header>

      {subscription ? (
        <div className="card p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-2xl">{subscription.plan?.name ?? t('plans.title')}</h2>
                <Badge tone={subscription.is_active ? 'green' : 'neutral'}>{subscription.status === 'active' ? t('account.subscription.active') : t(`status.${subscription.status}`)}</Badge>
              </div>
              <p className="mt-1 text-sm text-muted">
                {formatMoney(subscription.amount, subscription.currency, locale)}
                {subscription.plan?.interval === 'year' ? ` / ${t('plans.perYear')}` : ` / ${t('plans.perMonth')}`}
              </p>
            </div>

            <div className="text-right text-xs text-muted">
              {subscription.current_period_end && (
                <p>
                  {subscription.status === 'cancelled'
                    ? t('account.subscription.ends', { date: formatDate(subscription.current_period_end, locale) })
                    : t('account.subscription.renews', { date: formatDate(subscription.current_period_end, locale) })}
                </p>
              )}
              <p className="mt-1">{subscription.auto_renew ? t('account.subscription.renews', { date: formatDate(subscription.current_period_end, locale) }) : ''}</p>
            </div>
          </div>

          <ul className="mt-6 grid gap-2 text-sm text-ink/75 sm:grid-cols-2">
            {[t('plans.feature.one'), t('plans.feature.two'), t('plans.feature.three'), t('plans.feature.four')].map((line) => (
              <li key={line} className="flex items-center gap-2">
                <Check className="h-4 w-4 text-forest-500" /> {line}
              </li>
            ))}
          </ul>

          <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-5">
            <Link to="/plans" className="btn-primary btn-sm">
              <CreditCard className="h-4 w-4" /> {t('account.subscription.renew')}
            </Link>
            <Link to="/account/payments" className="btn-secondary btn-sm">
              {t('account.payments.title')}
            </Link>
            {subscription.status === 'active' && (
              <button
                type="button"
                className="btn-ghost btn-sm ml-auto text-red-700 hover:bg-red-50"
                onClick={() => {
                  if (window.confirm(t('account.subscription.cancelHint'))) {
                    cancel.mutate(subscription.id)
                  }
                }}
                disabled={cancel.isPending}
              >
                {cancel.isPending && <Spinner className="h-3.5 w-3.5" />}
                {t('account.subscription.cancel')}
              </button>
            )}
          </div>

          <p className="mt-3 text-[0.65rem] text-muted">{t('account.subscription.cancelHint')}</p>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-line bg-white/60 p-8 text-center">
          <h2 className="text-xl">{t('account.subscription.none')}</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">{t('account.subscription.noneSub')}</p>
          <Link to="/plans" className="btn-primary mt-5">{t('account.subscription.choose')}</Link>
        </div>
      )}

      {cancel.isSuccess && (
        <div className="mt-5">
          <Alert tone="success">
            {t('account.subscription.cancelled', { date: formatDate(subscription?.current_period_end ?? null, locale) })}
          </Alert>
        </div>
      )}
    </div>
  )
}
