import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Banknote } from 'lucide-react'
import { Alert, EmptyState, Field, PageLoader, Pagination, QueryError, Spinner, StatusBadge } from '../../components/ui'
import { useI18n } from '../../i18n'
import { api, ApiError } from '../../lib/api'
import { formatDate, formatMoney } from '../../lib/format'
import type { Paginated, Payout } from '../../lib/types'

export default function AdminPayouts() {
  const { t, locale } = useI18n()
  const queryClient = useQueryClient()
  const now = new Date()
  const currentPeriod = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  const [period, setPeriod] = useState(currentPeriod)
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const { data, isLoading, error: queryError } = useQuery({
    queryKey: ['admin-payouts', status, page],
    queryFn: () => api<Paginated<Payout>>(`/admin/payouts?page=${page}${status ? `&status=${status}` : ''}`),
  })

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-payouts'] })
    void queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] })
    void queryClient.invalidateQueries({ queryKey: ['admin-earnings'] })
  }

  const run = useMutation({
    mutationFn: () => api<{ created: Payout[]; skipped: unknown[] }>('/admin/payouts/run', { method: 'POST', body: { period } }),
    onSuccess: (result) => {
      setNotice(t('admin.payouts.created', { count: result.created.length }))
      setError(null)
      invalidate()
    },
    onError: (err) => {
      setNotice(null)
      setError(err instanceof ApiError ? err.message : t('common.error'))
    },
  })

  const update = useMutation({
    mutationFn: ({ id, next }: { id: number; next: 'processing' | 'paid' | 'failed' }) =>
      api(`/admin/payouts/${id}`, { method: 'PATCH', body: { status: next } }),
    onSuccess: () => {
      setNotice(t('admin.payouts.updated'))
      setError(null)
      invalidate()
    },
    onError: (err) => {
      setNotice(null)
      setError(err instanceof ApiError ? err.message : t('common.error'))
    },
  })

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-3xl">{t('admin.payouts.title')}</h1>
        <p className="mt-1 text-sm text-muted">{t('admin.payouts.sub')}</p>
      </header>

      {notice && <div className="mb-4"><Alert tone="success" onDismiss={() => setNotice(null)}>{notice}</Alert></div>}
      {error && <div className="mb-4"><Alert tone="error" onDismiss={() => setError(null)}>{error}</Alert></div>}

      <form
        className="card mb-6 flex flex-wrap items-end gap-3 p-4"
        onSubmit={(event) => {
          event.preventDefault()
          run.mutate()
        }}
      >
        <Field label={t('admin.earnings.period')} required>
          <input
            className="input"
            value={period}
            onChange={(event) => setPeriod(event.target.value)}
            placeholder="2026-11"
            pattern="[0-9]{4}-(0[1-9]|1[0-2])"
            required
          />
        </Field>
        <button type="submit" className="btn-primary" disabled={run.isPending}>
          {run.isPending ? <Spinner className="h-4 w-4" /> : <Banknote className="h-4 w-4" />}
          {t('admin.payouts.run')}
        </button>
        <p className="ml-auto max-w-sm text-[0.68rem] text-muted">{t('admin.payouts.runHint')}</p>
      </form>

      <div className="mb-4">
        <select className="input w-auto py-2 text-xs" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }}>
          <option value="">{t('common.all')} — {t('common.status')}</option>
          {['pending', 'processing', 'paid', 'failed'].map((value) => (
            <option key={value} value={value}>{t(`status.${value}`)}</option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <PageLoader />
      ) : queryError || !data ? (
        <QueryError error={queryError} />
      ) : data.data.length === 0 ? (
        <EmptyState title={t('admin.payouts.none')} />
      ) : (
        <>
          <div className="table-wrap">
            <table className="w-full min-w-[900px]">
              <thead className="border-b border-line bg-paper/60">
                <tr>
                  <th className="th">{t('common.period')}</th>
                  <th className="th">{t('admin.payouts.author')}</th>
                  <th className="th">{t('admin.payouts.destination')}</th>
                  <th className="th">{t('common.status')}</th>
                  <th className="th">{t('common.date')}</th>
                  <th className="th text-right">{t('common.amount')}</th>
                  <th className="th text-right">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.data.map((payout) => (
                  <tr key={payout.id}>
                    <td className="td font-medium">{payout.period}</td>
                    <td className="td">
                      <p>{payout.author?.name ?? '—'}</p>
                      <p className="text-[0.65rem] text-muted">{payout.author?.email}</p>
                    </td>
                    <td className="td text-xs">
                      <p className="capitalize">{payout.method?.replace('_', ' ')}</p>
                      <p className="text-muted">{payout.provider} {payout.destination ? `· ${payout.destination}` : ''}</p>
                    </td>
                    <td className="td"><StatusBadge status={payout.status} /></td>
                    <td className="td text-xs">{formatDate(payout.paid_at ?? payout.created_at, locale)}</td>
                    <td className="td text-right font-semibold">{formatMoney(payout.amount_xaf, 'XAF', locale)}</td>
                    <td className="td">
                      <div className="flex justify-end gap-1">
                        {payout.status === 'pending' && (
                          <button type="button" className="btn-secondary btn-sm" onClick={() => update.mutate({ id: payout.id, next: 'processing' })}>
                            {t('admin.payouts.markProcessing')}
                          </button>
                        )}
                        {['pending', 'processing'].includes(payout.status) && (
                          <button type="button" className="btn-primary btn-sm" onClick={() => update.mutate({ id: payout.id, next: 'paid' })}>
                            {t('admin.payouts.markPaid')}
                          </button>
                        )}
                        {['pending', 'processing'].includes(payout.status) && (
                          <button type="button" className="btn-ghost btn-sm text-red-700 hover:bg-red-50" onClick={() => update.mutate({ id: payout.id, next: 'failed' })}>
                            {t('admin.payouts.markFailed')}
                          </button>
                        )}
                      </div>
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
