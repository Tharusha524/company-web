import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Download, Plus, Search, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '@/lib/api'
import { RichTextEditor } from '../content/RichTextEditor'
import { Alert, Button, Card, CardHeader, ConfirmDialog, EmptyRow, PageTitle, StatusBadge, Tabs } from '../ui/AdminUi'
import { errorText } from '../ui/errorText'
import { fmtDateTime } from '../ui/format'
import { inputCls } from '../ui/styles'

interface Campaign {
  id: number
  subject: string
  status: 'draft' | 'scheduled' | 'sending' | 'sent'
  scheduled_at: string | null
  sent_at: string | null
  created_at: string
  sent: number
  waiting: number
  failed: number
}
interface CampaignDetail extends Campaign {
  body: string
  button_text: string | null
  button_url: string | null
}
interface Overview {
  data: Campaign[]
  subscribers: { subscribed: number; pending: number; new_this_month: number }
}
const overviewKey = ['admin', 'newsletter']
const useOverview = () => useQuery({ queryKey: overviewKey, queryFn: () => api.get<Overview>('/admin/newsletter'), refetchInterval: (q) => (q.state.data?.data.some((c) => c.status === 'sending') ? 15_000 : false) })
type Message = { tone: 'success' | 'error'; text: string } | null
/** The message lives in the page, because the form is made again after the first save. */
type MessageProps = { message: Message; setMessage: (m: Message) => void }
const th = 'px-4 py-3'
const thead = 'bg-surface text-left text-xs font-semibold tracking-wide text-muted uppercase'

function Subscribers() {
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [removing, setRemoving] = useState<{ id: number; email: string } | null>(null)
  const { data, isPending } = useQuery({
    queryKey: ['admin', 'newsletter-subscribers', search.trim(), page],
    queryFn: () => api.get<{ data: { id: number; email: string; status: string; created_at: string; confirmed_at: string | null }[]; meta: { page: number; pages: number; total: number } }>(`/admin/newsletter/subscribers?${new URLSearchParams({ page: String(page), ...(search.trim() ? { search: search.trim() } : {}) })}`),
  })
  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/admin/newsletter/subscribers/${id}`),
    onSuccess: () => {
      setRemoving(null)
      void qc.invalidateQueries({ queryKey: ['admin', 'newsletter-subscribers'] })
      void qc.invalidateQueries({ queryKey: overviewKey })
    },
  })
  const label: Record<string, string> = { pending: 'Not confirmed yet', subscribed: 'Receives emails', unsubscribed: 'Stopped' }
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <label className="relative w-full max-w-xs"><span className="sr-only">Search email</span><Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden="true" /><input type="search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} placeholder="Search email…" className={`${inputCls} pl-9`} /></label>
        <a href="/api/v1/admin/newsletter/subscribers/export" className="inline-flex items-center gap-2 rounded-lg border border-line bg-white px-4 py-2.5 text-sm font-semibold text-navy-800 hover:bg-surface"><Download className="size-4" aria-hidden="true" /> Download list (Excel)</a>
      </div>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[36rem] text-sm">
          <thead className={thead}><tr><th className={th}>Email</th><th className={th}>Status</th><th className={th}>Signed up</th><th className={th} /></tr></thead>
          <tbody className="divide-y divide-line">
            {isPending && <EmptyRow colSpan={4}>Loading…</EmptyRow>}
            {data?.data.length === 0 && <EmptyRow colSpan={4}>Nobody here yet. The sign-up form is at the bottom of every website page.</EmptyRow>}
            {data?.data.map((s) => (
              <tr key={s.id}><td className={`${th} font-medium text-navy-800`}>{s.email}</td><td className={th}>{label[s.status]}</td><td className={`${th} text-muted`}>{fmtDateTime(s.created_at)}</td><td className={`${th} text-right`}><button type="button" aria-label={`Delete ${s.email}`} onClick={() => setRemoving(s)} className="grid size-9 place-items-center rounded-lg text-danger hover:bg-danger/10"><Trash2 className="size-4" /></button></td></tr>
            ))}
          </tbody>
        </table>
      </Card>
      {data && data.meta.pages > 1 && (
        <div className="mt-4 flex items-center justify-end gap-3 text-sm"><Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Back</Button><span className="text-muted">Page {data.meta.page} of {data.meta.pages}</span><Button variant="secondary" disabled={page >= data.meta.pages} onClick={() => setPage(page + 1)}>Next</Button></div>
      )}
      <ConfirmDialog open={!!removing} title="Delete this person?" message={`${removing?.email} is removed from the list.`} loading={remove.isPending} onConfirm={() => removing && remove.mutate(removing.id)} onCancel={() => setRemoving(null)} />
    </>
  )
}

export function NewslettersPage() {
  const [tab, setTab] = useState<'emails' | 'people'>('emails')
  const { data, isPending } = useOverview()
  return (
    <>
      <PageTitle title="Newsletter" subtitle="Email tips and news to people who signed up on the website." actions={<Link to="/admin/newsletter/new" className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"><Plus className="size-4" aria-hidden="true" /> Write a newsletter</Link>} />
      {data && (
        <div className="mb-5 grid gap-4 sm:grid-cols-3">
          {[['People who receive it', data.subscribers.subscribed], ['New this month', data.subscribers.new_this_month], ['Not confirmed yet', data.subscribers.pending]].map(([l, v]) => <Card key={l} className="p-4"><p className="font-display text-2xl font-bold text-navy-800 tabular-nums">{v}</p><p className="text-sm text-muted">{l}</p></Card>)}
        </div>
      )}
      <div className="mb-5"><Tabs label="Newsletter" value={tab} onChange={setTab} items={[{ value: 'emails', label: 'Newsletters' }, { value: 'people', label: 'People' }]} /></div>
      {tab === 'people' ? (
        <Subscribers />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-sm">
            <thead className={thead}><tr><th className={th}>Subject</th><th className={th}>Status</th><th className={th}>When</th><th className={`${th} text-right`}>Sent to</th></tr></thead>
            <tbody className="divide-y divide-line">
              {isPending && <EmptyRow colSpan={4}>Loading…</EmptyRow>}
              {data?.data.length === 0 && <EmptyRow colSpan={4}>No newsletters yet. Write your first one.</EmptyRow>}
              {data?.data.map((c) => (
                <tr key={c.id} className="hover:bg-surface/60"><td className={th}><Link to={`/admin/newsletter/${c.id}`} className="font-semibold text-navy-800 hover:text-teal-700">{c.subject}</Link></td><td className={th}><StatusBadge status={c.status} /></td><td className={`${th} text-muted`}>{fmtDateTime(c.sent_at ?? c.scheduled_at ?? c.created_at)}</td><td className={`${th} text-right tabular-nums`}>{c.status === 'draft' || c.status === 'scheduled' ? '—' : c.status === 'sending' ? `${c.sent} of ${c.sent + c.waiting + c.failed}` : c.sent}</td></tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  )
}

function Editor({ start, message, setMessage }: { start: CampaignDetail | null } & MessageProps) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const people = useOverview().data?.subscribers.subscribed ?? 0
  const [f, setF] = useState({ subject: start?.subject ?? '', body: start?.body ?? '', button_text: start?.button_text ?? '', button_url: start?.button_url ?? '' })
  const [when, setWhen] = useState('')
  const [asking, setAsking] = useState(false)
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }))

  const run = useMutation({
    mutationFn: async (what: 'save' | 'test' | 'send') => {
      const body = { ...f, button_text: f.button_text || null, button_url: f.button_url || null }
      const saved = (start ? await api.put<{ data: CampaignDetail }>(`/admin/newsletter/${start.id}`, body) : await api.post<{ data: CampaignDetail }>('/admin/newsletter', body)).data
      try {
        if (what === 'test') return { saved, text: (await api.post<{ message: string }>(`/admin/newsletter/${saved.id}/test`)).message }
        // The time is typed in the staff member's own clock; send it with its time zone.
        if (what === 'send') return { saved: (await api.post<{ data: CampaignDetail }>(`/admin/newsletter/${saved.id}/send`, { scheduled_at: when ? new Date(when).toISOString() : null })).data, text: null }
        return { saved, text: 'Draft saved.' }
      } finally {
        if (!start) navigate(`/admin/newsletter/${saved.id}`, { replace: true })
      }
    },
    onSuccess: ({ saved, text }) => {
      setAsking(false)
      setMessage(text ? { tone: 'success', text } : null)
      qc.setQueryData(['admin', 'newsletter', String(saved.id)], saved)
      void qc.invalidateQueries({ queryKey: overviewKey, exact: true })
    },
    onError: (e) => {
      setAsking(false)
      setMessage({ tone: 'error', text: errorText(e) })
    },
  })
  const remove = useMutation({
    mutationFn: () => api.delete(`/admin/newsletter/${start!.id}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: overviewKey, exact: true })
      navigate('/admin/newsletter')
    },
  })
  const ready = f.subject.trim() !== '' && f.body.replace(/<[^>]*>/g, '').trim() !== ''

  return (
    <div className="space-y-6">
      <Card>
        <div className="space-y-5 p-5">
          <label className="block text-sm font-semibold text-navy-800">Subject (people see this first)<input value={f.subject} maxLength={150} onChange={(e) => set({ subject: e.target.value })} placeholder="e.g. 3 ways to count stock faster" className={`${inputCls} mt-1`} /></label>
          <div><p className="mb-1 text-sm font-semibold text-navy-800">Message</p><RichTextEditor id="newsletter-body" label="Message" value={f.body} onChange={(body) => set({ body })} /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold text-navy-800">Button text (optional)<input value={f.button_text} maxLength={60} onChange={(e) => set({ button_text: e.target.value })} placeholder="e.g. Read more" className={`${inputCls} mt-1`} /></label>
            <label className="block text-sm font-semibold text-navy-800">Button link (optional)<input type="url" value={f.button_url} onChange={(e) => set({ button_url: e.target.value })} placeholder="https://dio.lk/insights/…" className={`${inputCls} mt-1`} /></label>
          </div>
          <p className="text-xs text-muted">An unsubscribe link is added to every email automatically.</p>
        </div>
      </Card>
      <Card>
        <CardHeader title="Send" subtitle={`${people} ${people === 1 ? 'person receives' : 'people receive'} it. Emails go out in small groups, a few every minute.`} />
        <div className="flex flex-wrap items-end gap-3 p-5">
          <label className="text-sm font-semibold text-navy-800">Send later (empty = now)<input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className={`${inputCls} mt-1`} /></label>
          <Button disabled={!ready || people === 0} onClick={() => setAsking(true)}>{when ? 'Schedule' : 'Send now'}</Button>
          <Button variant="secondary" disabled={!ready} loading={run.isPending} onClick={() => run.mutate('test')}>Send me a test</Button>
          <Button variant="secondary" disabled={!ready} loading={run.isPending} onClick={() => run.mutate('save')}>Save draft</Button>
          {start && <Button variant="ghost" className="text-danger" loading={remove.isPending} onClick={() => remove.mutate()}>Delete</Button>}
        </div>
        <div aria-live="polite">{message && <div className="px-5 pb-5"><Alert tone={message.tone}>{message.text}</Alert></div>}</div>
      </Card>
      <ConfirmDialog open={asking} title={when ? 'Schedule this newsletter?' : 'Send this newsletter now?'} message={`“${f.subject}” goes to ${people} ${people === 1 ? 'person' : 'people'}${when ? ` on ${new Date(when).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}` : ''}. Sent emails cannot be taken back.`} confirmLabel={when ? 'Yes, schedule' : 'Yes, send'} loading={run.isPending} onConfirm={() => run.mutate('send')} onCancel={() => setAsking(false)} />
    </div>
  )
}

export function NewsletterEditPage() {
  const { id = '' } = useParams()
  const isNew = id === 'new'
  const [message, setMessage] = useState<Message>(null)
  const qc = useQueryClient()
  const key = ['admin', 'newsletter', id]
  const { data: c } = useQuery({ queryKey: key, queryFn: () => api.get<{ data: CampaignDetail }>(`/admin/newsletter/${id}`).then((r) => r.data), enabled: !isNew, refetchInterval: (q) => (q.state.data?.status === 'sending' ? 15_000 : false) })
  const stop = useMutation({
    mutationFn: () => api.post<{ data: CampaignDetail }>(`/admin/newsletter/${id}/unschedule`).then((r) => r.data),
    onSuccess: (d) => {
      qc.setQueryData(key, d)
      void qc.invalidateQueries({ queryKey: overviewKey, exact: true })
    },
  })
  const editable = isNew || c?.status === 'draft'
  return (
    <>
      <Link to="/admin/newsletter" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:underline"><ArrowLeft className="size-4" aria-hidden="true" /> All newsletters</Link>
      <PageTitle title={isNew ? 'New newsletter' : (c?.subject ?? '…')} />
      {!isNew && !c && <p className="text-muted">Loading…</p>}
      {editable && <Editor key={isNew ? 'new' : id} start={c ?? null} message={message} setMessage={setMessage} />}
      {c && !editable && (
        <div className="space-y-5">
          {c.status === 'scheduled' && <Alert tone="info">This newsletter goes out on {fmtDateTime(c.scheduled_at)}. <button type="button" onClick={() => stop.mutate()} className="font-semibold underline">Stop it and edit</button></Alert>}
          {c.status === 'sending' && <Alert tone="info">Sending: {c.sent} of {c.sent + c.waiting + c.failed} emails are out.</Alert>}
          {c.status === 'sent' && <Alert tone="success">Sent to {c.sent} {c.sent === 1 ? 'person' : 'people'} on {fmtDateTime(c.sent_at)}.{c.failed > 0 ? ` ${c.failed} could not be sent.` : ''}</Alert>}
          {stop.isError && <Alert>{errorText(stop.error)}</Alert>}
          {/* Cleaned on the server when it was saved. */}
          <Card className="prose max-w-none p-6 text-navy-800"><div dangerouslySetInnerHTML={{ __html: c.body }} /></Card>
        </div>
      )}
    </>
  )
}
