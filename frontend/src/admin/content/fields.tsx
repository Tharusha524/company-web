import { useQuery } from '@tanstack/react-query'
import { ImagePlus, Plus, Trash2, X } from 'lucide-react'
import { useId, useState } from 'react'
import { DynamicIcon } from '@/components/ui/DynamicIcon'
import { api } from '@/lib/api'
import { MediaPickerDialog } from '../media/MediaLibrary'
import { inputCls } from '../ui/styles'
import { ICON_OPTIONS, SCHEMAS, type ContentKey } from './schemas'


export function FieldLabel({ htmlFor, label, required, count, max }: { htmlFor?: string; label: string; required?: boolean; count?: number; max?: number }) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between gap-2">
      <label htmlFor={htmlFor} className="text-sm font-semibold text-navy-800">
        {label}
        {required && <span className="text-danger"> *</span>}
      </label>
      {max !== undefined && count !== undefined && (
        <span className={`text-xs tabular-nums ${count > max ? 'text-danger' : 'text-muted'}`} aria-live="polite">
          {count}/{max}
        </span>
      )}
    </div>
  )
}

export function FieldError({ message }: { message?: string }) {
  return message ? <p className="mt-1.5 text-sm text-danger" role="alert">{message}</p> : null
}

export function Help({ text }: { text?: string }) {
  return text ? <p className="mt-1.5 text-xs text-muted">{text}</p> : null
}

/** Editable list of short texts (benefits, problems, challenges…). */
export function StringListField({ value, onChange, label, placeholder = 'Add an item' }: { value: string[]; onChange: (v: string[]) => void; label: string; placeholder?: string }) {
  const items = value ?? []
  return (
    <div className="space-y-2">
      {items.map((item, i) => (
        <div key={i} className="flex gap-2">
          <input aria-label={`${label} ${i + 1}`} value={item} maxLength={500} onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))} className={inputCls} />
          <button type="button" aria-label={`Remove ${label} ${i + 1}`} onClick={() => onChange(items.filter((_, j) => j !== i))} className="grid size-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-danger/10 hover:text-danger">
            <Trash2 className="size-4" />
          </button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...items, ''])} className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:underline">
        <Plus className="size-4" aria-hidden="true" /> {placeholder}
      </button>
    </div>
  )
}

interface Feature {
  title: string
  text?: string
  icon?: string
}

export function FeaturesField({ value, onChange }: { value: Feature[]; onChange: (v: Feature[]) => void }) {
  const items = value ?? []
  const update = (i: number, patch: Partial<Feature>) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  return (
    <div className="space-y-3">
      {items.map((f, i) => (
        <div key={i} className="grid gap-2 rounded-xl border border-line bg-surface/50 p-3 sm:grid-cols-[10rem_1fr_auto]">
          <select aria-label={`Feature ${i + 1} icon`} value={f.icon ?? ''} onChange={(e) => update(i, { icon: e.target.value || undefined })} className={inputCls}>
            <option value="">No icon</option>
            {ICON_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
          <div className="space-y-2">
            <input aria-label={`Feature ${i + 1} title`} placeholder="Feature title" value={f.title} maxLength={120} onChange={(e) => update(i, { title: e.target.value })} className={inputCls} />
            <textarea aria-label={`Feature ${i + 1} description`} placeholder="Short description" rows={2} value={f.text ?? ''} maxLength={500} onChange={(e) => update(i, { text: e.target.value })} className={inputCls} />
          </div>
          <button type="button" aria-label={`Remove feature ${i + 1}`} onClick={() => onChange(items.filter((_, j) => j !== i))} className="grid size-11 place-items-center self-start rounded-lg text-muted hover:bg-danger/10 hover:text-danger">
            <Trash2 className="size-4" />
          </button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...items, { title: '' }])} className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:underline">
        <Plus className="size-4" aria-hidden="true" /> Add feature
      </button>
    </div>
  )
}

interface Faq {
  question: string
  answer: string
}

export function FaqsField({ value, onChange }: { value: Faq[]; onChange: (v: Faq[]) => void }) {
  const items = value ?? []
  const update = (i: number, patch: Partial<Faq>) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  return (
    <div className="space-y-3">
      {items.map((f, i) => (
        <div key={i} className="flex gap-2 rounded-xl border border-line bg-surface/50 p-3">
          <div className="flex-1 space-y-2">
            <input aria-label={`Question ${i + 1}`} placeholder="Question" value={f.question} maxLength={300} onChange={(e) => update(i, { question: e.target.value })} className={inputCls} />
            <textarea aria-label={`Answer ${i + 1}`} placeholder="Answer" rows={3} value={f.answer} maxLength={3000} onChange={(e) => update(i, { answer: e.target.value })} className={inputCls} />
          </div>
          <button type="button" aria-label={`Remove question ${i + 1}`} onClick={() => onChange(items.filter((_, j) => j !== i))} className="grid size-11 place-items-center self-start rounded-lg text-muted hover:bg-danger/10 hover:text-danger">
            <Trash2 className="size-4" />
          </button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...items, { question: '', answer: '' }])} className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:underline">
        <Plus className="size-4" aria-hidden="true" /> Add question
      </button>
    </div>
  )
}

/** Comma-separated tags (e.g. technologies), stored as a list. */
export function TagsField({ value, onChange, id }: { value: string[]; onChange: (v: string[]) => void; id: string }) {
  const [draft, setDraft] = useState('')
  const items = value ?? []
  const add = () => {
    const parts = draft.split(',').map((s) => s.trim()).filter(Boolean)
    if (parts.length) onChange(Array.from(new Set([...items, ...parts])).slice(0, 30))
    setDraft('')
  }
  return (
    <div>
      <ul className="mb-2 flex flex-wrap gap-1.5">
        {items.map((tag) => (
          <li key={tag} className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-1 text-sm ring-1 ring-line">
            {tag}
            <button type="button" aria-label={`Remove ${tag}`} onClick={() => onChange(items.filter((t) => t !== tag))} className="text-muted hover:text-danger"><X className="size-3.5" /></button>
          </li>
        ))}
      </ul>
      <input
        id={id}
        value={draft}
        maxLength={60}
        placeholder="Type and press Enter (e.g. Laravel)"
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault()
            add()
          }
        }}
        onBlur={add}
        className={inputCls}
      />
    </div>
  )
}

export function IconField({ value, onChange, id }: { value: string | null; onChange: (v: string | null) => void; id: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-navy-800 text-white" aria-hidden="true">
        <DynamicIcon icon={value} className="size-5" />
      </span>
      <select id={id} value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} className={inputCls}>
        <option value="">Default icon</option>
        {ICON_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  )
}

export function MediaField({ value, preview, onChange, label }: { value: number | null; preview: string | null; onChange: (id: number | null, url: string | null) => void; label: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div>
      {value && preview ? (
        <div className="group relative overflow-hidden rounded-xl bg-surface ring-1 ring-line">
          {/\.pdf($|\?)/i.test(preview) ? (
            <div className="flex aspect-video w-full flex-col items-center justify-center gap-1 text-sm font-semibold text-navy-800">
              <span className="rounded-md bg-danger/10 px-2 py-1 text-xs font-bold text-danger">PDF</span>
              <span className="max-w-full truncate px-3 text-xs font-medium text-muted">{decodeURIComponent(preview.split('/').pop() ?? '')}</span>
            </div>
          ) : (
            <img src={preview} alt="" className="aspect-video w-full object-cover" />
          )}
          <div className="absolute inset-x-0 bottom-0 flex gap-2 bg-navy-950/70 p-2">
            <button type="button" onClick={() => setOpen(true)} className="flex-1 rounded-md bg-white/90 px-2 py-1.5 text-xs font-semibold text-navy-800">Change</button>
            <button type="button" onClick={() => onChange(null, null)} className="rounded-md bg-white/90 px-2 py-1.5 text-xs font-semibold text-danger">Remove</button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line text-sm font-medium text-muted transition hover:border-teal-600 hover:text-teal-700">
          <ImagePlus className="size-6" aria-hidden="true" /> Choose {label.toLowerCase()}
        </button>
      )}
      <MediaPickerDialog open={open} pickedId={value} onClose={() => setOpen(false)} onPick={(m) => onChange(m.id, m.variants[1]?.url ?? m.variants[0]?.url ?? m.url)} />
    </div>
  )
}

/** Pick related items of another content type (checkbox list with filter). */
export function RelationField({ type, value, onChange, label }: { type: ContentKey; value: number[]; onChange: (v: number[]) => void; label: string }) {
  const id = useId()
  const [filter, setFilter] = useState('')
  const { data = [], isPending } = useQuery({
    queryKey: ['admin', 'content', type, 'options'],
    queryFn: () => api.get<{ data: { id: number; title: string; status: string }[] }>(`/admin/content/${type}?per_page=100`).then((r) => r.data),
    staleTime: 60_000,
  })
  const selected = new Set(value ?? [])
  const shown = data.filter((d) => d.title.toLowerCase().includes(filter.toLowerCase()))

  return (
    <fieldset>
      <legend className="sr-only">{label}</legend>
      {data.length > 8 && <input aria-label={`Filter ${label}`} placeholder={`Filter ${SCHEMAS[type].label.toLowerCase()}…`} value={filter} onChange={(e) => setFilter(e.target.value)} className={`${inputCls} mb-2 py-2 text-sm`} />}
      {isPending && <p className="text-sm text-muted">Loading…</p>}
      {!isPending && data.length === 0 && <p className="text-sm text-muted">No {SCHEMAS[type].label.toLowerCase()} yet.</p>}
      <ul className="max-h-56 space-y-1 overflow-y-auto">
        {shown.map((item) => (
          <li key={item.id}>
            <label htmlFor={`${id}-${item.id}`} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm hover:bg-surface">
              <input
                id={`${id}-${item.id}`}
                type="checkbox"
                checked={selected.has(item.id)}
                onChange={(e) => onChange(e.target.checked ? [...selected, item.id] : [...selected].filter((x) => x !== item.id))}
                className="size-4 accent-teal-600"
              />
              <span className="flex-1">{item.title}</span>
              {item.status !== 'published' && <span className="text-xs text-muted capitalize">{item.status}</span>}
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  )
}

interface CollectionRow {
  id: number
  name?: string | { en?: string }
}

const rowName = (r: CollectionRow) => (typeof r.name === 'string' ? r.name : (r.name?.en ?? `#${r.id}`))

function useCollection(collection: string) {
  return useQuery({
    queryKey: ['admin', 'collections', collection],
    // "products" is content, not a simple list: read it from the content API.
    queryFn: () =>
      collection === 'products'
        ? api.get<{ data: { id: number; title: string }[] }>('/admin/content/products?per_page=100').then((r) => r.data.map((p) => ({ id: p.id, name: p.title }) as CollectionRow))
        : api.get<{ data: CollectionRow[] }>(`/admin/collections/${collection}`).then((r) => r.data),
    staleTime: 60_000,
  })
}

/** Single choice from an admin list (category, client). */
export function CollectionSelect({ collection, value, onChange, id }: { collection: string; value: number | null; onChange: (v: number | null) => void; id: string }) {
  const { data = [], isPending } = useCollection(collection)
  return (
    <select id={id} value={value ?? ''} disabled={isPending} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)} className={inputCls}>
      <option value="">{isPending ? 'Loading…' : data.length ? 'None' : 'None yet — add them under Categories'}</option>
      {data.map((r) => <option key={r.id} value={r.id}>{rowName(r)}</option>)}
    </select>
  )
}

/** Multiple choices from an admin list (tags). */
export function CollectionChecklist({ collection, value, onChange, label }: { collection: string; value: number[]; onChange: (v: number[]) => void; label: string }) {
  const { data = [], isPending } = useCollection(collection)
  const selected = new Set(value ?? [])
  if (isPending) return <p className="text-sm text-muted">Loading…</p>
  if (data.length === 0) return <p className="text-sm text-muted">None yet — add them under Categories.</p>
  return (
    <fieldset className="flex flex-wrap gap-2">
      <legend className="sr-only">{label}</legend>
      {data.map((r) => (
        <label key={r.id} className={`cursor-pointer rounded-full px-3 py-1 text-sm ring-1 transition ${selected.has(r.id) ? 'bg-teal-600 text-white ring-teal-600' : 'bg-white text-navy-800 ring-line hover:ring-teal-600'}`}>
          <input type="checkbox" className="sr-only" checked={selected.has(r.id)} onChange={(e) => onChange(e.target.checked ? [...selected, r.id] : [...selected].filter((x) => x !== r.id))} />
          {rowName(r)}
        </label>
      ))}
    </fieldset>
  )
}
