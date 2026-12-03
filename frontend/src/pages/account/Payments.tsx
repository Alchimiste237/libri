import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { EmptyState, PageLoader, Pagination, QueryError, StatusBadge } from '../../components/ui'
import { useI18n } from '../../i18n'
import { api } from '../../lib/api'
import { formatDate, formatMoney } from '../../lib/format'
import type { Paginated, Payment } from '../../lib/types'

export default function Payments() {
  const { t, locale } = useI18n()
  const [page, setPage] = useState(1)

  const { data, isLoading, error } = useQuery({
    queryKey: ['payments', page],
    queryFn: () => api<Paginated<Payment>>(`/payments?page=${page}`),
  })

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-3xl">{t('account.payments.title')}</h1>
      </header>

      {isLoading ? (
        <PageLoader />
      ) : error ? (
        <QueryError error={error} />
      ) : data && data.data.length > 0 ? (
        <>
          <div className="table-wrap">
            <table className="w-full min-w-[640px]">
              <thead className="border-b border-line bg-paper/60">
                <tr>
                  <th className="th">{t('account.payments.reference')}</th>
                  <th className="th">{t('common.date')}</th>
                  <th className="th">{t('account.subscription.title')}</th>
                  <th className="th">{t('common.status')}</th>
                  <th className="th text-right">{t('common.amount')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.data.map((payment) => (
                  <tr key={payment.id}>
                    <td className="td font-mono text-xs">{payment.reference}</td>
                    <td className="td">{formatDate(payment.paid_at ?? payment.created_at, locale)}</td>
                    <td className="td">{payment.plan?.name ?? '—'}</td>
                    <td className="td"><StatusBadge status={payment.status} /></td>
                    <td className="td text-right font-semibold">
                      {formatMoney(payment.amount, payment.currency, locale)}
                      <span className="ml-1 text-[0.65rem] font-normal text-muted">{payment.currency}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={data.meta} onPage={setPage} />
        </>
      ) : (
        <EmptyState title={t('account.payments.empty')} />
      )}
    </div>
  )
}
