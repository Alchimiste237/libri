import { useQuery } from '@tanstack/react-query'
import { Info, Wallet } from 'lucide-react'
import { EmptyState, PageLoader, QueryError, StatCard, StatusBadge } from '../../components/ui'
import { useI18n } from '../../i18n'
import { api } from '../../lib/api'
import { formatDate, formatDuration, formatMoney } from '../../lib/format'
import { useMeta } from '../../lib/hooks'
import type { AuthorEarning, Paginated, Payout } from '../../lib/types'

interface EarningsResponse {
  summary: {
    total_earned_xaf: number
    available_xaf: number
    paid_xaf: number
    pending_payouts_xaf: number
  }
  earnings: Paginated<AuthorEarning>
  payouts: Payout[]
}

export default function AuthorEarnings() {
  const { t, locale } = useI18n()
  const { data: meta } = useMeta()

  const { data, isLoading, error } = useQuery({
    queryKey: ['author-earnings'],
    queryFn: () => api<EarningsResponse>('/author/earnings'),
  })

  if (isLoading) return <PageLoader />
  if (error || !data) return <QueryError error={error} />

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-3xl">{t('author.earnings.title')}</h1>
        <p className="mt-1 text-sm text-muted">{t('author.earnings.sub')}</p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t('author.earnings.available')} value={formatMoney(data.summary.available_xaf, 'XAF', locale)} tone="green" />
        <StatCard label={t('author.earnings.total')} value={formatMoney(data.summary.total_earned_xaf, 'XAF', locale)} />
        <StatCard label={t('author.earnings.pending')} value={formatMoney(data.summary.pending_payouts_xaf, 'XAF', locale)} />
        <StatCard label={t('author.earnings.paid')} value={formatMoney(data.summary.paid_xaf, 'XAF', locale)} />
      </div>

      <div className="mt-6 rounded-2xl border border-gold-200 bg-gold-50/60 p-5">
        <p className="inline-flex items-center gap-2 font-display text-lg">
          <Info className="h-4 w-4 text-gold-600" /> {t('author.earnings.how')}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-ink/75">
          {t('author.earnings.howBody', { amount: formatMoney(meta?.min_payout_xaf ?? 10000, 'XAF', locale) })}
        </p>
        <p className="mt-2 text-xs text-muted">
          {t('plans.feature.one')} · {t('author.profile.payout.sub')}
        </p>
      </div>

      <section className="mt-8">
        <h2 className="mb-3 text-xl">{t('author.earnings.periods')}</h2>

        {data.earnings.data.length === 0 ? (
          <EmptyState icon={<Wallet className="h-7 w-7" />} title={t('author.earnings.empty')} />
        ) : (
          <div className="table-wrap">
            <table className="w-full min-w-[720px]">
              <thead className="border-b border-line bg-paper/60">
                <tr>
                  <th className="th">{t('common.period')}</th>
                  <th className="th">{t('author.earnings.seconds')}</th>
                  <th className="th">{t('author.earnings.share')}</th>
                  <th className="th">{t('author.earnings.pool')}</th>
                  <th className="th">{t('author.earnings.yourShare')}</th>
                  <th className="th">{t('common.status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.earnings.data.map((row) => (
                  <tr key={row.id}>
                    <td className="td font-medium">{row.period}</td>
                    <td className="td">{formatDuration(row.qualified_seconds, locale)}</td>
                    <td className="td">{row.share_percent.toFixed(2)}%</td>
                    <td className="td">{formatMoney(row.pool_amount_xaf, 'XAF', locale)}</td>
                    <td className="td font-semibold">{formatMoney(row.amount_xaf, 'XAF', locale)}</td>
                    <td className="td"><StatusBadge status={row.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mt-8">
        <h2 className="mb-3 text-xl">{t('author.earnings.payouts')}</h2>

        {data.payouts.length === 0 ? (
          <EmptyState title={t('author.earnings.payoutsEmpty')} />
        ) : (
          <div className="table-wrap">
            <table className="w-full min-w-[720px]">
              <thead className="border-b border-line bg-paper/60">
                <tr>
                  <th className="th">{t('common.period')}</th>
                  <th className="th">{t('common.date')}</th>
                  <th className="th">{t('author.earnings.method')}</th>
                  <th className="th">{t('author.earnings.destination')}</th>
                  <th className="th">{t('common.status')}</th>
                  <th className="th text-right">{t('common.amount')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.payouts.map((payout) => (
                  <tr key={payout.id}>
                    <td className="td font-medium">{payout.period}</td>
                    <td className="td">{formatDate(payout.paid_at ?? payout.created_at, locale)}</td>
                    <td className="td capitalize">{payout.method?.replace('_', ' ') ?? '—'}</td>
                    <td className="td">{payout.provider ?? '—'} {payout.destination ? `· ${payout.destination}` : ''}</td>
                    <td className="td"><StatusBadge status={payout.status} /></td>
                    <td className="td text-right font-semibold">{formatMoney(payout.amount_xaf, 'XAF', locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
