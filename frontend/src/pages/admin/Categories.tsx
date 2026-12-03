import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { Alert, EmptyState, Field, Modal, PageLoader, QueryError, Spinner } from '../../components/ui'
import { useI18n } from '../../i18n'
import { api, ApiError } from '../../lib/api'
import type { Category } from '../../lib/types'

export default function AdminCategories() {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const [nameEn, setNameEn] = useState('')
  const [nameFr, setNameFr] = useState('')
  const [order, setOrder] = useState('0')
  const [editing, setEditing] = useState<Category | null>(null)
  const [editEn, setEditEn] = useState('')
  const [editFr, setEditFr] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const { data, isLoading, error: queryError } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: async () => (await api<{ data: Category[] }>('/admin/categories')).data,
  })

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-categories'] })
    void queryClient.invalidateQueries({ queryKey: ['categories'] })
    void queryClient.invalidateQueries({ queryKey: ['home'] })
  }

  const create = useMutation({
    mutationFn: () =>
      api('/admin/categories', {
        method: 'POST',
        body: { name_en: nameEn.trim(), name_fr: nameFr.trim(), sort_order: Number(order) || 0 },
      }),
    onSuccess: () => {
      setNameEn('')
      setNameFr('')
      setOrder('0')
      setNotice(t('admin.categories.created'))
      setError(null)
      invalidate()
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : t('common.error')),
  })

  const update = useMutation({
    mutationFn: () =>
      api(`/admin/categories/${editing?.id}`, {
        method: 'PATCH',
        body: { name_en: editEn.trim(), name_fr: editFr.trim() },
      }),
    onSuccess: () => {
      setEditing(null)
      setNotice(t('admin.categories.updated'))
      setError(null)
      invalidate()
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : t('common.error')),
  })

  const remove = useMutation({
    mutationFn: (id: number) => api(`/admin/categories/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setNotice(t('admin.categories.deleted'))
      setError(null)
      invalidate()
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : t('common.error')),
  })

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-3xl">{t('admin.categories.title')}</h1>
        <p className="mt-1 text-sm text-muted">{t('admin.categories.sub')}</p>
      </header>

      {notice && <div className="mb-4"><Alert tone="success" onDismiss={() => setNotice(null)}>{notice}</Alert></div>}
      {error && <div className="mb-4"><Alert tone="error" onDismiss={() => setError(null)}>{error}</Alert></div>}

      <form
        className="card mb-6 grid gap-3 p-4 sm:grid-cols-[1fr_1fr_90px_auto] sm:items-end"
        onSubmit={(event) => {
          event.preventDefault()
          create.mutate()
        }}
      >
        <Field label={t('admin.categories.nameEn')} required>
          <input className="input" value={nameEn} onChange={(event) => setNameEn(event.target.value)} required />
        </Field>
        <Field label={t('admin.categories.nameFr')} required>
          <input className="input" value={nameFr} onChange={(event) => setNameFr(event.target.value)} required />
        </Field>
        <Field label={t('admin.categories.order')}>
          <input type="number" min={0} className="input" value={order} onChange={(event) => setOrder(event.target.value)} />
        </Field>
        <button type="submit" className="btn-primary" disabled={create.isPending}>
          {create.isPending ? <Spinner className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {t('admin.categories.add')}
        </button>
      </form>

      {isLoading ? (
        <PageLoader />
      ) : queryError ? (
        <QueryError error={queryError} />
      ) : !data || data.length === 0 ? (
        <EmptyState title={t('common.empty')} />
      ) : (
        <div className="table-wrap">
          <table className="w-full min-w-[600px]">
            <thead className="border-b border-line bg-paper/60">
              <tr>
                <th className="th">{t('admin.categories.nameEn')}</th>
                <th className="th">{t('admin.categories.nameFr')}</th>
                <th className="th">{t('admin.categories.slug')}</th>
                <th className="th">{t('admin.layout.books')}</th>
                <th className="th text-right">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.map((category) => (
                <tr key={category.id}>
                  <td className="td font-medium">{category.name_en}</td>
                  <td className="td">{category.name_fr}</td>
                  <td className="td font-mono text-xs text-muted">{category.slug}</td>
                  <td className="td">{category.books_count ?? 0}</td>
                  <td className="td">
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        className="btn-ghost btn-sm"
                        onClick={() => {
                          setEditing(category)
                          setEditEn(category.name_en)
                          setEditFr(category.name_fr)
                        }}
                        aria-label={t('common.edit')}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        className="btn-ghost btn-sm text-red-700 hover:bg-red-50"
                        onClick={() => {
                          if (window.confirm(t('admin.categories.deleteConfirm'))) remove.mutate(category.id)
                        }}
                        aria-label={t('common.delete')}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={t('common.edit')}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setEditing(null)}>{t('common.cancel')}</button>
            <button type="button" className="btn-primary" onClick={() => update.mutate()} disabled={update.isPending}>
              {update.isPending && <Spinner className="h-4 w-4" />}
              {t('common.save')}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label={t('admin.categories.nameEn')} required>
            <input className="input" value={editEn} onChange={(event) => setEditEn(event.target.value)} />
          </Field>
          <Field label={t('admin.categories.nameFr')} required>
            <input className="input" value={editFr} onChange={(event) => setEditFr(event.target.value)} />
          </Field>
        </div>
      </Modal>
    </div>
  )
}
