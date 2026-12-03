import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { EmptyState, PageLoader, Pagination, QueryError, StatCard, StatusBadge } from '../../components/ui'
import { useI18n } from '../../i18n'
import { api } from '../../lib/api'
import { formatDate, formatMoney } from '../../lib/format'
import type { Paginated, Payment } from '../../lib/types'

interface PaymentsResponse {
  payments: Paginated<Payment>
  totals: { succeeded_count: number; net_xaf: number; this_month_net_xaf: number }
}

export default function AdminPayments() {
  const { t, locale } = useI18n()
  const [status, setStatus] = useState('')
  const [method, setMethod] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  const { data, isLoading, error } = useQuery({
    queryKey: ['admin-payments', status, method, search, page],
    queryFn: () =>
      api<PaymentsResponse>(
        `/admin/payments?page=${page}${status ? `&status=${status}` : ''}${method ? `&method=${method}` : ''}${
          search ? `&q=${encodeURIComponent(search)}` : ''
        }`,
      ),
  })

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-3xl">{t('admin.payments.title')}</h1>
        <p className="mt-1 text-sm text-muted">{t('admin.payments.sub')}</p>
      </header>

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <StatCard label={t('admin.payments.net')} value={formatMoney(data?.totals.net_xaf ?? 0, 'XAF', locale)} tone="green" />
        <StatCard label={t('admin.payments.month')} value={formatMoney(data?.totals.this_month_net_xaf ?? 0, 'XAF', locale)} tone="gold" />
        <StatCard label={t('admin.payments.count')} value={data?.totals.succeeded_count ?? 0} />
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <input
          className="input max-w-xs py-2 text-xs"
          placeholder={t('admin.filters.search')}
          value={search}
          onChange={(event) => {
            setSearch(event.target.value)
            setPage(1)
          }}
        />
        <select className="input w-auto py-2 text-xs" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }}>
          <option value="">{t('common.all')} — {t('common.status')}</option>
          {['succeeded', 'pending', 'processing', 'failed', 'refunded'].map((value) => (
            <option key={value} value={value}>{t(`status.${value}`)}</option>
          ))}
        </select>
        <select className="input w-auto py-2 text-xs" value={method} onChange={(event) => { setMethod(event.target.value); setPage(1) }}>
          <option value="">{t('common.all')} — {t('admin.payments.method')}</option>
          <option value="mobile_money">{t('plans.method.momo')}</option>
          <option value="card">{t('plans.method.card')}</option>
        </select>
      </div>

      {isLoading ? (
        <PageLoader />
      ) : error || !data ? (
        <QueryError error={error} />
      ) : data.payments.data.length === 0 ? (
        <EmptyState title={t('account.payments.empty')} />
      ) : (
        <>
          <div className="table-wrap">
            <table className="w-full min-w-[820px]">
              <thead className="border-b border-line bg-paper/60">
                <tr>
                  <th className="th">{t('admin.payments.reference')}</th>
                  <th className="th">{t('admin.payments.user')}</th>
                  <th className="th">{t('common.date')}</th>
                  <th className="th">{t('admin.payments.method')}</th>
                  <th className="th">{t('common.status')}</th>
                  <th className="th text-right">{t('common.amount')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.payments.data.map((payment) => (
                  <tr key={payment.id}>
                    <td className="td font-mono text-xs">{payment.reference}</td>
                    <td className="td">
                      <p className="font-medium">{payment.user?.name}</p>
                      <p className="text-[0.65rem] text-muted">{payment.user?.email}</p>
                    </td>
                    <td className="td text-xs">{formatDate(payment.paid_at ?? payment.created_at, locale)}</td>
                    <td className="td capitalize">{payment.method.replace('_', ' ')}</td>
                    <td className="td"><StatusBadge status={payment.status} /></td>
                    <td className="td text-right font-semibold">{formatMoney(payment.amount, payment.currency, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={data.payments.meta} onPage={setPage} />
        </>
      )}
    </div>
  )
}
