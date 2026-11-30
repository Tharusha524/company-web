import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Plus, Trash2, UserRound, XCircle } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { useParams } from 'react-router'
import { api, ApiError } from '@/lib/api'
import { can, type AdminUser } from '../auth/useAdmin'
import { FieldLabel, Help, MediaField } from '../content/fields'
import { slugify } from '../content/schemas'
import { Alert, Button, Card, ConfirmDialog, EmptyRow, PageTitle, StatusBadge, Tabs } from '../ui/AdminUi'
import { inputCls } from '../ui/styles'
import { COLLECTIONS, type CField, type CollectionKey, type CollectionSchema } from './schemas'

type Row = Record<string, unknown> & { id: number }

const titleOf = (schema: CollectionSchema, row: Row) => {
  const v = row[schema.titleField]
  return schema.translatableTitle ? ((v as { en?: string } | undefined)?.en ?? '') : String(v ?? '')
}

function initial(schema: CollectionSchema, row?: Row): Record<string, unknown> {
  const v: Record<string, unknown> = {}
  for (const f of schema.fields) {
    const raw = row?.[f.name]
    if (f.translatable) v[f.name] = { en: (raw as { en?: string } | undefined)?.en ?? '' }
    else if (f.kind === 'checkbox') v[f.name] = raw ?? f.default ?? (f.name === 'is_active')
    else if (f.kind === 'links') v[f.name] = raw ?? []
    else if (f.kind === 'select') v[f.name] = String(raw ?? f.options?.[0]?.value ?? '')
    else v[f.name] = raw ?? (f.kind === 'number' ? 0 : f.kind === 'media' ? null : '')
  }
  return v
}

/** Choose one product (for pricing plans). */
function ProductSelect({ id, value, onChange }: { id: string; value: number | ''; onChange: (v: unknown) => void }) {
  const { data = [] } = useQuery({
    queryKey: ['admin', 'content', 'products', 'options'],
    queryFn: () => api.get<{ data: { id: number; title: string }[] }>('/admin/content/products?per_page=100').then((r) => r.data),
  })
  return (
    <select id={id} value={String(value ?? '')} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : '')} className={inputCls}>
      <option value="">Choose a product…</option>
      {data.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
    </select>
  )
}

function FieldControl({ field, value, onChange, preview, onPreview, error }: { field: CField; value: unknown; onChange: (v: unknown) => void; preview?: string | null; onPreview: (u: string | null) => void; error?: string }) {
  const id = useId()
  const text = field.translatable ? ((value as { en?: string })?.en ?? '') : String(value ?? '')
  const setText = (t: string) => onChange(field.translatable ? { en: t } : t)

  if (field.kind === 'checkbox') {
    return (
      <label className="flex items-start gap-2.5 text-sm">
        <input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-4 accent-teal-600" />
        <span><span className="font-semibold text-navy-800">{field.label}</span>{field.help && <span className="block text-xs text-muted">{field.help}</span>}{error && <span className="block text-xs text-danger">{error}</span>}</span>
      </label>
    )
  }

  let control
  switch (field.kind) {
    case 'textarea':
      control = <textarea id={id} rows={4} value={text} onChange={(e) => setText(e.target.value)} aria-invalid={!!error} className={inputCls} />
      break
    case 'media':
      control = <MediaField label={field.label} value={(value as number | null) ?? null} preview={preview ?? null} onChange={(mid, url) => { onChange(mid); onPreview(url) }} />
      break
    case 'number':
      control = <input id={id} type="number" min={0} value={String(value ?? 0)} onChange={(e) => onChange(Number(e.target.value))} className={inputCls} />
      break
    case 'product':
      control = <ProductSelect id={id} value={value as number | ''} onChange={onChange} />
      break
    case 'select':
      control = (
        <select id={id} value={String(value)} onChange={(e) => onChange(e.target.value)} className={inputCls}>
          {field.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      )
      break
    case 'links': {
      const links = (value as { label: string; url: string }[]) ?? []
      control = (
        <div className="space-y-2">
          {links.map((l, i) => (
            <div key={i} className="flex gap-2">
              <input aria-label="Profile name" placeholder="LinkedIn" value={l.label} onChange={(e) => onChange(links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} className={`${inputCls} w-32 flex-none`} />
              <input aria-label="Profile link" placeholder="https://" value={l.url} onChange={(e) => onChange(links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} className={inputCls} />
              <button type="button" aria-label="Remove profile" onClick={() => onChange(links.filter((_, j) => j !== i))} className="grid size-11 shrink-0 place-items-center rounded-lg text-danger hover:bg-danger/10"><Trash2 className="size-4" /></button>
            </div>
          ))}
          <button type="button" onClick={() => onChange([...links, { label: '', url: 'https://' }])} className="inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:underline"><Plus className="size-4" aria-hidden="true" /> Add profile</button>
        </div>
      )
      break
    }
    default:
      control = <input id={id} type={field.kind === 'url' ? 'url' : 'text'} value={text} onChange={(e) => setText(e.target.value)} aria-invalid={!!error} className={inputCls} />
  }

  return (
    <div>
      <FieldLabel htmlFor={id} label={field.label} required={field.required} count={field.max ? text.length : undefined} max={field.max} />
      {control}
      <Help text={field.help} />
      {error && <p className="mt-1.5 text-sm text-danger">{error}</p>}
    </div>
  )
}

function EditDialog({ schema, row, onClose, onSaved }: { schema: CollectionSchema; row: Row | null; onClose: () => void; onSaved: (msg: string) => void }) {
  const [values, setValues] = useState(() => initial(schema, row ?? undefined))
  const [previews, setPreviews] = useState<Record<string, string | null>>({ photo_id: (row?.photo_preview as string) ?? null, logo_id: (row?.logo_preview as string) ?? null })
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const [slugTouched, setSlugTouched] = useState(!!row)

  const save = useMutation({
    mutationFn: () => (row ? api.put(`/admin/collections/${schema.key}/${row.id}`, values) : api.post(`/admin/collections/${schema.key}`, values)),
    onSuccess: () => onSaved(row ? 'Saved.' : `${schema.singular[0]?.toUpperCase()}${schema.singular.slice(1)} added.`),
    onError: (e) => setErrors(e instanceof ApiError ? e.errors : { _: ['Could not save.'] }),
  })

  const set = (name: string, v: unknown) =>
    setValues((prev) => {
      const next = { ...prev, [name]: v }
      const slugField = schema.fields.find((f) => f.kind === 'slug')
      if (slugField && !slugTouched && slugField.slugFrom === name) next[slugField.name] = slugify((v as { en?: string })?.en ?? String(v))
      if (slugField?.name === name) setSlugTouched(true)
      return next
    })
  const err = (name: string) => Object.entries(errors).find(([k]) => k === name || k.startsWith(`${name}.`))?.[1]?.[0]

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setErrors({})
    save.mutate()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-navy-950/50 p-4 sm:p-8" role="presentation" onClick={onClose}>
      <form role="dialog" aria-modal="true" aria-label={row ? `Edit ${schema.singular}` : `New ${schema.singular}`} onSubmit={submit} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.key === 'Escape' && onClose()} className="w-full max-w-xl space-y-5 rounded-2xl bg-white p-6 shadow-lift">
        <h2 className="font-display text-lg font-bold text-navy-800">{row ? `Edit ${schema.singular}` : `New ${schema.singular}`}</h2>
        {errors._ && <Alert>{errors._[0]}</Alert>}
        {Object.keys(errors).length > 0 && !errors._ && <Alert>Please fix the highlighted fields.</Alert>}
        {schema.fields.map((f) => (
          <FieldControl key={f.name} field={f} value={values[f.name]} onChange={(v) => set(f.name, v)} preview={previews[f.name]} onPreview={(u) => setPreviews((p) => ({ ...p, [f.name]: u }))} error={err(f.name)} />
        ))}
        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={save.isPending}>Save</Button>
        </div>
      </form>
    </div>
  )
}

/** List + edit dialog for one simple collection. */
export function CollectionManager({ type, user, embedded = false }: { type: CollectionKey; user: AdminUser; embedded?: boolean }) {
  const schema = COLLECTIONS[type]
  const qc = useQueryClient()
  const key = ['admin', 'collections', type]
  const { data, isPending, isError } = useQuery({ queryKey: key, queryFn: () => api.get<{ data: Row[] }>(`/admin/collections/${type}`).then((r) => r.data) })
  const [editing, setEditing] = useState<Row | null | 'new'>(null)
  const [deleting, setDeleting] = useState<Row | null>(null)
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const refresh = () => void qc.invalidateQueries({ queryKey: key })

  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/admin/collections/${type}/${id}`),
    onSuccess: () => { setDeleting(null); refresh(); setMessage({ tone: 'success', text: 'Deleted.' }) },
  })
  const review = useMutation({
    mutationFn: ({ id, decision }: { id: number; decision: 'approve' | 'reject' }) => api.post(`/admin/testimonials/${id}/${decision}`),
    onSuccess: (_d, v) => { refresh(); setMessage({ tone: 'success', text: v.decision === 'approve' ? 'Approved. Tick “Show on website” to display it.' : 'Rejected.' }) },
    onError: (e) => setMessage({ tone: 'error', text: e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : 'Could not update.' }),
  })
  const canApprove = can(user, 'testimonials.approve')

  const header = (
    <PageTitle
      title={schema.title}
      subtitle={schema.subtitle}
      actions={<Button disabled={!data} onClick={() => { setMessage(null); setEditing('new') }}><Plus className="size-4" aria-hidden="true" /> Add {schema.singular}</Button>}
    />
  )

  return (
    <>
      {embedded ? <div className="mb-4 flex justify-end"><Button disabled={!data} onClick={() => setEditing('new')}><Plus className="size-4" aria-hidden="true" /> Add {schema.singular}</Button></div> : header}
      {message && <div className="mb-4"><Alert tone={message.tone}>{message.text}</Alert></div>}

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface text-left text-xs tracking-wider text-muted uppercase">
              <tr>
                <th scope="col" className="px-5 py-3">{type === 'redirects' ? 'From → to' : 'Name'}</th>
                <th scope="col" className="px-5 py-3">Status</th>
                <th scope="col" className="px-5 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {isPending && <EmptyRow colSpan={3}>Loading…</EmptyRow>}
              {isError && <EmptyRow colSpan={3}>Could not load. Please refresh.</EmptyRow>}
              {data?.length === 0 && <EmptyRow colSpan={3}>Nothing here yet.</EmptyRow>}
              {data?.map((row) => (
                <tr key={row.id} className="hover:bg-surface">
                  <td className="px-5 py-3">
                    <button type="button" onClick={() => setEditing(row)} className="flex items-center gap-3 text-left">
                      {(row.photo_preview || row.logo_preview) ? (
                        <img src={(row.photo_preview ?? row.logo_preview) as string} alt="" className="size-10 rounded-lg bg-surface object-cover" />
                      ) : (type === 'team' || type === 'testimonials') ? (
                        <span className="grid size-10 place-items-center rounded-lg bg-surface text-muted"><UserRound className="size-5" aria-hidden="true" /></span>
                      ) : null}
                      <span>
                        <span className="font-semibold text-navy-800 hover:text-teal-700">{type === 'redirects' ? `${row.from_path} → ${row.to_path}` : titleOf(schema, row)}</span>
                        {type === 'testimonials' && <span className="block max-w-md truncate text-xs text-muted">“{(row.quote as { en?: string })?.en}”</span>}
                        {type === 'team' && <span className="block text-xs text-muted">{(row.role as { en?: string })?.en}</span>}
                        {type === 'redirects' && <span className="block text-xs text-muted">{String(row.status_code)} · {String(row.hits ?? 0)} visits{row.is_automatic ? ' · automatic' : ''}</span>}
                        {'slug' in row && type !== 'redirects' && <span className="block text-xs text-muted">{String(row.slug)}</span>}
                      </span>
                    </button>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {type === 'testimonials' && <StatusBadge status={String(row.approval_status)} />}
                      {'is_visible' in row && (row.is_visible ? <StatusBadge status="published" /> : <span className="text-xs text-muted">Hidden</span>)}
                      {'is_active' in row && (row.is_active ? <span className="text-xs text-success">Active</span> : <span className="text-xs text-muted">Off</span>)}
                      {type === 'clients' && !row.display_permission && <span className="text-xs text-warning">No permission</span>}
                    </div>
                  </td>
                  <td className="px-5 py-3 text-right whitespace-nowrap">
                    {type === 'testimonials' && canApprove && row.approval_status !== 'approved' && (
                      <button type="button" onClick={() => review.mutate({ id: row.id, decision: 'approve' })} className="mr-3 inline-flex items-center gap-1 text-xs font-semibold text-success hover:underline"><CheckCircle2 className="size-4" aria-hidden="true" /> Approve</button>
                    )}
                    {type === 'testimonials' && canApprove && row.approval_status !== 'rejected' && (
                      <button type="button" onClick={() => review.mutate({ id: row.id, decision: 'reject' })} className="mr-3 inline-flex items-center gap-1 text-xs font-semibold text-muted hover:underline"><XCircle className="size-4" aria-hidden="true" /> Reject</button>
                    )}
                    <button type="button" aria-label={`Delete ${titleOf(schema, row) || 'item'}`} onClick={() => setDeleting(row)} className="inline-flex text-muted hover:text-danger"><Trash2 className="size-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {editing && (
        <EditDialog
          key={editing === 'new' ? 'new' : editing.id}
          schema={schema}
          row={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(msg) => { setEditing(null); refresh(); setMessage({ tone: 'success', text: msg }) }}
        />
      )}
      <ConfirmDialog open={!!deleting} title={`Delete this ${schema.singular}?`} message="This cannot be undone." loading={remove.isPending} onConfirm={() => deleting && remove.mutate(deleting.id)} onCancel={() => setDeleting(null)} />
    </>
  )
}

export function CollectionPage({ user }: { user: AdminUser }) {
  const { type } = useParams() as { type: CollectionKey }
  if (!COLLECTIONS[type]) return <Alert>Unknown list.</Alert>
  return <CollectionManager key={type} type={type} user={user} />
}

const CATEGORY_TABS: { value: CollectionKey; label: string; permission: string }[] = [
  { value: 'product-categories', label: 'Products', permission: 'products.manage' },
  { value: 'service-categories', label: 'Services', permission: 'services.manage' },
  { value: 'project-categories', label: 'Projects', permission: 'projects.manage' },
  { value: 'post-categories', label: 'Articles', permission: 'posts.manage' },
  { value: 'tags', label: 'Article tags', permission: 'posts.manage' },
]

export function CategoriesPage({ user }: { user: AdminUser }) {
  const tabs = CATEGORY_TABS.filter((t) => can(user, t.permission))
  const [active, setActive] = useState<CollectionKey>(tabs[0]?.value ?? 'product-categories')
  return (
    <>
      <PageTitle title="Categories & tags" subtitle="Group products, services, projects and articles." />
      {tabs.length > 1 && <div className="mb-4"><Tabs label="Category type" value={active} onChange={setActive} items={tabs} /></div>}
      <CollectionManager key={active} type={active} user={user} embedded />
    </>
  )
}
