import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Eye, History, RotateCcw, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  Controller,
  useForm,
  useWatch,
  type Control,
  type FieldErrors,
  type FieldValues,
  type UseFormRegister,
} from 'react-hook-form'
import { Link, useBlocker, useLocation, useNavigate, useParams } from 'react-router'
import { api, ApiError } from '@/lib/api'
import { can, type AdminUser } from '../auth/useAdmin'
import { Alert, Button, Card, CardHeader, ConfirmDialog, StatusBadge } from '../ui/AdminUi'
import { fmtDateTime } from '../ui/format'
import { inputCls } from '../ui/styles'
import {
  CollectionChecklist,
  CollectionSelect,
  FaqsField,
  FeaturesField,
  FieldError,
  FieldLabel,
  Help,
  IconField,
  MediaField,
  RelationField,
  StringListField,
  TagsField,
} from './fields'
import { AiMenu } from '../ai/AiAssist'
import { RichTextEditor } from './RichTextEditor'
import { SCHEMAS, slugify, type ContentKey, type FieldDef } from './schemas'
import { ProductGalleryPanel } from './ProductGallery'

type Values = Record<string, unknown>

/** Reads a nested RHF error message like errors.name.en.message */
function errorAt(errors: FieldErrors, path: string): string | undefined {
  let node: unknown = errors
  for (const part of path.split('.')) node = (node as Record<string, unknown> | undefined)?.[part]
  return (node as { message?: string } | undefined)?.message
}

const LIST_KINDS = ['list', 'features', 'faqs', 'tags', 'relation', 'pickMany']

function emptyValues(fields: FieldDef[]): Values {
  const v: Values = {
    slug: '',
    status: 'draft',
    published_at: '',
    sort_order: 0,
    seo_title: { en: '' },
    seo_description: { en: '' },
    noindex: false,
    og_image_id: null,
    canonical_url: '',
  }
  for (const f of fields) {
    const empty = LIST_KINDS.includes(f.kind)
      ? []
      : f.kind === 'checkbox'
        ? false
        : f.kind === 'media' || f.kind === 'icon' || f.kind === 'pick'
          ? null
          : f.kind === 'number'
            ? ''
            : f.kind === 'select'
              ? (f.options?.[0]?.value ?? '')
              : ''
    v[f.name] = f.translatable ? { en: empty } : empty
  }
  return v
}

/** Server data → form values (English editing; other languages are kept untouched on the server). */
function toForm(data: Values, fields: FieldDef[]): Values {
  const v = emptyValues(fields)
  for (const key of Object.keys(v)) {
    const raw = data[key]
    const def = fields.find((f) => f.name === key)
    const translatable = def?.translatable || key === 'seo_title' || key === 'seo_description'
    if (translatable) {
      const en = (raw as Record<string, unknown> | undefined)?.en
      v[key] = { en: en ?? (v[key] as Values).en }
    } else if (raw !== undefined && raw !== null) {
      v[key] =
        key === 'published_at' && typeof raw === 'string'
          ? raw.slice(0, 16)
          : key === 'closing_date' && typeof raw === 'string'
            ? raw.slice(0, 10)
            : raw
    }
  }
  v.slug = data.slug ?? ''
  return v
}

function Section({ title, children, subtitle }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader title={title} subtitle={subtitle} />
      <div className="space-y-5 p-5">{children}</div>
    </Card>
  )
}

function FieldInput({
  field,
  register,
  control,
  errors,
  previews,
  setPreview,
  setText,
}: {
  field: FieldDef
  register: UseFormRegister<FieldValues>
  control: Control<FieldValues>
  errors: FieldErrors
  previews: Record<string, string | null>
  setPreview: (name: string, url: string | null) => void
  setText?: (path: string, value: string) => void
}) {
  const path = field.translatable ? `${field.name}.en` : field.name
  const id = `f-${field.name}`
  const error = errorAt(errors, path) ?? errorAt(errors, field.name)
  const watched = useWatch({ control, name: path }) as unknown
  const count = typeof watched === 'string' ? watched.length : undefined

  let input: ReactNode
  switch (field.kind) {
    case 'text':
    case 'url':
      input = (
        <input
          id={id}
          type={field.kind === 'url' ? 'url' : 'text'}
          aria-invalid={!!error}
          className={inputCls}
          maxLength={field.max ? field.max + 20 : undefined}
          placeholder={field.kind === 'url' ? 'https://' : undefined}
          {...register(path)}
        />
      )
      break
    case 'textarea':
      input = (
        <textarea id={id} rows={field.rows ?? 3} aria-invalid={!!error} className={inputCls} {...register(path)} />
      )
      break
    case 'number':
      input = <input id={id} type="number" min={0} aria-invalid={!!error} className={inputCls} {...register(path)} />
      break
    case 'date':
      input = <input id={id} type="date" aria-invalid={!!error} className={inputCls} {...register(path)} />
      break
    case 'checkbox':
      return (
        <label className="flex items-start gap-2.5 text-sm">
          <input type="checkbox" className="mt-0.5 size-4 accent-teal-600" {...register(path)} />
          <span>
            <span className="font-semibold text-navy-800">{field.label}</span>
            {field.help && <span className="block text-xs text-muted">{field.help}</span>}
          </span>
        </label>
      )
    case 'select':
      input = (
        <select id={id} className={inputCls} {...register(path)}>
          {field.options?.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )
      break
    case 'rich':
      input = (
        <Controller
          control={control}
          name={path}
          render={({ field: f }) => (
            <RichTextEditor id={id} label={field.label} value={(f.value as string) ?? ''} onChange={f.onChange} />
          )}
        />
      )
      break
    case 'list':
      input = (
        <Controller
          control={control}
          name={path}
          render={({ field: f }) => (
            <StringListField label={field.label} value={f.value as string[]} onChange={f.onChange} />
          )}
        />
      )
      break
    case 'features':
      input = (
        <Controller
          control={control}
          name={path}
          render={({ field: f }) => <FeaturesField value={f.value as never} onChange={f.onChange} />}
        />
      )
      break
    case 'faqs':
      input = (
        <Controller
          control={control}
          name={path}
          render={({ field: f }) => <FaqsField value={f.value as never} onChange={f.onChange} />}
        />
      )
      break
    case 'tags':
      input = (
        <Controller
          control={control}
          name={path}
          render={({ field: f }) => <TagsField id={id} value={f.value as string[]} onChange={f.onChange} />}
        />
      )
      break
    case 'icon':
      input = (
        <Controller
          control={control}
          name={path}
          render={({ field: f }) => <IconField id={id} value={f.value as string | null} onChange={f.onChange} />}
        />
      )
      break
    case 'media':
      input = (
        <Controller
          control={control}
          name={path}
          render={({ field: f }) => (
            <MediaField
              label={field.label}
              value={f.value as number | null}
              preview={previews[field.name] ?? null}
              onChange={(mediaId, url) => {
                f.onChange(mediaId)
                setPreview(field.name, url)
              }}
            />
          )}
        />
      )
      break
    case 'pick':
      input = (
        <Controller
          control={control}
          name={path}
          render={({ field: f }) => (
            <CollectionSelect
              id={id}
              collection={field.collection!}
              value={(f.value as number | null) ?? null}
              onChange={f.onChange}
            />
          )}
        />
      )
      break
    case 'pickMany':
      input = (
        <Controller
          control={control}
          name={path}
          render={({ field: f }) => (
            <CollectionChecklist
              collection={field.collection!}
              label={field.label}
              value={f.value as number[]}
              onChange={f.onChange}
            />
          )}
        />
      )
      break
    case 'relation':
      input = (
        <Controller
          control={control}
          name={path}
          render={({ field: f }) => (
            <RelationField
              type={field.relation!}
              label={field.label}
              value={f.value as number[]}
              onChange={f.onChange}
            />
          )}
        />
      )
      break
  }

  return (
    <div>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <FieldLabel
            htmlFor={id}
            label={field.label}
            required={field.required}
            count={count}
            max={field.kind === 'text' || field.kind === 'textarea' ? field.max : undefined}
          />
        </div>
        {(field.kind === 'text' || field.kind === 'textarea') && field.translatable && setText && (
          <AiMenu text={typeof watched === 'string' ? watched : ''} onResult={(t) => setText(path, t)} />
        )}
      </div>
      {input}
      <Help text={field.help} />
      <FieldError message={error} />
    </div>
  )
}

export function ContentEditor({ user }: { user: AdminUser }) {
  const { type, id } = useParams() as { type: ContentKey; id?: string }
  const schema = SCHEMAS[type]
  const isNew = !id
  const qc = useQueryClient()
  const navigate = useNavigate()
  const allFields = useMemo(
    () => [
      ...schema.main,
      ...schema.side,
      ...schema.relations,
      { name: 'og_image_id', label: 'Social share image', kind: 'media' } as FieldDef,
    ],
    [schema],
  )
  const canPublish = can(user, 'content.publish')

  const [previewOverrides, setPreviewOverrides] = useState<Record<string, string | null>>({})
  const location = useLocation()
  // A message carried over from the previous screen (e.g. after creating a new item).
  const [saved, setSaved] = useState<string | null>((location.state as { saved?: string } | null)?.saved ?? null)
  const [formError, setFormError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [showRevisions, setShowRevisions] = useState(false)
  const [slugTouched, setSlugTouched] = useState(!isNew)

  const itemKey = ['admin', 'content', type, 'item', id]
  const { data: item, isPending } = useQuery({
    queryKey: itemKey,
    queryFn: () => api.get<{ data: Values }>(`/admin/content/${type}/${id}`).then((r) => r.data),
    enabled: !isNew,
  })

  // The form follows the server copy of the item (loaded, saved or restored).
  const serverValues = useMemo(() => (item ? toForm(item, allFields) : undefined), [item, allFields])
  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    setError,
    getValues,
    subscribe,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<FieldValues>({
    defaultValues: emptyValues(allFields),
    values: serverValues,
  })

  const previews = useMemo(() => {
    const p: Record<string, string | null> = {}
    for (const f of allFields.filter((x) => x.kind === 'media'))
      p[f.name] = (item?.[f.name.replace('_id', '_preview')] as string | null) ?? null
    return { ...p, ...previewOverrides }
  }, [item, allFields, previewOverrides])

  /** Store the server's copy; the form and previews update from it. */
  const applyServer = (data: Values) => {
    qc.setQueryData(['admin', 'content', type, 'item', String(data.id)], data)
    setPreviewOverrides({})
  }

  // Auto-generate the web address from the title for new items (until edited by hand).
  const title = useWatch({ control, name: `${schema.titleField}.en` }) as string
  useEffect(() => {
    const titlePath = `${schema.titleField}.en`
    return subscribe({
      name: titlePath,
      formState: { values: true },
      callback: ({ values }) => {
        if (!isNew || slugTouched) return
        const v = (values[schema.titleField] as { en?: string } | undefined)?.en ?? ''
        setValue('slug', slugify(v), { shouldDirty: false })
      },
    })
  }, [subscribe, isNew, setValue, schema.titleField, slugTouched])

  // Warn before leaving with unsaved changes.
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isDirty && !isSubmitting && currentLocation.pathname !== nextLocation.pathname,
  )
  useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) e.preventDefault()
    }
    window.addEventListener('beforeunload', onUnload)
    return () => window.removeEventListener('beforeunload', onUnload)
  }, [isDirty])

  const save = useMutation({
    mutationFn: (values: Values) => {
      const body: Values = {
        ...values,
        published_at: values.published_at || null,
        sort_order: Number(values.sort_order) || 0,
      }
      for (const f of allFields)
        if (f.kind === 'number') body[f.name] = values[f.name] === '' ? null : Number(values[f.name])
      for (const f of allFields) if (f.kind === 'date' && values[f.name] === '') body[f.name] = null
      return isNew
        ? api.post<{ data: Values }>(`/admin/content/${type}`, body)
        : api.put<{ data: Values }>(`/admin/content/${type}/${id}`, body)
    },
  })

  const submit = (status?: string) =>
    handleSubmit(async (values) => {
      setFormError(null)
      setSaved(null)
      try {
        const res = await save.mutateAsync(status ? { ...values, status } : values)
        applyServer(res.data)
        void qc.invalidateQueries({ queryKey: ['admin', 'content', type] })
        void qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] })
        const message =
          res.data.status === 'published'
            ? 'Published — the website is updated.'
            : res.data.status === 'review'
              ? 'Sent for approval — people who can publish have been emailed.'
              : 'Saved as draft.'
        setSaved(message)
        if (isNew) navigate(`/admin/content/${type}/${res.data.id}`, { replace: true, state: { saved: message } })
      } catch (e) {
        if (e instanceof ApiError && e.status === 422) {
          for (const [path, msgs] of Object.entries(e.errors)) setError(path, { type: 'server', message: msgs[0] })
          setFormError(e.errors.status?.[0] ?? 'Please fix the highlighted fields.')
        } else if (e instanceof ApiError && e.status === 403) {
          setFormError(e.message || 'You do not have permission to do this.')
        } else {
          setFormError('Could not save. Check your connection and try again.')
        }
      }
    })()

  const [sendingBack, setSendingBack] = useState(false)
  const [now] = useState(() => Date.now())
  const [backNote, setBackNote] = useState('')
  const sendBack = useMutation({
    mutationFn: () => api.post<{ data: Values }>(`/admin/content/${type}/${id}/send-back`, { note: backNote }).then((r) => r.data),
    onSuccess: (data) => {
      applyServer(data)
      setSendingBack(false)
      setBackNote('')
      setSaved('Sent back to draft — the author was emailed.')
      void qc.invalidateQueries({ queryKey: ['admin', 'approvals'] })
    },
  })

  const remove = useMutation({
    mutationFn: () => api.delete(`/admin/content/${type}/${id}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'content', type] })
      reset(getValues())
      navigate(`/admin/content/${type}`)
    },
  })

  const revisions = useQuery({
    queryKey: ['admin', 'content', type, 'revisions', id],
    queryFn: () =>
      api
        .get<{
          data: { id: number; user: string | null; title: string | null; status: string | null; created_at: string }[]
        }>(`/admin/content/${type}/${id}/revisions`)
        .then((r) => r.data),
    enabled: !isNew && showRevisions,
  })
  const restoreRevision = useMutation({
    mutationFn: (rev: number) =>
      api.post<{ data: Values }>(`/admin/content/${type}/${id}/revisions/${rev}/restore`).then((r) => r.data),
    onSuccess: (data) => {
      applyServer(data)
      setSaved('Earlier version restored.')
      void revisions.refetch()
    },
  })

  if (!schema) return <Alert>Unknown content type.</Alert>
  if (!isNew && isPending) return <p className="text-muted">Loading…</p>

  const status = (item?.status as string) ?? 'draft'
  const publicUrl = item?.public_url as string | undefined
  const fieldProps = {
    register,
    control,
    errors,
    previews,
    setPreview: (n: string, u: string | null) => setPreviewOverrides((p) => ({ ...p, [n]: u })),
    setText: (path: string, value: string) => setValue(path, value, { shouldDirty: true }),
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
      noValidate
    >
      <Link
        to={`/admin/content/${type}`}
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> {schema.label}
      </Link>

      <div className="sticky top-16 z-20 -mx-4 mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="flex items-center gap-3">
          <h1 className="font-display text-xl font-bold text-navy-800">
            {isNew ? `New ${schema.singular}` : (title as string) || 'Untitled'}
          </h1>
          {!isNew && <StatusBadge status={status === 'published' && item?.published_at && new Date(item.published_at as string).getTime() > now ? 'scheduled' : status} />}
          {isDirty && <span className="text-xs font-medium text-warning">Unsaved changes</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          {publicUrl && status === 'published' && (
            <a
              href={publicUrl}
              target="_blank"
              rel="noopener"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2.5 text-sm font-semibold text-navy-800 hover:bg-white"
            >
              <Eye className="size-4" aria-hidden="true" /> View
            </a>
          )}
          <Button
            variant="secondary"
            type="button"
            loading={isSubmitting && save.variables?.status === 'draft'}
            onClick={() => void submit(status === 'published' ? undefined : 'draft')}
          >
            {status === 'published' ? 'Save changes' : 'Save draft'}
          </Button>
          {status !== 'published' && canPublish && (
            <Button type="button" loading={isSubmitting} onClick={() => void submit('published')}>
              {status === 'review' ? 'Approve and publish' : 'Publish'}
            </Button>
          )}
          {status === 'review' && canPublish && !isNew && (
            <Button type="button" variant="secondary" loading={sendBack.isPending} onClick={() => setSendingBack(true)}>
              Send back
            </Button>
          )}
          {!canPublish && status !== 'published' && status !== 'review' && (
            <Button type="button" loading={isSubmitting} onClick={() => void submit('review')}>
              Send for approval
            </Button>
          )}
        </div>
      </div>

      <div className="mb-6 space-y-3" aria-live="polite">
        {formError && <Alert>{formError}</Alert>}
        {saved && <Alert tone="success">{saved}</Alert>}
        {!canPublish && status !== 'review' && (
          <Alert tone="info">You can save drafts. When it is ready, press “Send for approval” — a manager publishes it.</Alert>
        )}
        {status === 'review' && (
          <Alert tone="info">{canPublish ? 'This is waiting for your approval. Check it, then publish it or send it back with a note.' : 'Waiting for approval. You will get an email when it is published or sent back.'}</Alert>
        )}
      </div>

      {sendingBack && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-navy-950/50 p-4" role="presentation" onClick={() => setSendingBack(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby="send-back-title" onClick={(e) => e.stopPropagation()} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-lift">
            <h2 id="send-back-title" className="font-display text-lg font-bold text-navy-800">Send back to the author</h2>
            <label htmlFor="send-back-note" className="block text-sm font-semibold text-navy-800">What should be changed? (emailed to them)</label>
            <textarea id="send-back-note" rows={3} maxLength={1000} value={backNote} onChange={(e) => setBackNote(e.target.value)} className={inputCls} />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setSendingBack(false)}>Cancel</Button>
              <Button type="button" loading={sendBack.isPending} onClick={() => sendBack.mutate()}>Send back</Button>
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
        <div className="space-y-6">
          <Section title="Content" subtitle="English. Sinhala and Tamil versions are added in Website → Translations.">
            {schema.main.map((f) => (
              <FieldInput key={f.name} field={f} {...fieldProps} />
            ))}
          </Section>

          {type === 'products' && !isNew && <ProductGalleryPanel productId={Number(id)} />}

          {schema.relations.length > 0 && (
            <Section title="Connections" subtitle="Related items are linked on the website (published ones only).">
              <div className="grid gap-6 md:grid-cols-3">
                {schema.relations.map((f) => (
                  <FieldInput key={f.name} field={f} {...fieldProps} />
                ))}
              </div>
            </Section>
          )}

          <Section title="Search engines & sharing" subtitle="Optional. Leave empty to use the title and summary.">
            <FieldInput
              field={{ name: 'seo_title', label: 'SEO title', kind: 'text', translatable: true, max: 70 }}
              {...fieldProps}
            />
            <FieldInput
              field={{
                name: 'seo_description',
                label: 'SEO description',
                kind: 'textarea',
                translatable: true,
                max: 170,
                rows: 2,
              }}
              {...fieldProps}
            />
            <div className="grid gap-5 md:grid-cols-2">
              <FieldInput field={{ name: 'og_image_id', label: 'Social share image', kind: 'media' }} {...fieldProps} />
              <div className="space-y-5">
                <FieldInput
                  field={{
                    name: 'canonical_url',
                    label: 'Canonical URL',
                    kind: 'url',
                    help: 'Only if this content also exists elsewhere.',
                  }}
                  {...fieldProps}
                />
                <FieldInput
                  field={{ name: 'noindex', label: 'Hide from search engines', kind: 'checkbox' }}
                  {...fieldProps}
                />
              </div>
            </div>
          </Section>
        </div>

        <div className="space-y-6">
          <Section title="Publishing">
            <div>
              <FieldLabel htmlFor="f-slug" label="Web address" required />
              <div className="flex items-center rounded-lg border border-line bg-white text-sm focus-within:border-teal-600">
                <span className="pl-3 text-muted">{schema.publicPath}/</span>
                <input
                  id="f-slug"
                  aria-invalid={!!errors.slug}
                  className="min-w-0 flex-1 rounded-r-lg py-2.5 pr-3 focus:outline-none"
                  {...register('slug', { onChange: () => setSlugTouched(true) })}
                />
              </div>
              <Help
                text={
                  !isNew && status === 'published'
                    ? 'Changing it creates an automatic redirect from the old address.'
                    : 'Lowercase letters, numbers and hyphens.'
                }
              />
              <FieldError message={errorAt(errors, 'slug')} />
            </div>
            <div>
              <FieldLabel htmlFor="f-status" label="Status" />
              <select id="f-status" className={inputCls} {...register('status')}>
                <option value="draft">Draft</option>
                <option value="review">Waiting for approval</option>
                {canPublish && <option value="published">Published</option>}
                <option value="archived">Archived</option>
              </select>
            </div>
            <div>
              <FieldLabel htmlFor="f-published_at" label="Publish date" />
              <input id="f-published_at" type="datetime-local" className={inputCls} {...register('published_at')} />
              <Help text="A future date schedules publishing automatically." />
            </div>
            <div>
              <FieldLabel htmlFor="f-sort_order" label="Order" />
              <input id="f-sort_order" type="number" min={0} className={inputCls} {...register('sort_order')} />
              <Help text="Lower numbers appear first." />
            </div>
          </Section>

          {schema.side.length > 0 && (
            <Section title="Details">
              {schema.side.map((f) => (
                <FieldInput key={f.name} field={f} {...fieldProps} />
              ))}
            </Section>
          )}

          {!isNew && (
            <Card>
              <button
                type="button"
                onClick={() => setShowRevisions((v) => !v)}
                aria-expanded={showRevisions}
                className="flex w-full items-center gap-2 px-5 py-4 text-left font-semibold text-navy-800"
              >
                <History className="size-4" aria-hidden="true" /> Version history
              </button>
              {showRevisions && (
                <ul className="divide-y divide-line border-t border-line">
                  {revisions.data?.length === 0 && (
                    <li className="px-5 py-3 text-sm text-muted">No earlier versions yet.</li>
                  )}
                  {revisions.data?.map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-2 px-5 py-3 text-sm">
                      <span>
                        <span className="block text-ink">{fmtDateTime(r.created_at)}</span>
                        <span className="text-xs text-muted">
                          {r.user ?? 'Unknown'} · {r.status}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => restoreRevision.mutate(r.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"
                      >
                        <RotateCcw className="size-3.5" aria-hidden="true" /> Restore
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          {!isNew && (
            <Button variant="ghost" className="w-full text-danger" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="size-4" aria-hidden="true" /> Move to trash
            </Button>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Move to trash?"
        message="It will disappear from the website. You can restore it from the Trash tab."
        confirmLabel="Move to trash"
        loading={remove.isPending}
        onConfirm={() => remove.mutate()}
        onCancel={() => setConfirmDelete(false)}
      />
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="Leave without saving?"
        message="You have unsaved changes. They will be lost."
        confirmLabel="Leave page"
        onConfirm={() => blocker.proceed?.()}
        onCancel={() => blocker.reset?.()}
      />
    </form>
  )
}
