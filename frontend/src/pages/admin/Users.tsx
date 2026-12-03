import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Badge, EmptyState, PageLoader, Pagination, QueryError, Spinner } from '../../components/ui'
import { useI18n } from '../../i18n'
import { api, ApiError } from '../../lib/api'
import { formatDate } from '../../lib/format'
import type { Paginated, User } from '../../lib/types'

export default function AdminUsers() {
  const { t, locale } = useI18n()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const { data, isLoading, error: queryError } = useQuery({
    queryKey: ['admin-users', search, role, status, page],
    queryFn: () =>
      api<Paginated<User>>(
        `/admin/users?page=${page}${search ? `&q=${encodeURIComponent(search)}` : ''}${role ? `&role=${role}` : ''}${
          status ? `&status=${status}` : ''
        }`,
      ),
  })

  const update = useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: Record<string, string> }) =>
      api(`/admin/users/${id}`, { method: 'PATCH', body: patch }),
    onSuccess: () => {
      setNotice(t('admin.users.updated'))
      setError(null)
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] })
    },
    onError: (err) => {
      setNotice(null)
      setError(err instanceof ApiError ? err.message : t('common.error'))
    },
  })

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-3xl">{t('admin.users.title')}</h1>
        <p className="mt-1 text-sm text-muted">{t('admin.users.sub')}</p>
      </header>

      {notice && <div className="mb-4"><Alert tone="success" onDismiss={() => setNotice(null)}>{notice}</Alert></div>}
      {error && <div className="mb-4"><Alert tone="error" onDismiss={() => setError(null)}>{error}</Alert></div>}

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
        <select className="input w-auto py-2 text-xs" value={role} onChange={(event) => setRole(event.target.value)}>
          <option value="">{t('common.all')} — {t('admin.users.role')}</option>
          <option value="reader">reader</option>
          <option value="author">author</option>
          <option value="admin">admin</option>
        </select>
        <select className="input w-auto py-2 text-xs" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">{t('common.all')} — {t('common.status')}</option>
          <option value="active">active</option>
          <option value="suspended">suspended</option>
        </select>
      </div>

      {isLoading ? (
        <PageLoader />
      ) : queryError ? (
        <QueryError error={queryError} />
      ) : !data || data.data.length === 0 ? (
        <EmptyState title={t('common.empty')} />
      ) : (
        <>
          <div className="table-wrap">
            <table className="w-full min-w-[760px]">
              <thead className="border-b border-line bg-paper/60">
                <tr>
                  <th className="th">{t('auth.name')}</th>
                  <th className="th">{t('auth.email')}</th>
                  <th className="th">{t('admin.users.role')}</th>
                  <th className="th">{t('common.status')}</th>
                  <th className="th">{t('admin.users.joined')}</th>
                  <th className="th text-right">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.data.map((user) => (
                  <tr key={user.id}>
                    <td className="td font-medium">{user.name}</td>
                    <td className="td text-xs">{user.email}</td>
                    <td className="td">
                      <select
                        className="rounded-lg border border-line bg-white px-2 py-1 text-xs"
                        value={user.role}
                        onChange={(event) => update.mutate({ id: user.id, patch: { role: event.target.value } })}
                      >
                        <option value="reader">reader</option>
                        <option value="author">author</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td className="td">
                      <Badge tone={user.status === 'active' ? 'green' : 'red'}>{user.status}</Badge>
                    </td>
                    <td className="td text-xs text-muted">{formatDate(user.created_at, locale)}</td>
                    <td className="td text-right">
                      <button
                        type="button"
                        className={`btn-sm ${user.status === 'active' ? 'btn-ghost text-red-700 hover:bg-red-50' : 'btn-secondary'}`}
                        onClick={() =>
                          update.mutate({
                            id: user.id,
                            patch: { status: user.status === 'active' ? 'suspended' : 'active' },
                          })
                        }
                        disabled={update.isPending}
                      >
                        {update.isPending && <Spinner className="h-3 w-3" />}
                        {user.status === 'active' ? t('admin.users.suspend') : t('admin.users.reactivate')}
                      </button>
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
