import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { EmptyState, PageLoader, Pagination, QueryError, StatusBadge } from '../../components/ui'
import { useI18n } from '../../i18n'
import { api } from '../../lib/api'
import { formatDate, formatMoney } from '../../lib/format'
import type { Paginated, Subscription } from '../../lib/types'

export default function AdminSubscriptions() {
  const { t, locale } = useI18n()
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  const { data, isLoading, error } = useQuery({
    queryKey: ['admin-subscriptions', status, search, page],
    queryFn: () =>
      api<Paginated<Subscription>>(
        `/admin/subscriptions?page=${page}${status ? `&status=${status}` : ''}${search ? `&q=${encodeURIComponent(search)}` : ''}`,
      ),
  })

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-3xl">{t('admin.subscriptions.title')}</h1>
        <p className="mt-1 text-sm text-muted">{t('admin.subscriptions.sub')}</p>
      </header>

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
          {['active', 'cancelled', 'expired', 'pending', 'past_due'].map((value) => (
            <option key={value} value={value}>{t(`status.${value}`)}</option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <PageLoader />
      ) : error || !data ? (
        <QueryError error={error} />
      ) : data.data.length === 0 ? (
        <EmptyState title={t('common.empty')} />
      ) : (
        <>
          <div className="table-wrap">
            <table className="w-full min-w-[820px]">
              <thead className="border-b border-line bg-paper/60">
                <tr>
                  <th className="th">{t('admin.subscriptions.customer')}</th>
                  <th className="th">{t('admin.subscriptions.plan')}</th>
                  <th className="th">{t('admin.subscriptions.period')}</th>
                  <th className="th">{t('common.status')}</th>
                  <th className="th">{t('common.amount')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.data.map((subscription) => (
                  <tr key={subscription.id}>
                    <td className="td">
                      <p className="font-medium">{subscription.user?.name ?? '—'}</p>
                      <p className="text-[0.65rem] text-muted">{subscription.user?.email}</p>
                    </td>
                    <td className="td">{subscription.plan?.name}</td>
                    <td className="td text-xs">
                      {formatDate(subscription.current_period_start, locale)} →{' '}
                      {formatDate(subscription.current_period_end, locale)}
                    </td>
                    <td className="td"><StatusBadge status={subscription.status} /></td>
                    <td className="td">
                      {formatMoney(subscription.amount, subscription.currency, locale)}
                      <span className="ml-1 text-[0.65rem] text-muted">{subscription.currency}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={data.meta} onPage={setPage} />
        </>
      )}
    </div>
  )
}
