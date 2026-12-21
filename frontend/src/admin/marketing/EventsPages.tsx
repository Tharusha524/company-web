import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Download, ExternalLink, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '@/lib/api'
import { RichTextEditor } from '../content/RichTextEditor'
import { Alert, Button, Card, CardHeader, ConfirmDialog, EmptyRow, PageTitle, StatusBadge } from '../ui/AdminUi'
import { errorText } from '../ui/errorText'
import { fmtDateTime } from '../ui/format'
import { inputCls } from '../ui/styles'

interface Workshop {
  id: number
  title: string
  slug: string
  language: 'en' | 'si' | 'ta'
  summary: string | null
  description: string | null
  speaker: string | null
  starts_at: string
  duration_minutes: number
  capacity: number | null
  join_url: string | null
  recording_url: string | null
  status: 'draft' | 'published' | 'cancelled'
  is_past: boolean
  registrations_count: number
}
interface WorkshopDetail extends Workshop {
  registrations: { id: number; name: string; email: string; phone: string | null; company: string | null; lead_id: number | null; created_at: string }[]
}
type Message = { tone: 'success' | 'error'; text: string } | null
/** The message lives in the page, because the form is made again after the first save. */
type MessageProps = { message: Message; setMessage: (m: Message) => void }
const th = 'px-4 py-3'
const thead = 'bg-surface text-left text-xs font-semibold tracking-wide text-muted uppercase'
/** The time is Sri Lanka time, exactly as typed. */
const showTime = (local: string) => new Date(`${local}:00`).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })

export function EventsPage() {
  const { data, isPending } = useQuery({ queryKey: ['admin', 'events'], queryFn: () => api.get<{ data: Workshop[] }>('/admin/events').then((r) => r.data) })
  return (
    <>
      <PageTitle title="Online workshops" subtitle="Free online sessions. People register on the website and get the link and reminders by email." actions={<Link to="/admin/events/new" className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"><Plus className="size-4" aria-hidden="true" /> New workshop</Link>} />
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[40rem] text-sm">
          <thead className={thead}><tr><th className={th}>Workshop</th><th className={th}>When</th><th className={th}>Status</th><th className={`${th} text-right`}>Registered</th></tr></thead>
          <tbody className="divide-y divide-line">
            {isPending && <EmptyRow colSpan={4}>Loading…</EmptyRow>}
            {data?.length === 0 && <EmptyRow colSpan={4}>No workshops yet.</EmptyRow>}
            {data?.map((w) => (
              <tr key={w.id} className="hover:bg-surface/60"><td className={th}><Link to={`/admin/events/${w.id}`} className="font-semibold text-navy-800 hover:text-teal-700">{w.title}</Link></td><td className={`${th} text-muted`}>{showTime(w.starts_at)}</td><td className={th}><StatusBadge status={w.status === 'published' && w.is_past ? 'completed' : w.status} /></td><td className={`${th} text-right tabular-nums`}>{w.registrations_count}{w.capacity ? ` of ${w.capacity}` : ''}</td></tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  )
}

function Editor({ w, message, setMessage }: { w: WorkshopDetail | null } & MessageProps) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [f, setF] = useState({
    title: w?.title ?? '', language: w?.language ?? 'en', summary: w?.summary ?? '', description: w?.description ?? '', speaker: w?.speaker ?? '', starts_at: w?.starts_at ?? '',
    duration_minutes: String(w?.duration_minutes ?? 60), capacity: w?.capacity ? String(w.capacity) : '', join_url: w?.join_url ?? '', recording_url: w?.recording_url ?? '',
  })
  const [cancelling, setCancelling] = useState(false)
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }))
  const people = w?.registrations_count ?? 0

  const save = useMutation({
    mutationFn: (status: Workshop['status']) => {
      const body = { ...Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v === '' ? null : v])), status }
      return (w ? api.put<{ data: WorkshopDetail }>(`/admin/events/${w.id}`, body) : api.post<{ data: WorkshopDetail }>('/admin/events', body)).then((r) => r.data)
    },
    onSuccess: (d) => {
      setCancelling(false)
      setMessage({ tone: 'success', text: d.status === 'published' ? 'Saved. The workshop is on the website.' : d.status === 'cancelled' ? 'The workshop is cancelled. Registered people get an email.' : 'Draft saved.' })
      qc.setQueryData(['admin', 'event', String(d.id)], d)
      void qc.invalidateQueries({ queryKey: ['admin', 'events'] })
      void qc.invalidateQueries({ queryKey: ['settings'] })
      if (!w) navigate(`/admin/events/${d.id}`, { replace: true })
    },
    onError: (e) => {
      setCancelling(false)
      setMessage({ tone: 'error', text: errorText(e) })
    },
  })
  const remove = useMutation({
    mutationFn: () => api.delete(`/admin/events/${w!.id}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'events'] })
      navigate('/admin/events')
    },
    onError: (e) => setMessage({ tone: 'error', text: errorText(e) }),
  })
  const field = (k: keyof typeof f, label: string, props: React.InputHTMLAttributes<HTMLInputElement> & { help?: string } = {}) => {
    const { help, ...rest } = props
    return <label className="block text-sm font-semibold text-navy-800">{label}<input value={f[k]} onChange={(e) => set({ [k]: e.target.value })} className={`${inputCls} mt-1`} {...rest} />{help && <span className="mt-1 block text-xs font-normal text-muted">{help}</span>}</label>
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); save.mutate((e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'draft' ? 'draft' : 'published') }} className="space-y-6">
      <Card>
        <div className="grid gap-5 p-5 sm:grid-cols-2">
          <div className="sm:col-span-2">{field('title', 'Title', { required: true, maxLength: 191, placeholder: 'e.g. Payroll without mistakes, in 30 minutes' })}</div>
          {field('starts_at', 'Date and time (Sri Lanka)', { required: true, type: 'datetime-local' })}
          {field('duration_minutes', 'Length (minutes)', { required: true, type: 'number', min: 10, max: 600 })}
          <label className="block text-sm font-semibold text-navy-800">Language<select value={f.language} onChange={(e) => set({ language: e.target.value as Workshop['language'] })} className={`${inputCls} mt-1`}><option value="en">English</option><option value="si">Sinhala</option><option value="ta">Tamil</option></select></label>
          {field('speaker', 'Speaker (optional)', { maxLength: 150 })}
          {field('join_url', 'Link to join (Zoom, Google Meet, Teams)', { type: 'url', placeholder: 'https://', help: 'Never shown on the website. Only registered people get it by email.' })}
          {field('capacity', 'Number of seats (optional)', { type: 'number', min: 1, help: 'Empty = no limit.' })}
          <div className="sm:col-span-2">{field('summary', 'Short text (shown in the list)', { maxLength: 500 })}</div>
          <div className="sm:col-span-2"><p className="mb-1 text-sm font-semibold text-navy-800">What people will learn</p><RichTextEditor id="event-description" label="What people will learn" value={f.description} onChange={(description) => set({ description })} /></div>
          <div className="sm:col-span-2">{field('recording_url', 'Recording (after the workshop)', { type: 'url', placeholder: 'https://www.youtube.com/…', help: 'A YouTube link plays on the website.' })}</div>
        </div>
      </Card>
      {people > 0 && w?.status === 'published' && !w.is_past && <Alert tone="info">{people} {people === 1 ? 'person is' : 'people are'} registered. If you change the time or the link, they get an email.</Alert>}
      <div aria-live="polite">{message && <Alert tone={message.tone}>{message.text}</Alert>}</div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" value="publish" loading={save.isPending}>{w?.status === 'published' ? 'Save changes' : 'Publish on website'}</Button>
        {(!w || w.status !== 'published' || people === 0) && <Button type="submit" value="draft" variant="secondary" disabled={save.isPending}>Save as draft (hidden)</Button>}
        {w?.status === 'published' && !w.is_past && <Button variant="danger" onClick={() => setCancelling(true)}>Cancel workshop</Button>}
        {w && people === 0 && <Button variant="ghost" className="text-danger" loading={remove.isPending} onClick={() => remove.mutate()}>Delete</Button>}
      </div>
      <ConfirmDialog open={cancelling} title="Cancel this workshop?" message={people > 0 ? `${people} registered ${people === 1 ? 'person gets' : 'people get'} an email about it.` : 'Nobody has registered yet.'} confirmLabel="Yes, cancel it" loading={save.isPending} onConfirm={() => save.mutate('cancelled')} onCancel={() => setCancelling(false)} />
    </form>
  )
}

export function EventEditPage() {
  const { id = '' } = useParams()
  const isNew = id === 'new'
  const [message, setMessage] = useState<Message>(null)
  const { data: w } = useQuery({ queryKey: ['admin', 'event', id], queryFn: () => api.get<{ data: WorkshopDetail }>(`/admin/events/${id}`).then((r) => r.data), enabled: !isNew })
  return (
    <>
      <Link to="/admin/events" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:underline"><ArrowLeft className="size-4" aria-hidden="true" /> All workshops</Link>
      <PageTitle title={isNew ? 'New workshop' : (w?.title ?? '…')} actions={w && w.status !== 'draft' ? <a href={`/events/${w.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:underline">See on website <ExternalLink className="size-3.5" aria-hidden="true" /></a> : undefined} />
      {(isNew || w) && <Editor key={isNew ? 'new' : `${id}-${w?.status}`} w={w ?? null} message={message} setMessage={setMessage} />}
      {w && w.registrations.length > 0 && (
        <Card className="mt-6">
          <CardHeader title={`Registered (${w.registrations_count})`} action={<a href={`/api/v1/admin/events/${w.id}/export`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:underline"><Download className="size-4" aria-hidden="true" /> Download (Excel)</a>} />
          <div className="overflow-x-auto"><table className="w-full min-w-[40rem] text-sm"><thead className={thead}><tr><th className={th}>Name</th><th className={th}>Email</th><th className={th}>Phone</th><th className={th}>Registered</th></tr></thead><tbody className="divide-y divide-line">{w.registrations.map((r) => <tr key={r.id}><td className={`${th} font-medium text-navy-800`}>{r.name}{r.company && <span className="block text-xs font-normal text-muted">{r.company}</span>}</td><td className={th}>{r.email}</td><td className={th}>{r.phone ?? '—'}</td><td className={`${th} text-muted`}>{fmtDateTime(r.created_at)}</td></tr>)}</tbody></table></div>
        </Card>
      )}
    </>
  )
}
