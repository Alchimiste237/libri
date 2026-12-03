import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Calculator } from 'lucide-react'
import { Alert, EmptyState, Field, PageLoader, QueryError, Spinner, StatCard, StatusBadge } from '../../components/ui'
import { useI18n } from '../../i18n'
import { api, ApiError } from '../../lib/api'
import { formatDate, formatDuration, formatMoney } from '../../lib/format'
import type { AuthorEarning, RevenuePool } from '../../lib/types'

interface EarningsResponse {
  pools: RevenuePool[]
  totals: { author_pool_xaf: number; eligible_xaf: number; qualified_hours: number }
  latest_earnings: AuthorEarning[]
}

export default function AdminEarnings() {
  const { t, locale } = useI18n()
  const queryClient = useQueryClient()
  const lastMonth = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1)
  const [period, setPeriod] = useState(
    `${lastMonth.getFullYear()}-${String(lastMonth.getMonth() + 1).padStart(2, '0')}`,
  )
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const { data, isLoading, error: queryError } = useQuery({
    queryKey: ['admin-earnings'],
    queryFn: () => api<EarningsResponse>('/admin/earnings'),
  })

  const calculate = useMutation({
    mutationFn: () => api('/admin/earnings/calculate', { method: 'POST', body: { period } }),
    onSuccess: () => {
      setNotice(t('admin.earnings.calculated'))
      setError(null)
      void queryClient.invalidateQueries({ queryKey: ['admin-earnings'] })
      void queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] })
    },
    onError: (err) => {
      setNotice(null)
      setError(err instanceof ApiError ? err.message : t('common.error'))
    },
  })

  if (isLoading) return <PageLoader />
  if (queryError || !data) return <QueryError error={queryError} />

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-3xl">{t('admin.earnings.title')}</h1>
        <p className="mt-1 text-sm text-muted">{t('admin.earnings.sub')}</p>
      </header>

      {notice && <div className="mb-4"><Alert tone="success" onDismiss={() => setNotice(null)}>{notice}</Alert></div>}
      {error && <div className="mb-4"><Alert tone="error" onDismiss={() => setError(null)}>{error}</Alert></div>}

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label={t('admin.earnings.pool')} value={formatMoney(data.totals.author_pool_xaf, 'XAF', locale)} tone="gold" />
        <StatCard label={t('admin.earnings.eligible')} value={formatMoney(data.totals.eligible_xaf, 'XAF', locale)} />
        <StatCard label={t('admin.earnings.seconds')} value={`${data.totals.qualified_hours.toLocaleString()} h`} />
      </div>

      <form
        className="card mt-6 flex flex-wrap items-end gap-3 p-4"
        onSubmit={(event) => {
          event.preventDefault()
          calculate.mutate()
        }}
      >
        <Field label={t('admin.earnings.period')} required>
          <input
            className="input"
            value={period}
            onChange={(event) => setPeriod(event.target.value)}
            placeholder="2026-10"
            pattern="[0-9]{4}-(0[1-9]|1[0-2])"
            required
          />
        </Field>
        <button type="submit" className="btn-primary" disabled={calculate.isPending}>
          {calculate.isPending ? <Spinner className="h-4 w-4" /> : <Calculator className="h-4 w-4" />}
          {t('admin.earnings.calculate')}
        </button>
        <p className="ml-auto max-w-sm text-[0.68rem] text-muted">{t('admin.earnings.note')}</p>
      </form>

      <section className="mt-6">
        <h2 className="mb-3 text-xl">{t('admin.earnings.title')}</h2>
        {data.pools.length === 0 ? (
          <EmptyState title={t('admin.earnings.empty')} />
        ) : (
          <div className="table-wrap">
            <table className="w-full min-w-[780px]">
              <thead className="border-b border-line bg-paper/60">
                <tr>
                  <th className="th">{t('common.period')}</th>
                  <th className="th">{t('admin.earnings.gross')}</th>
                  <th className="th">{t('admin.earnings.fees')}</th>
                  <th className="th">{t('admin.earnings.eligible')}</th>
                  <th className="th">{t('admin.earnings.pool')}</th>
                  <th className="th">{t('admin.earnings.seconds')}</th>
                  <th className="th">{t('common.status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.pools.map((pool) => (
                  <tr key={pool.id}>
                    <td className="td font-medium">{pool.period}</td>
                    <td className="td">{formatMoney(pool.gross_amount_xaf, 'XAF', locale)}</td>
                    <td className="td">{formatMoney(pool.fees_amount_xaf, 'XAF', locale)}</td>
                    <td className="td">{formatMoney(pool.eligible_amount_xaf, 'XAF', locale)}</td>
                    <td className="td font-semibold">{formatMoney(pool.author_pool_xaf, 'XAF', locale)}</td>
                    <td className="td">{formatDuration(pool.qualified_seconds, locale)}</td>
                    <td className="td">
                      <p><StatusBadge status={pool.status} /></p>
                      <p className="mt-1 text-[0.6rem] text-muted">{formatDate(pool.calculated_at, locale)}</p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mt-8">
        <h2 className="mb-3 text-xl">{t('admin.earnings.rows')}</h2>
        <div className="table-wrap">
          <table className="w-full min-w-[700px]">
            <thead className="border-b border-line bg-paper/60">
              <tr>
                <th className="th">{t('admin.earnings.author')}</th>
                <th className="th">{t('common.period')}</th>
                <th className="th">{t('admin.earnings.seconds')}</th>
                <th className="th">{t('author.earnings.share')}</th>
                <th className="th text-right">{t('admin.earnings.amount')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.latest_earnings.map((row) => (
                <tr key={row.id}>
                  <td className="td">{row.author?.name ?? `#${row.id}`}</td>
                  <td className="td">{row.period}</td>
                  <td className="td">{formatDuration(row.qualified_seconds, locale)}</td>
                  <td className="td">{row.share_percent.toFixed(2)}%</td>
                  <td className="td text-right font-semibold">{formatMoney(row.amount_xaf, 'XAF', locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
