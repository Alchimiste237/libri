import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Check, CreditCard, ShieldCheck, Smartphone } from 'lucide-react'
import { Alert, Badge, Field, Modal, PageLoader, QueryError, Spinner } from '../components/ui'
import { useI18n } from '../i18n'
import { api, ApiError } from '../lib/api'
import { useAuth } from '../lib/auth'
import { formatDate, formatMoney } from '../lib/format'
import { usePlans } from '../lib/hooks'
import type { CheckoutResult, Currency, Plan } from '../lib/types'

export default function Plans() {
  const { t, locale } = useI18n()
  const { user, refresh } = useAuth()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [params] = useSearchParams()

  const { data: plans, isLoading, error } = usePlans()
  const [currency, setCurrency] = useState<Currency>('XAF')
  const [selected, setSelected] = useState<Plan | null>(null)
  const [method, setMethod] = useState<'mobile_money' | 'card'>('mobile_money')
  const [phone, setPhone] = useState('')
  const [checkout, setCheckout] = useState<CheckoutResult | null>(null)
  const [success, setSuccess] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const current = user?.active_subscription

  const start = useMutation({
    mutationFn: () =>
      api<CheckoutResult>('/subscriptions/checkout', {
        method: 'POST',
        body: {
          plan_id: selected?.id,
          currency,
          method,
          phone: method === 'mobile_money' ? phone : null,
        },
      }),
    onSuccess: (result) => {
      setCheckout(result)
      setFormError(null)
    },
    onError: (err) => setFormError(err instanceof ApiError ? err.message : t('common.error')),
  })

  const confirm = useMutation({
    mutationFn: () =>
      api(`/payments/${checkout?.payment.reference}/confirm`, { method: 'POST' }),
    onSuccess: () => {
      setSuccess(true)
      setCheckout(null)
      void refresh()
      void queryClient.invalidateQueries({ queryKey: ['subscription'] })
    },
    onError: (err) => setFormError(err instanceof ApiError ? err.message : t('common.error')),
  })

  const openCheckout = (plan: Plan) => {
    if (!user) {
      navigate(`/login?next=${encodeURIComponent('/plans')}`)
      return
    }

    setSelected(plan)
    setCheckout(null)
    setSuccess(false)
    setFormError(null)
  }

  if (isLoading) return <PageLoader />
  if (error || !plans) return <div className="mx-auto max-w-2xl px-4 py-16"><QueryError error={error} /></div>

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <header className="mx-auto max-w-2xl text-center">
        <p className="eyebrow">{t('nav.plans')}</p>
        <h1 className="mt-2 text-4xl sm:text-5xl">{t('plans.title')}</h1>
        <p className="mt-3 text-sm text-muted sm:text-base">{t('plans.sub')}</p>
      </header>

      {current?.is_active && (
        <div className="mx-auto mt-8 max-w-3xl">
          <Alert tone="success">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                {t('account.subscription.active')} · {current.plan?.name} ·{' '}
                {t('account.subscription.ends', { date: formatDate(current.current_period_end, locale) })}
              </span>
              <Link to="/account/subscription" className="font-semibold underline">
                {t('account.title')}
              </Link>
            </div>
          </Alert>
        </div>
      )}

      <div className="mt-8 flex justify-center">
        <div className="inline-flex rounded-full border border-line bg-white p-1">
          {(['XAF', 'USD', 'EUR'] as Currency[]).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setCurrency(option)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                currency === option ? 'bg-ink text-paper' : 'text-muted hover:text-ink'
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-8 grid gap-5 md:grid-cols-2">
        {plans.map((plan) => {
          const price = plan.prices[currency]
          const yearly = plan.interval === 'year'

          return (
            <div
              key={plan.id}
              className={`relative rounded-3xl border p-7 ${
                yearly ? 'border-gold-400 bg-gold-50/60' : 'border-line bg-white'
              }`}
            >
              {yearly && (
                <span className="absolute -top-2.5 left-7 rounded-full bg-gold-500 px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-wider text-ink">
                  {t('plans.save')}
                </span>
              )}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-2xl">{yearly ? t('plans.yearly') : t('plans.monthly')}</h2>
                  <p className="mt-1 text-xs text-muted">{plan.name}</p>
                </div>
                {current?.plan_id === plan.id && <Badge tone="green">{t('plans.current')}</Badge>}
              </div>

              <p className="mt-5 font-display text-4xl">
                {formatMoney(price, currency, locale)}
                <span className="ml-1 font-sans text-xs font-normal text-muted">
                  / {yearly ? t('plans.perYear') : t('plans.perMonth')}
                </span>
              </p>

              <ul className="mt-6 space-y-2.5 text-sm text-ink/80">
                {[t('plans.feature.one'), t('plans.feature.two'), t('plans.feature.three'), t('plans.feature.four')].map((line) => (
                  <li key={line} className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-forest-500" /> {line}
                  </li>
                ))}
              </ul>

              <button type="button" className={yearly ? 'btn-gold mt-7 w-full' : 'btn-primary mt-7 w-full'} onClick={() => openCheckout(plan)}>
                {current?.is_active ? t('account.subscription.renew') : t('plans.choose')}
              </button>
            </div>
          )
        })}
      </div>

      <p className="mt-6 text-center text-xs text-muted">{t('plans.guarantee')}</p>

      {params.get('book') && (
        <p className="mt-2 text-center text-xs text-muted">
          {t('book.included')} ·{' '}
          <Link to={user ? `/read/${params.get('book')}` : '/login'} className="link-underline">
            {t('book.startReading')}
          </Link>
        </p>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => {
          setSelected(null)
          setCheckout(null)
          setSuccess(false)
        }}
        title={success ? t('plans.success') : selected ? `${t('plans.choose')} — ${selected.name}` : ''}
      >
        {success ? (
          <div className="space-y-4 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-forest-50 text-forest-600">
              <ShieldCheck className="h-7 w-7" />
            </span>
            <p className="text-sm text-muted">{t('plans.success')}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <Link to="/catalogue" className="btn-primary">{t('nav.discover')}</Link>
              <Link to="/account/subscription" className="btn-secondary">{t('account.subscription.title')}</Link>
            </div>
          </div>
        ) : checkout ? (
          <div className="space-y-4">
            <Alert tone="info">
              <p className="font-semibold">{t('plans.sandbox.title')}</p>
              <p className="mt-1 text-xs leading-relaxed">{t('plans.sandbox.body')}</p>
            </Alert>

            <div className="rounded-xl border border-line bg-paper/60 p-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted">{t('common.amount')}</span>
                <span className="font-semibold">{formatMoney(checkout.payment.amount, checkout.payment.currency, locale)}</span>
              </div>
              <div className="mt-1 flex items-center justify-between text-xs text-muted">
                <span>{t('account.payments.reference')}</span>
                <span className="font-mono">{checkout.payment.reference}</span>
              </div>
            </div>

            {formError && <Alert tone="error">{formError}</Alert>}

            <div className="flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => setCheckout(null)}>
                {t('common.cancel')}
              </button>
              <button type="button" className="btn-primary" onClick={() => confirm.mutate()} disabled={confirm.isPending}>
                {confirm.isPending && <Spinner className="h-4 w-4" />}
                {t('plans.sandbox.confirm')}
              </button>
            </div>
          </div>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              start.mutate()
            }}
          >
            {formError && <Alert tone="error">{formError}</Alert>}

            <div className="rounded-xl bg-paper p-4">
              <div className="flex items-center justify-between text-sm">
                <span>{selected?.name}</span>
                <span className="font-semibold">{selected ? formatMoney(selected.prices[currency], currency, locale) : ''}</span>
              </div>
              <p className="mt-1 text-[0.65rem] text-muted">{currency}</p>
            </div>

            <div>
              <span className="label">{t('plans.method')}</span>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { value: 'mobile_money' as const, label: t('plans.method.momo'), icon: Smartphone },
                  { value: 'card' as const, label: t('plans.method.card'), icon: CreditCard },
                ].map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setMethod(option.value)}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm transition ${
                      method === option.value ? 'border-ink bg-ink text-paper' : 'border-line bg-white hover:border-ink/30'
                    }`}
                  >
                    <option.icon className="h-4 w-4" /> {option.label}
                  </button>
                ))}
              </div>
            </div>

            {method === 'mobile_money' && (
              <Field label={t('plans.phone')} hint={t('plans.phone.hint')} required>
                <input
                  className="input"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="6 77 12 34 56"
                  required
                />
              </Field>
            )}

            <p className="text-[0.65rem] leading-relaxed text-muted">{t('plans.sandbox.body')}</p>

            <button type="submit" className="btn-primary w-full" disabled={start.isPending || !selected}>
              {start.isPending && <Spinner className="h-4 w-4" />}
              {t('plans.checkout')}
            </button>
          </form>
        )}
      </Modal>
    </div>
  )
}
