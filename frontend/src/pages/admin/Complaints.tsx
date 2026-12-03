import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, EmptyState, Field, Modal, PageLoader, QueryError, Spinner, StatusBadge } from '../../components/ui'
import { useI18n } from '../../i18n'
import { api, ApiError } from '../../lib/api'
import { formatDate } from '../../lib/format'

interface Complaint {
  id: number
  reporter_name: string
  reporter_email: string
  claim: string
  status: 'open' | 'reviewing' | 'resolved' | 'dismissed'
  resolution_notes: string | null
  resolved_at: string | null
  created_at: string
  book: { id: number; slug: string; title: string } | null
}

export default function AdminComplaints() {
  const { t, locale } = useI18n()
  const queryClient = useQueryClient()
  const [status, setStatus] = useState('')
  const [editing, setEditing] = useState<Complaint | null>(null)
  const [nextStatus, setNextStatus] = useState<'open' | 'reviewing' | 'resolved' | 'dismissed'>('reviewing')
  const [notes, setNotes] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const { data, isLoading, error: queryError } = useQuery({
    queryKey: ['admin-complaints', status],
    queryFn: () => api<{ complaints: { data: Complaint[] } }>(`/admin/complaints${status ? `?status=${status}` : ''}`),
  })

  const update = useMutation({
    mutationFn: () =>
      api(`/admin/complaints/${editing?.id}`, {
        method: 'PATCH',
        body: { status: nextStatus, resolution_notes: notes.trim() || null },
      }),
    onSuccess: () => {
      setEditing(null)
      setNotice(t('admin.complaints.updated'))
      setError(null)
      void queryClient.invalidateQueries({ queryKey: ['admin-complaints'] })
      void queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] })
    },
    onError: (err) => {
      setNotice(null)
      setError(err instanceof ApiError ? err.message : t('common.error'))
    },
  })

  const complaints = data?.complaints.data ?? []

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-3xl">{t('admin.complaints.title')}</h1>
        <p className="mt-1 text-sm text-muted">{t('admin.complaints.sub')}</p>
      </header>

      {notice && <div className="mb-4"><Alert tone="success" onDismiss={() => setNotice(null)}>{notice}</Alert></div>}
      {error && <div className="mb-4"><Alert tone="error" onDismiss={() => setError(null)}>{error}</Alert></div>}

      <div className="mb-4">
        <select className="input w-auto py-2 text-xs" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">{t('common.all')} — {t('common.status')}</option>
          {['open', 'reviewing', 'resolved', 'dismissed'].map((value) => (
            <option key={value} value={value}>{t(`status.${value}`)}</option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <PageLoader />
      ) : queryError ? (
        <QueryError error={queryError} />
      ) : complaints.length === 0 ? (
        <EmptyState title={t('admin.complaints.empty')} />
      ) : (
        <div className="space-y-3">
          {complaints.map((complaint) => (
            <article key={complaint.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg">CP-{complaint.id}</h2>
                    <StatusBadge status={complaint.status} />
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {complaint.reporter_name} · {complaint.reporter_email} · {formatDate(complaint.created_at, locale)}
                  </p>
                  {complaint.book && (
                    <Link to={`/books/${complaint.book.slug}`} className="mt-1 inline-block text-xs font-medium text-gold-600 hover:text-ink">
                      {complaint.book.title}
                    </Link>
                  )}
                </div>
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  onClick={() => {
                    setEditing(complaint)
                    setNextStatus(complaint.status === 'open' ? 'reviewing' : complaint.status)
                    setNotes(complaint.resolution_notes ?? '')
                  }}
                >
                  {t('admin.complaints.update')}
                </button>
              </div>

              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink/80">{complaint.claim}</p>

              {complaint.resolution_notes && (
                <div className="mt-3 rounded-lg bg-paper p-3 text-xs text-muted">
                  <strong>{t('admin.complaints.notes')}:</strong> {complaint.resolution_notes}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={t('admin.complaints.update')}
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
          <Field label={t('common.status')}>
            <select className="input" value={nextStatus} onChange={(event) => setNextStatus(event.target.value as typeof nextStatus)}>
              {['open', 'reviewing', 'resolved', 'dismissed'].map((value) => (
                <option key={value} value={value}>{t(`status.${value}`)}</option>
              ))}
            </select>
          </Field>
          <Field label={t('admin.complaints.notes')}>
            <textarea className="input min-h-28 resize-y" value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={3000} />
          </Field>
        </div>
      </Modal>
    </div>
  )
}
