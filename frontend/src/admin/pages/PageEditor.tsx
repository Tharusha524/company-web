import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDown, ArrowLeft, ArrowUp, Eye, EyeOff, Plus, Trash2 } from 'lucide-react'
import { useEffect, useId, useState, type ReactNode } from 'react'
import { Link, useBlocker, useParams } from 'react-router'
import { api, ApiError } from '@/lib/api'
import { can, type AdminUser } from '../auth/useAdmin'
import { FaqsField, FeaturesField, FieldLabel, Help } from '../content/fields'
import { RichTextEditor } from '../content/RichTextEditor'
import { Alert, Button, Card, CardHeader, ConfirmDialog, EmptyRow, PageTitle, StatusBadge } from '../ui/AdminUi'
import { fmtDateTime } from '../ui/format'
import { inputCls } from '../ui/styles'

type Data = Record<string, unknown>

interface Section {
  type: string
  is_visible: boolean
  data: Data
}

interface PageData {
  id: number
  slug: string
  title: { en?: string }
  excerpt: { en?: string }
  seo_title: { en?: string }
  seo_description: { en?: string }
  noindex: boolean
  status: string
  url: string
  sections: Section[]
}

const SECTION_LABELS: Record<string, { label: string; help: string }> = {
  hero: { label: 'Hero (top of page)', help: 'Headline, introduction and buttons.' },
  products: { label: 'Products', help: 'Shows your published products automatically.' },
  industries: { label: 'Industries', help: 'Shows your published industries automatically.' },
  process: { label: 'How we work', help: 'Shows your services as steps automatically.' },
  reasons: { label: 'Reasons / highlights', help: 'Cards with an icon, title and short text.' },
  cards: { label: 'Cards', help: 'Cards with an icon, title and short text.' },
  rich_text: { label: 'Text', help: 'Formatted text with headings, lists and links.' },
  faq: { label: 'Questions & answers', help: 'Accordion of questions.' },
  team: { label: 'Team', help: 'Shows visible team members automatically.' },
  cta: { label: 'Call to action', help: 'Closing message with a button.' },
  form: { label: 'Form', help: 'A form from Website → Forms, shown inside this page.' },
}

/** Choose a form from Website → Forms (or type its web address code). */
function FormPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { data, isError } = useQuery({
    queryKey: ['admin', 'forms'],
    queryFn: () => api.get<{ data: { id: number; name: string; slug: string }[] }>('/admin/forms').then((r) => r.data),
    retry: false,
  })
  return (
    <div>
      <FieldLabel htmlFor="section-form" label="Form" />
      {data && !isError ? (
        <select id="section-form" value={value} onChange={(e) => onChange(e.target.value)} className={inputCls}>
          <option value="">Choose a form…</option>
          {data.map((f) => <option key={f.id} value={f.slug}>{f.name}</option>)}
        </select>
      ) : (
        <input id="section-form" value={value} onChange={(e) => onChange(e.target.value)} placeholder="partner-application" className={inputCls} />
      )}
    </div>
  )
}

const str = (d: Data, k: string) => (typeof d[k] === 'string' ? (d[k] as string) : '')

function Text({ label, value, onChange, max, help, area }: { label: string; value: string; onChange: (v: string) => void; max?: number; help?: string; area?: boolean }) {
  const id = useId()
  return (
    <div>
      <FieldLabel htmlFor={id} label={label} count={value.length} max={max} />
      {area ? <textarea id={id} rows={3} value={value} onChange={(e) => onChange(e.target.value)} className={inputCls} /> : <input id={id} value={value} onChange={(e) => onChange(e.target.value)} className={inputCls} />}
      <Help text={help} />
    </div>
  )
}

function CtaInput({ label, value, onChange }: { label: string; value: unknown; onChange: (v: { label: string; url: string } | null) => void }) {
  const v = (value as { label?: string; url?: string } | null) ?? {}
  const set = (patch: Partial<{ label: string; url: string }>) => {
    const next = { label: v.label ?? '', url: v.url ?? '', ...patch }
    onChange(next.label || next.url ? next : null)
  }
  return (
    <fieldset className="rounded-xl border border-line p-3">
      <legend className="px-1 text-sm font-semibold text-navy-800">{label}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        <input aria-label={`${label} text`} placeholder="Button text" value={v.label ?? ''} onChange={(e) => set({ label: e.target.value })} className={inputCls} />
        <input aria-label={`${label} link`} placeholder="/contact or https://…" value={v.url ?? ''} onChange={(e) => set({ url: e.target.value })} className={inputCls} />
      </div>
    </fieldset>
  )
}

function SectionForm({ section, onChange }: { section: Section; onChange: (data: Data) => void }) {
  const rtId = useId()
  const d = section.data
  const set = (k: string, v: unknown) => onChange({ ...d, [k]: v })
  const heading = (
    <div className="grid gap-4 sm:grid-cols-2">
      <Text label="Small label above the title" value={str(d, 'eyebrow')} max={80} onChange={(v) => set('eyebrow', v)} />
      <Text label="Title" value={str(d, 'title')} max={191} onChange={(v) => set('title', v)} />
    </div>
  )

  switch (section.type) {
    case 'hero':
      return (
        <div className="space-y-4">
          <Text label="Small label above the headline" value={str(d, 'eyebrow')} max={80} onChange={(v) => set('eyebrow', v)} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Text label="Headline (start)" value={str(d, 'headline_start')} max={120} onChange={(v) => set('headline_start', v)} />
            <Text label="Headline (highlighted part)" value={str(d, 'headline_highlight')} max={120} onChange={(v) => set('headline_highlight', v)} />
          </div>
          <Text label="Introduction" area value={str(d, 'text')} max={400} onChange={(v) => set('text', v)} />
          <div className="grid gap-4 lg:grid-cols-2">
            <CtaInput label="Main button" value={d.primary_cta} onChange={(v) => set('primary_cta', v)} />
            <CtaInput label="Second button" value={d.secondary_cta} onChange={(v) => set('secondary_cta', v)} />
          </div>
        </div>
      )
    case 'rich_text':
      return (
        <div className="space-y-4">
          {heading}
          <div>
            <FieldLabel label="Text" />
            <RichTextEditor id={rtId} label="Text" value={str(d, 'html')} onChange={(v) => set('html', v)} />
          </div>
        </div>
      )
    case 'reasons':
    case 'cards':
      return (
        <div className="space-y-4">
          {heading}
          <FeaturesField value={(d.items as never) ?? []} onChange={(v) => set('items', v)} />
        </div>
      )
    case 'faq':
      return <FaqsField value={(d.items as never) ?? []} onChange={(v) => set('items', v)} />
    case 'cta':
      return (
        <div className="space-y-4">
          <Text label="Title" value={str(d, 'title')} max={191} onChange={(v) => set('title', v)} />
          <Text label="Text" area value={str(d, 'text')} max={300} onChange={(v) => set('text', v)} />
          <CtaInput label="Button" value={d.button} onChange={(v) => set('button', v)} />
        </div>
      )
    case 'form':
      return (
        <div className="space-y-4">
          {heading}
          <FormPicker value={str(d, 'form')} onChange={(v) => set('form', v)} />
        </div>
      )
    default:
      return (
        <div className="space-y-2">
          {heading}
          <p className="text-sm text-muted">{SECTION_LABELS[section.type]?.help}</p>
        </div>
      )
  }
}

function Box({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader title={title} />
      <div className="space-y-4 p-5">{children}</div>
    </Card>
  )
}

export function PageEditor({ user }: { user: AdminUser }) {
  const { id } = useParams()
  const qc = useQueryClient()
  const key = ['admin', 'pages', id]
  const { data: server, isPending } = useQuery({ queryKey: key, queryFn: () => api.get<{ data: PageData }>(`/admin/pages/${id}`).then((r) => r.data) })
  const [page, setPage] = useState<PageData | null>(null)
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const [addType, setAddType] = useState('rich_text')

  // Editable copy of the loaded page (local state for nested section editing).
  const current = page ?? server ?? null
  const dirty = !!page && !!server && JSON.stringify(page) !== JSON.stringify(server)

  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname)
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => dirty && e.preventDefault()
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])

  const save = useMutation({
    mutationFn: (p: PageData) => api.put<{ data: PageData }>(`/admin/pages/${id}`, p).then((r) => r.data),
    onSuccess: (data) => {
      qc.setQueryData(key, data)
      setPage(null)
      void qc.invalidateQueries({ queryKey: ['admin', 'pages'] })
      setMessage({ tone: 'success', text: data.status === 'published' ? 'Saved — the website is updated.' : 'Saved as draft.' })
    },
    onError: (e) => setMessage({ tone: 'error', text: e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : 'Could not save.' }),
  })

  if (isPending || !current) return <p className="text-muted">Loading…</p>

  const update = (patch: Partial<PageData>) => setPage({ ...current, ...patch })
  const setSections = (sections: Section[]) => update({ sections })
  const move = (i: number, dir: -1 | 1) => {
    const s = [...current.sections]
    const j = i + dir
    if (j < 0 || j >= s.length) return
    ;[s[i], s[j]] = [s[j]!, s[i]!]
    setSections(s)
  }
  const canPublish = can(user, 'content.publish')

  return (
    <>
      <Link to="/admin/pages" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:underline">
        <ArrowLeft className="size-4" aria-hidden="true" /> Pages
      </Link>
      <div className="sticky top-16 z-20 -mx-4 mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="flex items-center gap-3">
          <h1 className="font-display text-xl font-bold text-navy-800">{current.title.en || current.slug}</h1>
          <StatusBadge status={server?.status ?? 'draft'} />
          {dirty && <span className="text-xs font-medium text-warning">Unsaved changes</span>}
        </div>
        <div className="flex gap-2">
          {server?.status === 'published' && (
            <a href={current.url} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2.5 text-sm font-semibold text-navy-800 hover:bg-white">
              <Eye className="size-4" aria-hidden="true" /> View
            </a>
          )}
          <Button variant="secondary" loading={save.isPending} onClick={() => save.mutate(current)}>Save</Button>
          {server?.status !== 'published' && canPublish && <Button loading={save.isPending} onClick={() => save.mutate({ ...current, status: 'published' })}>Publish</Button>}
        </div>
      </div>

      {message && <div className="mb-6"><Alert tone={message.tone}>{message.text}</Alert></div>}

      <div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
        <div className="space-y-4">
          {current.sections.map((s, i) => (
            <Card key={i} className={s.is_visible ? '' : 'opacity-60'}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3">
                <h2 className="font-semibold text-navy-800">{i + 1}. {SECTION_LABELS[s.type]?.label ?? s.type}{!s.is_visible && <span className="ml-2 text-xs font-normal text-muted">(hidden)</span>}</h2>
                <div className="flex gap-1">
                  <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="grid size-9 place-items-center rounded-lg hover:bg-surface disabled:opacity-30"><ArrowUp className="size-4" /></button>
                  <button type="button" aria-label="Move down" disabled={i === current.sections.length - 1} onClick={() => move(i, 1)} className="grid size-9 place-items-center rounded-lg hover:bg-surface disabled:opacity-30"><ArrowDown className="size-4" /></button>
                  <button type="button" aria-label={s.is_visible ? 'Hide section' : 'Show section'} onClick={() => setSections(current.sections.map((x, j) => (j === i ? { ...x, is_visible: !x.is_visible } : x)))} className="grid size-9 place-items-center rounded-lg hover:bg-surface">
                    {s.is_visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                  <button type="button" aria-label="Remove section" onClick={() => setSections(current.sections.filter((_, j) => j !== i))} className="grid size-9 place-items-center rounded-lg text-danger hover:bg-danger/10"><Trash2 className="size-4" /></button>
                </div>
              </div>
              <div className="p-5">
                <SectionForm section={s} onChange={(data) => setSections(current.sections.map((x, j) => (j === i ? { ...x, data } : x)))} />
              </div>
            </Card>
          ))}
          <Card className="flex flex-wrap items-center gap-2 p-4">
            <label htmlFor="add-section" className="text-sm font-semibold text-navy-800">Add section:</label>
            <select id="add-section" value={addType} onChange={(e) => setAddType(e.target.value)} className={`${inputCls} w-auto flex-1`}>
              {Object.entries(SECTION_LABELS).map(([type, l]) => <option key={type} value={type}>{l.label}</option>)}
            </select>
            <Button variant="secondary" onClick={() => setSections([...current.sections, { type: addType, is_visible: true, data: {} }])}>
              <Plus className="size-4" aria-hidden="true" /> Add
            </Button>
          </Card>
        </div>

        <div className="space-y-6">
          <Box title="Page">
            <Text label="Page title" value={current.title.en ?? ''} max={191} onChange={(v) => update({ title: { ...current.title, en: v } })} />
            <Text label="Introduction" area value={current.excerpt.en ?? ''} max={500} onChange={(v) => update({ excerpt: { ...current.excerpt, en: v } })} />
            <div>
              <FieldLabel htmlFor="page-status" label="Status" />
              <select id="page-status" value={current.status} onChange={(e) => update({ status: e.target.value })} className={inputCls}>
                <option value="draft">Draft</option>
                <option value="review">Waiting for approval</option>
                {canPublish && <option value="published">Published</option>}
                <option value="archived">Archived</option>
              </select>
            </div>
          </Box>
          <Box title="Search engines">
            <Text label="SEO title" value={current.seo_title.en ?? ''} max={70} onChange={(v) => update({ seo_title: { ...current.seo_title, en: v } })} />
            <Text label="SEO description" area value={current.seo_description.en ?? ''} max={170} onChange={(v) => update({ seo_description: { ...current.seo_description, en: v } })} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={current.noindex} onChange={(e) => update({ noindex: e.target.checked })} className="size-4 accent-teal-600" /> Hide from search engines
            </label>
          </Box>
        </div>
      </div>

      <ConfirmDialog open={blocker.state === 'blocked'} title="Leave without saving?" message="You have unsaved changes. They will be lost." confirmLabel="Leave page" onConfirm={() => blocker.proceed?.()} onCancel={() => blocker.reset?.()} />
    </>
  )
}

export function PagesList() {
  const { data, isPending } = useQuery({
    queryKey: ['admin', 'pages'],
    queryFn: () => api.get<{ data: { id: number; title: string; slug: string; status: string; url: string; updated_at: string }[] }>('/admin/pages').then((r) => r.data),
  })
  return (
    <>
      <PageTitle title="Pages" subtitle="Home, About, FAQ and legal pages. Edit their text and sections." />
      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-surface text-left text-xs tracking-wider text-muted uppercase">
            <tr><th scope="col" className="px-5 py-3">Page</th><th scope="col" className="px-5 py-3">Status</th><th scope="col" className="px-5 py-3">Last updated</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {isPending && <EmptyRow colSpan={3}>Loading…</EmptyRow>}
            {data?.map((p) => (
              <tr key={p.id} className="hover:bg-surface">
                <td className="px-5 py-3">
                  <Link to={`/admin/pages/${p.id}`} className="font-semibold text-navy-800 hover:text-teal-700">{p.title}</Link>
                  <span className="block text-xs text-muted">{p.url}</span>
                </td>
                <td className="px-5 py-3"><StatusBadge status={p.status} /></td>
                <td className="px-5 py-3 text-muted">{fmtDateTime(p.updated_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  )
}
