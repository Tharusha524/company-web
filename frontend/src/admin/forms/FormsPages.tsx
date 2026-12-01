import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDown, ArrowLeft, ArrowUp, Download, ExternalLink, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { api, ApiError } from '@/lib/api'
import { Alert, Button, Card, CardHeader, ConfirmDialog, EmptyRow, PageTitle, StatusBadge, Tabs } from '../ui/AdminUi'
import { inputCls } from '../ui/styles'

type FieldType = 'text' | 'email' | 'phone' | 'textarea' | 'select' | 'checkbox' | 'number' | 'date'
interface Field { key: string; label: string; type: FieldType; required?: boolean; placeholder?: string; help?: string; options?: string[] }
interface FormData {
  id?: number
  name: string
  slug: string
  is_active: boolean
  creates_lead: boolean
  notify_emails: string[]
  fields: Field[]
  title: { en?: string }
  intro: { en?: string }
  submit_label: { en?: string }
  success_message: { en?: string }
}

const TYPES: { value: FieldType; label: string }[] = [
  { value: 'text', label: 'Short text' },
  { value: 'textarea', label: 'Long text' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone' },
  { value: 'select', label: 'Choice list' },
  { value: 'checkbox', label: 'Tick box' },
  { value: 'number', label: 'Number' },
  { value: 'date', label: 'Date' },
]
const code = (label: string) => label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').replace(/^(\d)/, 'f_$1').slice(0, 40) || 'field'

/** Forms made without coding (e.g. partner applications, event sign-ups). */
export function FormsListPage() {
  const { data = [], isPending } = useQuery({
    queryKey: ['admin', 'forms'],
    queryFn: () => api.get<{ data: { id: number; name: string; slug: string; is_active: boolean; fields_count: number; new_count: number; total_count: number }[] }>('/admin/forms').then((r) => r.data),
  })
  return (
    <>
      <PageTitle title="Forms" subtitle="Build forms without coding. Show them on their own page or inside any page (Pages → add a “Form” section)." actions={<Link to="/admin/forms/new"><Button><Plus className="size-4" aria-hidden="true" /> New form</Button></Link>} />
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[36rem] text-sm">
          <thead className="bg-surface text-left text-xs font-semibold tracking-wide text-muted uppercase"><tr><th className="px-4 py-3">Form</th><th className="px-4 py-3">Fields</th><th className="px-4 py-3">New</th><th className="px-4 py-3">Total</th><th className="px-4 py-3">Status</th></tr></thead>
          <tbody className="divide-y divide-line">
            {isPending && <EmptyRow colSpan={5}>Loading…</EmptyRow>}
            {!isPending && data.length === 0 && <EmptyRow colSpan={5}>No forms yet.</EmptyRow>}
            {data.map((f) => (
              <tr key={f.id} className="hover:bg-surface/60">
                <td className="px-4 py-3"><Link to={`/admin/forms/${f.id}`} className="font-semibold text-navy-800 hover:text-teal-700">{f.name}</Link><span className="block text-xs text-muted">/forms/{f.slug}</span></td>
                <td className="px-4 py-3 tabular-nums">{f.fields_count}</td>
                <td className="px-4 py-3 tabular-nums">{f.new_count ? <span className="font-semibold text-info">{f.new_count}</span> : 0}</td>
                <td className="px-4 py-3 tabular-nums">{f.total_count}</td>
                <td className="px-4 py-3"><StatusBadge status={f.is_active ? 'active' : 'archived'} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  )
}

const empty: FormData = { name: '', slug: '', is_active: true, creates_lead: true, notify_emails: [], fields: [{ key: 'name', label: 'Your name', type: 'text', required: true }, { key: 'email', label: 'Email', type: 'email', required: true }], title: { en: '' }, intro: { en: '' }, submit_label: { en: '' }, success_message: { en: '' } }

export function FormEditorPage() {
  const { id = 'new' } = useParams()
  const isNew = id === 'new'
  const [tab, setTab] = useState<'build' | 'answers'>('build')
  const { data, isPending } = useQuery({ queryKey: ['admin', 'form', id], queryFn: () => api.get<{ data: FormData }>(`/admin/forms/${id}`).then((r) => r.data), enabled: !isNew })
  if (!isNew && (isPending || !data)) return <p className="text-muted">Loading…</p>
  const form = isNew ? empty : data!

  return (
    <>
      <Link to="/admin/forms" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:underline"><ArrowLeft className="size-4" aria-hidden="true" /> All forms</Link>
      <PageTitle title={isNew ? 'New form' : form.name} subtitle={isNew ? undefined : `Web address: /forms/${form.slug}`} actions={!isNew && <a href={`/forms/${form.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:underline">View form <ExternalLink className="size-3.5" aria-hidden="true" /></a>} />
      {!isNew && <div className="mb-5"><Tabs label="Section" value={tab} onChange={setTab} items={[{ value: 'build', label: 'Form' }, { value: 'answers', label: 'Answers' }]} /></div>}
      {tab === 'build' ? <FormBuilder key={id} initial={form} id={isNew ? null : Number(id)} /> : <Answers id={Number(id)} fields={form.fields} />}
    </>
  )
}

function FormBuilder({ initial, id }: { initial: FormData; id: number | null }) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const location = useLocation()
  const [f, setF] = useState<FormData>(initial)
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  // A new form moves to its own address after the first save; the message comes along.
  const [message, setMessage] = useState<string | null>((location.state as { saved?: boolean } | null)?.saved ? 'Form saved.' : null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const set = (patch: Partial<FormData>) => { setMessage(null); setF((x) => ({ ...x, ...patch })) }
  const setField = (i: number, patch: Partial<Field>) => set({ fields: f.fields.map((x, j) => (j === i ? { ...x, ...patch } : x)) })
  const move = (i: number, to: number) => { const next = [...f.fields]; const [x] = next.splice(i, 1); next.splice(to, 0, x!); set({ fields: next }) }
  const err = (k: string) => Object.entries(errors).find(([p]) => p === k || p.startsWith(`${k}.`))?.[1]?.[0]

  const save = useMutation({
    mutationFn: () => (id ? api.put<{ data: FormData }>(`/admin/forms/${id}`, f) : api.post<{ data: FormData }>('/admin/forms', f)).then((r) => r.data),
    onSuccess: (d) => {
      setErrors({})
      setMessage('Form saved.')
      qc.setQueryData(['admin', 'form', String(d.id)], d)
      void qc.invalidateQueries({ queryKey: ['admin', 'forms'] })
      if (!id) navigate(`/admin/forms/${d.id}`, { replace: true, state: { saved: true } })
    },
    onError: (e) => { setMessage(null); setErrors(e instanceof ApiError ? e.errors : { _: ['Could not save.'] }) },
  })
  const remove = useMutation({ mutationFn: () => api.delete(`/admin/forms/${id}`), onSuccess: () => { void qc.invalidateQueries({ queryKey: ['admin', 'forms'] }); navigate('/admin/forms') } })

  const label = 'mb-1 block text-sm font-semibold text-navy-800'
  return (
    <div className="space-y-6">
      <div aria-live="polite">{message && <Alert tone="success">{message}</Alert>}{Object.keys(errors).length > 0 && <Alert>{err('_') ?? 'Please fix the highlighted fields.'}</Alert>}</div>
      <Card className="grid gap-4 p-5 md:grid-cols-2">
        <div><label htmlFor="fm-name" className={label}>Name (for staff)</label><input id="fm-name" value={f.name} onChange={(e) => set({ name: e.target.value, ...(id ? {} : { slug: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') }) })} className={inputCls} />{err('name') && <p className="mt-1 text-sm text-danger">{err('name')}</p>}</div>
        <div><label htmlFor="fm-slug" className={label}>Web address</label><div className="flex items-center rounded-lg border border-line bg-white text-sm"><span className="pl-3 text-muted">/forms/</span><input id="fm-slug" value={f.slug} onChange={(e) => set({ slug: e.target.value })} className="min-w-0 flex-1 rounded-r-lg py-2.5 pr-3 focus:outline-none" /></div>{err('slug') && <p className="mt-1 text-sm text-danger">{err('slug')}</p>}</div>
        <div><label htmlFor="fm-title" className={label}>Title (shown to visitors)</label><input id="fm-title" value={f.title.en ?? ''} onChange={(e) => set({ title: { en: e.target.value } })} className={inputCls} />{err('title') && <p className="mt-1 text-sm text-danger">{err('title')}</p>}</div>
        <div><label htmlFor="fm-submit" className={label}>Button text</label><input id="fm-submit" placeholder="Send" value={f.submit_label.en ?? ''} onChange={(e) => set({ submit_label: { en: e.target.value } })} className={inputCls} /></div>
        <div className="md:col-span-2"><label htmlFor="fm-intro" className={label}>Introduction (optional)</label><textarea id="fm-intro" rows={2} value={f.intro.en ?? ''} onChange={(e) => set({ intro: { en: e.target.value } })} className={inputCls} /></div>
        <div className="md:col-span-2"><label htmlFor="fm-success" className={label}>Thank-you message</label><input id="fm-success" placeholder="Thank you. We have received your details and will contact you soon." value={f.success_message.en ?? ''} onChange={(e) => set({ success_message: { en: e.target.value } })} className={inputCls} /></div>
        <div className="md:col-span-2"><label htmlFor="fm-emails" className={label}>Email new answers to</label><input id="fm-emails" placeholder="Empty = the enquiry email addresses in Settings" value={f.notify_emails.join(', ')} onChange={(e) => set({ notify_emails: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} className={inputCls} />{err('notify_emails') && <p className="mt-1 text-sm text-danger">{err('notify_emails')}</p>}</div>
        <label className="flex items-center gap-2 text-sm font-semibold text-navy-800"><input type="checkbox" checked={f.is_active} onChange={(e) => set({ is_active: e.target.checked })} className="size-4 accent-teal-600" /> Form is open</label>
        <label className="flex items-center gap-2 text-sm font-semibold text-navy-800"><input type="checkbox" checked={f.creates_lead} onChange={(e) => set({ creates_lead: e.target.checked })} className="size-4 accent-teal-600" /> Add people to the sales pipeline</label>
      </Card>

      <Card>
        <CardHeader title="Fields" subtitle="Change the order with the arrows. Add an Email field so you can reply to people." />
        <ol className="divide-y divide-line">
          {f.fields.map((x, i) => (
            <li key={i} className="grid items-start gap-3 p-4 md:grid-cols-[1fr_10rem_auto]">
              <div className="space-y-2">
                <input aria-label={`Field ${i + 1} question`} placeholder="Question, e.g. Company name" value={x.label} onChange={(e) => setField(i, { label: e.target.value, ...(x.key === code(x.label) || !x.key || /^field_\d+$/.test(x.key) ? { key: code(e.target.value) } : {}) })} className={inputCls} />
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <label className="inline-flex items-center gap-1.5 text-navy-800"><input type="checkbox" checked={!!x.required} onChange={(e) => setField(i, { required: e.target.checked })} className="size-4 accent-teal-600" /> Required</label>
                  <label className="inline-flex items-center gap-1 text-muted">Code <input aria-label={`Field ${i + 1} code`} value={x.key} onChange={(e) => setField(i, { key: e.target.value })} className="w-36 rounded border border-line px-1.5 py-0.5 font-mono" /></label>
                  <input aria-label={`Field ${i + 1} hint`} placeholder="Hint (optional)" value={x.placeholder ?? ''} onChange={(e) => setField(i, { placeholder: e.target.value })} className="min-w-40 flex-1 rounded border border-line px-2 py-1" />
                </div>
                {x.type === 'select' && (
                  <input aria-label={`Field ${i + 1} choices`} placeholder="Choices, separated by commas" value={(x.options ?? []).join(', ')} onChange={(e) => setField(i, { options: e.target.value.split(',').map((o) => o.trim()) })} className={inputCls} />
                )}
                {(err(`fields.${i}`)) && <p className="text-sm text-danger">{err(`fields.${i}`)}</p>}
              </div>
              <select aria-label={`Field ${i + 1} type`} value={x.type} onChange={(e) => setField(i, { type: e.target.value as FieldType })} className={inputCls}>{TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</select>
              <div className="flex gap-1">
                <button type="button" disabled={i === 0} onClick={() => move(i, i - 1)} aria-label={`Move field ${i + 1} up`} className="grid size-9 place-items-center rounded-lg hover:bg-surface disabled:opacity-30"><ArrowUp className="size-4" /></button>
                <button type="button" disabled={i === f.fields.length - 1} onClick={() => move(i, i + 1)} aria-label={`Move field ${i + 1} down`} className="grid size-9 place-items-center rounded-lg hover:bg-surface disabled:opacity-30"><ArrowDown className="size-4" /></button>
                <button type="button" disabled={f.fields.length === 1} onClick={() => set({ fields: f.fields.filter((_, j) => j !== i) })} aria-label={`Remove field ${i + 1}`} className="grid size-9 place-items-center rounded-lg text-danger hover:bg-danger/10 disabled:opacity-30"><Trash2 className="size-4" /></button>
              </div>
            </li>
          ))}
        </ol>
        <div className="border-t border-line p-4">
          <button type="button" disabled={f.fields.length >= 30} onClick={() => set({ fields: [...f.fields, { key: `field_${f.fields.length + 1}`, label: '', type: 'text' }] })} className="inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:underline"><Plus className="size-4" aria-hidden="true" /> Add field</button>
        </div>
      </Card>
      <div className="flex gap-2">
        <Button onClick={() => save.mutate()} loading={save.isPending}>Save form</Button>
        {id && <Button variant="ghost" onClick={() => setConfirmDelete(true)}>Delete form</Button>}
      </div>
      <ConfirmDialog open={confirmDelete} title="Delete this form?" message="The form and all its answers will be deleted." confirmLabel="Delete" onConfirm={() => remove.mutate()} onCancel={() => setConfirmDelete(false)} />
    </div>
  )
}

function Answers({ id, fields }: { id: number; fields: Field[] }) {
  const qc = useQueryClient()
  const [status, setStatus] = useState<'all' | 'new' | 'in_progress' | 'closed' | 'spam'>('all')
  const { data = [], isPending } = useQuery({
    queryKey: ['admin', 'form-answers', id, status],
    queryFn: () => api.get<{ data: { id: number; data: Record<string, unknown>; status: string; created_at: string; lead_id: number | null }[] }>(`/admin/forms/${id}/submissions?status=${status}`).then((r) => r.data),
  })
  const update = useMutation({ mutationFn: ({ sid, s }: { sid: number; s: string }) => api.patch(`/admin/forms/${id}/submissions/${sid}`, { status: s }), onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'form-answers', id] }) })
  const show = (v: unknown) => (typeof v === 'boolean' ? (v ? 'Yes' : 'No') : v === null || v === undefined || v === '' ? '—' : String(v))
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs label="Show" value={status} onChange={setStatus} items={[{ value: 'all', label: 'All' }, { value: 'new', label: 'New' }, { value: 'in_progress', label: 'In progress' }, { value: 'closed', label: 'Done' }, { value: 'spam', label: 'Spam' }]} />
        <a href={`/api/v1/admin/forms/${id}/export`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:underline"><Download className="size-4" aria-hidden="true" /> Download for Excel (CSV)</a>
      </div>
      {isPending && <p className="text-muted">Loading…</p>}
      {!isPending && data.length === 0 && <Card className="p-8 text-center text-muted">No answers here yet.</Card>}
      {data.map((s) => (
        <Card key={s.id} className="p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <span>{new Date(s.created_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}{s.lead_id && <> · <Link to="/admin/pipeline" className="font-semibold text-teal-700 hover:underline">in the sales pipeline</Link></>}</span>
            <select aria-label="Status" value={s.status} onChange={(e) => update.mutate({ sid: s.id, s: e.target.value })} className="rounded-lg border border-line px-2 py-1 text-xs text-navy-800"><option value="new">New</option><option value="in_progress">In progress</option><option value="closed">Done</option></select>
          </div>
          <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            {fields.map((f) => <div key={f.key}><dt className="text-xs text-muted">{f.label}</dt><dd className="whitespace-pre-line text-navy-800">{show(s.data[f.key])}</dd></div>)}
          </dl>
        </Card>
      ))}
    </div>
  )
}
