import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, FileText, ImagePlus, UploadCloud } from 'lucide-react'
import { Alert, Field, PageLoader, Spinner } from '../../components/ui'
import { useI18n } from '../../i18n'
import { api, ApiError } from '../../lib/api'
import { useCategories } from '../../lib/hooks'
import type { Book } from '../../lib/types'

export default function AuthorBookForm() {
  const { slug } = useParams()
  const editing = Boolean(slug)
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { data: categories } = useCategories()

  const { data: existing, isLoading } = useQuery({
    queryKey: ['author-book', slug],
    queryFn: () => api<{ data: Book }>(`/author/books/${slug}`),
    enabled: editing,
  })

  const book = existing?.data
  const locked = editing && book && book.status !== 'draft' && book.status !== 'rejected'

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [language, setLanguage] = useState<'en' | 'fr'>(locale === 'fr' ? 'fr' : 'en')
  const [isbn, setIsbn] = useState('')
  const [publishedOn, setPublishedOn] = useState('')
  const [previewChapters, setPreviewChapters] = useState('1')
  const [copyright, setCopyright] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [cover, setCover] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({})

  useEffect(() => {
    if (!book) return

    setTitle(book.title)
    setDescription(book.description)
    setCategoryId(book.category ? String(book.category.id) : '')
    setLanguage(book.language)
    setIsbn(book.isbn ?? '')
    setPublishedOn(book.published_on ?? '')
    setPreviewChapters(String(book.preview_chapters))
    setCopyright(Boolean(book.copyright_declared))
  }, [book])

  const coverPreview = useMemo(() => (cover ? URL.createObjectURL(cover) : book?.cover_url ?? null), [cover, book?.cover_url])

  useEffect(() => {
    return () => {
      if (cover) URL.revokeObjectURL(coverPreview ?? '')
    }
  }, [cover, coverPreview])

  const save = useMutation({
    mutationFn: async () => {
      const form = new FormData()
      form.append('title', title.trim())
      form.append('description', description.trim())
      form.append('language', language)
      form.append('preview_chapters', previewChapters)
      form.append('copyright_declared', copyright ? '1' : '0')

      form.append('category_id', categoryId)
      form.append('isbn', isbn.trim())
      form.append('published_on', publishedOn)
      if (file) form.append('file', file)
      if (cover) form.append('cover', cover)

      return api<{ data: Book }>(editing ? `/author/books/${slug}` : '/author/books', {
        method: 'POST',
        form,
      })
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['author-books'] })
      void queryClient.invalidateQueries({ queryKey: ['author-dashboard'] })
      navigate('/author/books')
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        setError(err.message)
        setFieldErrors(err.errors)
      } else {
        setError(t('common.error'))
      }
      window.scrollTo({ top: 0, behavior: 'smooth' })
    },
  })

  if (editing && isLoading) return <PageLoader />
  if (editing && !book) return <Alert tone="error">{t('common.error')}</Alert>

  return (
    <div className="max-w-3xl">
      <Link to="/author/books" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> {t('author.layout.books')}
      </Link>

      <h1 className="mt-4 text-3xl">{editing ? t('author.books.editTitle') : t('author.books.uploadTitle')}</h1>
      <p className="mt-1 text-sm text-muted">{t('author.books.form.file.hint')}</p>

      {locked && (
        <div className="mt-5">
          <Alert tone="warning">
            {book?.status === 'pending' ? t('author.books.pendingNote') : t('author.books.publishedNote')}
          </Alert>
        </div>
      )}

      <form
        className="mt-6 space-y-5"
        onSubmit={(event) => {
          event.preventDefault()
          setError(null)
          setFieldErrors({})
          save.mutate()
        }}
      >
        {error && <Alert tone="error">{error}</Alert>}

        <div className="card space-y-4 p-6">
          <Field label={t('author.books.form.title')} error={fieldErrors.title?.[0]} required>
            <input className="input" value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={200} />
          </Field>

          <Field label={t('author.books.form.description')} error={fieldErrors.description?.[0]} required>
            <textarea
              className="input min-h-32 resize-y"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              required
              maxLength={10000}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('author.books.form.category')} error={fieldErrors.category_id?.[0]}>
              <select className="input" value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
                <option value="">{t('common.none')}</option>
                {categories?.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label={t('author.books.form.language')}>
              <select className="input" value={language} onChange={(event) => setLanguage(event.target.value === 'fr' ? 'fr' : 'en')}>
                <option value="en">English</option>
                <option value="fr">Français</option>
              </select>
            </Field>

            <Field label={t('author.books.form.isbn')} error={fieldErrors.isbn?.[0]}>
              <input className="input" value={isbn} onChange={(event) => setIsbn(event.target.value)} maxLength={32} />
            </Field>

            <Field label={t('author.books.form.date')} error={fieldErrors.published_on?.[0]}>
              <input type="date" className="input" value={publishedOn} onChange={(event) => setPublishedOn(event.target.value)} />
            </Field>

            <Field label={t('author.books.form.preview')} hint={t('author.books.form.preview.hint')}>
              <select className="input" value={previewChapters} onChange={(event) => setPreviewChapters(event.target.value)}>
                {[1, 2, 3, 4, 5].map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </div>

        <div className="card space-y-4 p-6">
          <h2 className="text-lg">{editing ? t('author.books.form.file.replace') : t('author.books.form.file')}</h2>

          <div className="rounded-xl border border-dashed border-line bg-paper/50 p-4">
            <div className="flex items-start gap-3">
              <UploadCloud className="mt-0.5 h-5 w-5 text-gold-600" />
              <div className="flex-1">
                <input
                  type="file"
                  accept=".pdf,.epub,application/pdf,application/epub+zip"
                  required={!editing}
                  onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                  className="block w-full text-xs file:mr-3 file:rounded-full file:border-0 file:bg-ink file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-paper"
                />
                {file && (
                  <p className="mt-2 inline-flex items-center gap-1 text-xs text-muted">
                    <FileText className="h-3.5 w-3.5" /> {file.name} · {(file.size / 1024 / 1024).toFixed(1)} MB
                  </p>
                )}
                {book?.file_format && !file && (
                  <p className="mt-2 text-xs text-muted">
                    {book.file_format.toUpperCase()} · {book.page_count} {t('common.chapters')}
                  </p>
                )}
                <p className="mt-2 text-[0.68rem] text-muted">{t('author.books.form.file.hint')}</p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-dashed border-line bg-paper/50 p-4">
            <div className="flex gap-3">
              <ImagePlus className="mt-0.5 h-5 w-5 text-gold-600" />
              <div className="flex-1">
                <p className="label">{t('author.books.form.cover')}</p>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => setCover(event.target.files?.[0] ?? null)}
                  className="block w-full text-xs file:mr-3 file:rounded-full file:border-0 file:bg-ink file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-paper"
                />
                <p className="mt-2 text-[0.68rem] text-muted">{t('author.books.form.cover.hint')}</p>
                {coverPreview && (
                  <img src={coverPreview} alt="Cover preview" className="mt-3 h-32 w-20 rounded-md object-cover shadow-sm" />
                )}
              </div>
            </div>
          </div>

          <label className="flex items-start gap-2.5 rounded-xl bg-gold-50/70 p-4 text-xs leading-relaxed text-ink/80">
            <input
              type="checkbox"
              checked={copyright}
              onChange={(event) => setCopyright(event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-line accent-gold-600"
            />
            <span>{t('author.books.form.rights')}</span>
          </label>
          {fieldErrors.copyright_declared?.[0] && <p className="text-xs text-red-600">{fieldErrors.copyright_declared[0]}</p>}
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <Link to="/author/books" className="btn-secondary">{t('common.cancel')}</Link>
          <button type="submit" className="btn-primary" disabled={save.isPending || Boolean(locked)}>
            {save.isPending && <Spinner className="h-4 w-4" />}
            {save.isPending ? t('author.books.form.uploading') : editing ? t('author.books.form.save') : t('author.books.form.saveDraft')}
          </button>
        </div>
      </form>
    </div>
  )
}
