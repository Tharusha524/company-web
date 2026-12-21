import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Copy, ExternalLink, Eye, Plus, Search, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { api } from '@/lib/api'
import { can, type AdminUser } from '../auth/useAdmin'
import { Alert, Button, Card, CardHeader, ConfirmDialog, EmptyRow, PageTitle, StatusBadge, Tabs } from '../ui/AdminUi'
import { errorText } from '../ui/errorText'
import { fmtDateTime } from '../ui/format'
import { inputCls } from '../ui/styles'

type Status = 'draft' | 'sent' | 'accepted' | 'declined' | 'cancelled' | 'expired'
interface Row {
  id: number
  number: string
  title: string
  name: string
  company: string | null
  email: string
  amount: number
  currency: string
  status: Status
  valid_until: string | null
  sent_at: string | null
  first_viewed_at: string | null
  last_viewed_at: string | null
  view_count: number
  created_at: string
}
interface Item {
  description: string
  quantity: number | string
  unit_price: number | string
}
interface Detail extends Row {
  lead_id: number | null
  phone: string | null
  items: Item[]
  notes: string | null
  created_by: string | null
  answered_at: string | null
  accepted_name: string | null
  decline_reason: string | null
  url: string | null
}

type Message = { tone: 'success' | 'error'; text: string } | null
/** The message lives in the page, because the form is made again after the first save. */
type MessageProps = { message: Message; setMessage: (m: Message) => void }
const num = new Intl.NumberFormat('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const day = (iso: string | null) => (iso ? new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—')

export function QuotationsPage({ user }: { user: AdminUser }) {
  const [status, setStatus] = useState<'all' | Exclude<Status, 'expired'>>('all')
  const [search, setSearch] = useState('')
  const { data, isPending } = useQuery({
    queryKey: ['admin', 'quotations', status, search.trim()],
    queryFn: () => api.get<{ data: Row[]; counts: Record<string, number> }>(`/admin/quotations?${new URLSearchParams({ status, ...(search.trim() ? { search: search.trim() } : {}) })}`),
  })
  return (
    <>
      <PageTitle
        title="Quotations"
        subtitle="Send a quotation by email. The customer opens it, then accepts or declines online."
        actions={can(user, 'enquiries.manage') ? <Link to="/admin/quotations/new" className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"><Plus className="size-4" aria-hidden="true" /> New quotation</Link> : undefined}
      />
      <div className="mb-5 flex flex-wrap items-center gap-4">
        <Tabs label="Status" value={status} onChange={setStatus} items={[{ value: 'all', label: 'All' }, { value: 'draft', label: 'Drafts', count: data?.counts.draft }, { value: 'sent', label: 'Waiting for answer', count: data?.counts.sent }, { value: 'accepted', label: 'Accepted' }, { value: 'declined', label: 'Declined' }]} />
        <label className="relative w-full max-w-xs"><span className="sr-only">Search quotations</span><Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden="true" /><input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Number, name, company…" className={`${inputCls} pl-9`} /></label>
      </div>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[46rem] text-sm">
          <thead className="bg-surface text-left text-xs font-semibold tracking-wide text-muted uppercase"><tr><th className="px-4 py-3">Quotation</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3 text-right">Amount</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Opened</th><th className="px-4 py-3">Valid until</th></tr></thead>
          <tbody className="divide-y divide-line">
            {isPending && <EmptyRow colSpan={6}>Loading…</EmptyRow>}
            {data?.data.length === 0 && <EmptyRow colSpan={6}>No quotations here yet.</EmptyRow>}
            {data?.data.map((q) => (
              <tr key={q.id} className="hover:bg-surface/60">
                <td className="px-4 py-3"><Link to={`/admin/quotations/${q.id}`} className="font-semibold text-navy-800 hover:text-teal-700">{q.number}</Link><span className="block text-xs text-muted">{q.title}</span></td>
                <td className="px-4 py-3">{q.name}{q.company && <span className="block text-xs text-muted">{q.company}</span>}</td>
                <td className="px-4 py-3 text-right tabular-nums">{q.currency} {num.format(q.amount)}</td>
                <td className="px-4 py-3"><StatusBadge status={q.status === 'sent' ? 'quote_sent' : q.status} /></td>
                <td className="px-4 py-3 text-muted">{q.view_count > 0 ? fmtDateTime(q.last_viewed_at) : q.status === 'draft' ? '—' : 'Not yet'}</td>
                <td className="px-4 py-3 text-muted">{day(q.valid_until)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  )
}

interface FormState {
  lead_id: number | null
  name: string
  email: string
  phone: string
  company: string
  title: string
  currency: string
  valid_until: string
  notes: string
  items: Item[]
}
const in30Days = () => new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10)
const emptyForm = (): FormState => ({ lead_id: null, name: '', email: '', phone: '', company: '', title: '', currency: 'LKR', valid_until: in30Days(), notes: '', items: [{ description: '', quantity: 1, unit_price: '' }] })

function Editor({ start, id, message, setMessage }: { start: FormState; id: number | null } & MessageProps) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [f, setF] = useState(start)
  const set = (p: Partial<FormState>) => setF((x) => ({ ...x, ...p }))
  const setItem = (i: number, p: Partial<Item>) => set({ items: f.items.map((x, j) => (j === i ? { ...x, ...p } : x)) })
  const total = f.items.reduce((s, i) => s + (Number(i.quantity) || 0) * (Number(i.unit_price) || 0), 0)

  const save = useMutation({
    mutationFn: async (send: boolean) => {
      const body = { ...f, valid_until: f.valid_until || null }
      const saved = id ? await api.put<{ data: Detail }>(`/admin/quotations/${id}`, body) : await api.post<{ data: Detail }>('/admin/quotations', body)
      if (!send) return saved.data
      try {
        return (await api.post<{ data: Detail }>(`/admin/quotations/${saved.data.id}/send`)).data
      } catch (e) {
        navigate(`/admin/quotations/${saved.data.id}`, { replace: true }) // the draft is saved, so never create it twice
        throw e
      }
    },
    onSuccess: (d, send) => {
      qc.setQueryData(['admin', 'quotation', String(d.id)], d)
      void qc.invalidateQueries({ queryKey: ['admin', 'quotations'] })
      void qc.invalidateQueries({ queryKey: ['admin', 'leads'] })
      setMessage({ tone: 'success', text: send ? `Sent to ${d.email}.` : 'Draft saved.' })
      navigate(`/admin/quotations/${d.id}`, { replace: true })
    },
    onError: (e) => setMessage({ tone: 'error', text: errorText(e) }),
  })
  const remove = useMutation({
    mutationFn: () => api.delete(`/admin/quotations/${id}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'quotations'] })
      navigate('/admin/quotations')
    },
    onError: (e) => setMessage({ tone: 'error', text: errorText(e) }),
  })
  const field = (k: 'name' | 'email' | 'phone' | 'company' | 'title', label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block text-sm font-semibold text-navy-800">{label}<input value={f[k]} onChange={(e) => set({ [k]: e.target.value })} className={`${inputCls} mt-1`} {...props} /></label>
  )

  return (
    <form onSubmit={(e) => { e.preventDefault(); save.mutate((e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'send') }} className="space-y-6">
      <Card>
        <CardHeader title="Customer" />
        <div className="grid gap-4 p-5 sm:grid-cols-2">{field('name', 'Name', { required: true, maxLength: 150 })}{field('email', 'Email', { required: true, type: 'email' })}{field('company', 'Company')}{field('phone', 'Phone', { type: 'tel' })}</div>
      </Card>
      <Card>
        <CardHeader title="What you offer" />
        <div className="space-y-5 p-5">
          {field('title', 'Title', { required: true, maxLength: 191, placeholder: 'e.g. Supermarket POS for 3 counters' })}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[38rem] text-sm">
              <thead className="text-left text-muted"><tr><th className="pb-2">Item</th><th className="w-24 pb-2 pl-2">Quantity</th><th className="w-40 pb-2 pl-2">Price each</th><th className="w-36 pb-2 pl-2 text-right">Total</th><th className="w-12" /></tr></thead>
              <tbody>
                {f.items.map((it, i) => (
                  <tr key={i} className="align-top">
                    <td className="py-1.5"><textarea aria-label={`Item ${i + 1}`} required rows={1} maxLength={500} value={it.description} onChange={(e) => setItem(i, { description: e.target.value })} className={inputCls} /></td>
                    <td className="py-1.5 pl-2"><input aria-label={`Quantity ${i + 1}`} required type="number" min="0.01" step="any" value={it.quantity} onChange={(e) => setItem(i, { quantity: e.target.value })} className={inputCls} /></td>
                    <td className="py-1.5 pl-2"><input aria-label={`Price ${i + 1}`} required type="number" min="0" step="0.01" value={it.unit_price} onChange={(e) => setItem(i, { unit_price: e.target.value })} className={inputCls} /></td>
                    <td className="py-4 pl-2 text-right font-medium tabular-nums">{num.format((Number(it.quantity) || 0) * (Number(it.unit_price) || 0))}</td>
                    <td className="py-1.5 pl-1"><button type="button" aria-label={`Remove item ${i + 1}`} disabled={f.items.length === 1} onClick={() => set({ items: f.items.filter((_, j) => j !== i) })} className="grid size-11 place-items-center rounded-lg text-danger hover:bg-danger/10 disabled:opacity-30"><Trash2 className="size-4" /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button type="button" onClick={() => set({ items: [...f.items, { description: '', quantity: 1, unit_price: '' }] })} className="inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:underline"><Plus className="size-4" aria-hidden="true" /> Add item</button>
            <p className="font-display text-xl font-bold text-navy-800 tabular-nums">Total: {f.currency} {num.format(total)}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold text-navy-800">Money<select value={f.currency} onChange={(e) => set({ currency: e.target.value })} className={`${inputCls} mt-1`}><option value="LKR">Sri Lankan rupees (LKR)</option><option value="USD">US dollars (USD)</option></select></label>
            <label className="block text-sm font-semibold text-navy-800">Valid until<input type="date" value={f.valid_until} onChange={(e) => set({ valid_until: e.target.value })} className={`${inputCls} mt-1`} /></label>
          </div>
          <label className="block text-sm font-semibold text-navy-800">Notes and conditions (the customer sees this)<textarea rows={4} maxLength={5000} value={f.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="e.g. payment steps, delivery time, what is included" className={`${inputCls} mt-1`} /></label>
        </div>
      </Card>
      <div aria-live="polite">{message && <Alert tone={message.tone}>{message.text}</Alert>}</div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" value="send" loading={save.isPending}>Save and send to customer</Button>
        <Button type="submit" value="save" variant="secondary" disabled={save.isPending}>Save draft</Button>
        {id && <Button variant="ghost" loading={remove.isPending} onClick={() => remove.mutate()} className="text-danger">Delete draft</Button>}
      </div>
    </form>
  )
}

function NewQuotation(props: MessageProps) {
  const [params] = useSearchParams()
  const lead = params.get('lead')
  const { data, isPending } = useQuery({
    queryKey: ['admin', 'lead', Number(lead)],
    queryFn: () => api.get<{ data: { id: number; name: string; email: string | null; phone: string | null; company: string | null; product: string | null } }>(`/admin/leads/${lead}`).then((r) => r.data),
    enabled: !!lead,
  })
  if (lead && isPending) return <p className="text-muted">Loading…</p>
  const start = data ? { ...emptyForm(), lead_id: data.id, name: data.name, email: data.email ?? '', phone: data.phone ?? '', company: data.company ?? '', title: data.product ?? '' } : emptyForm()
  return (
    <>
      <PageTitle title="New quotation" />
      <Editor start={start} id={null} {...props} />
    </>
  )
}

function ExistingQuotation({ id, user, message, setMessage }: { id: string; user: AdminUser } & MessageProps) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const key = ['admin', 'quotation', id]
  const canEdit = can(user, 'enquiries.manage')
  const { data: q, isError } = useQuery({ queryKey: key, queryFn: () => api.get<{ data: Detail }>(`/admin/quotations/${id}`).then((r) => r.data) })
  const [cancelling, setCancelling] = useState(false)
  const act = useMutation({
    mutationFn: (what: 'send' | 'cancel' | 'copy') => api.post<{ data: Detail }>(`/admin/quotations/${id}/${what}`).then((r) => r.data),
    onSuccess: (d, what) => {
      void qc.invalidateQueries({ queryKey: ['admin', 'quotations'] })
      setCancelling(false)
      qc.setQueryData(['admin', 'quotation', String(d.id)], d)
      setMessage({ tone: 'success', text: { copy: 'This is a new draft with the same details.', send: 'The email was sent again.', cancel: 'The quotation is cancelled.' }[what] })
      if (what === 'copy') navigate(`/admin/quotations/${d.id}`)
    },
    onError: (e) => {
      setCancelling(false)
      setMessage({ tone: 'error', text: errorText(e) })
    },
  })
  if (isError) return <Alert>This quotation could not be loaded.</Alert>
  if (!q) return <p className="text-muted">Loading…</p>

  if (q.status === 'draft' && canEdit)
    return (
      <>
        <PageTitle title={`${q.number} (draft)`} subtitle="Not sent yet. You can still change everything." />
        <Editor key={q.id} id={q.id} message={message} setMessage={setMessage} start={{ lead_id: q.lead_id, name: q.name, email: q.email, phone: q.phone ?? '', company: q.company ?? '', title: q.title, currency: q.currency, valid_until: q.valid_until ?? '', notes: q.notes ?? '', items: q.items }} />
      </>
    )

  const facts = [
    ['Sent', fmtDateTime(q.sent_at)],
    ['Opened', q.view_count > 0 ? `${q.view_count} ${q.view_count === 1 ? 'time' : 'times'}, last ${fmtDateTime(q.last_viewed_at)}` : 'Not yet'],
    ['Valid until', day(q.valid_until)],
    ...(q.answered_at ? [[q.status === 'accepted' ? 'Accepted' : 'Declined', `${fmtDateTime(q.answered_at)}${q.accepted_name ? ` by ${q.accepted_name}` : ''}`]] : []),
    ...(q.decline_reason ? [['Reason', q.decline_reason]] : []),
    ['Written by', q.created_by ?? '—'],
  ]
  return (
    <>
      <PageTitle
        title={`${q.number}: ${q.title}`}
        subtitle={`${q.name}${q.company ? `, ${q.company}` : ''} · ${q.email}${q.phone ? ` · ${q.phone}` : ''}`}
        actions={
          <>
            {q.url && <a href={`${q.url}?preview=1`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-line bg-white px-4 py-2.5 text-sm font-semibold text-navy-800 hover:bg-surface"><Eye className="size-4" aria-hidden="true" /> See customer’s page</a>}
            {canEdit && <Button variant="secondary" loading={act.isPending} onClick={() => act.mutate('copy')}><Copy className="size-4" aria-hidden="true" /> Make a copy</Button>}
            {canEdit && q.status === 'sent' && <Button variant="secondary" loading={act.isPending} onClick={() => act.mutate('send')}>Send email again</Button>}
            {canEdit && q.status === 'sent' && <Button variant="danger" onClick={() => setCancelling(true)}>Cancel</Button>}
          </>
        }
      />
      <div className="mb-5" aria-live="polite">{message && <Alert tone={message.tone}>{message.text}</Alert>}</div>
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <Card>
          <div className="overflow-x-auto p-5">
            <table className="w-full min-w-[30rem] text-sm">
              <thead className="border-b border-line text-left text-muted"><tr><th className="pb-2">Item</th><th className="pb-2 text-right">Quantity</th><th className="pb-2 text-right">Price</th><th className="pb-2 text-right">Total</th></tr></thead>
              <tbody className="divide-y divide-line">{q.items.map((i, n) => <tr key={n}><td className="py-2.5 whitespace-pre-line text-navy-800">{i.description}</td><td className="py-2.5 text-right tabular-nums">{i.quantity}</td><td className="py-2.5 text-right tabular-nums">{num.format(Number(i.unit_price))}</td><td className="py-2.5 text-right tabular-nums">{num.format(Number(i.quantity) * Number(i.unit_price))}</td></tr>)}</tbody>
              <tfoot><tr className="border-t border-line font-bold text-navy-800"><td className="pt-3" colSpan={3}>Total</td><td className="pt-3 text-right tabular-nums">{q.currency} {num.format(q.amount)}</td></tr></tfoot>
            </table>
            {q.notes && <p className="mt-5 rounded-xl bg-surface p-4 text-sm whitespace-pre-line text-navy-800">{q.notes}</p>}
          </div>
        </Card>
        <Card className="h-fit p-5 text-sm">
          <StatusBadge status={q.status === 'sent' ? 'quote_sent' : q.status} />
          <dl className="mt-4 space-y-3">{facts.map(([k, v]) => <div key={k}><dt className="text-xs font-semibold text-muted">{k}</dt><dd className="text-navy-800">{v}</dd></div>)}</dl>
          {q.lead_id && <Link to={`/admin/pipeline?lead=${q.lead_id}`} className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline">Open in sales pipeline <ExternalLink className="size-3" aria-hidden="true" /></Link>}
        </Card>
      </div>
      <ConfirmDialog open={cancelling} title="Cancel this quotation?" message="The customer will not be able to accept it any more." confirmLabel="Yes, cancel it" loading={act.isPending} onConfirm={() => act.mutate('cancel')} onCancel={() => setCancelling(false)} />
    </>
  )
}

export function QuotationPage({ user }: { user: AdminUser }) {
  const { id = '' } = useParams()
  const [message, setMessage] = useState<Message>(null)
  const props = { message, setMessage }
  return (
    <>
      <Link to="/admin/quotations" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:underline"><ArrowLeft className="size-4" aria-hidden="true" /> All quotations</Link>
      {id === 'new' ? <NewQuotation {...props} /> : <ExistingQuotation key={id} id={id} user={user} {...props} />}
    </>
  )
}
