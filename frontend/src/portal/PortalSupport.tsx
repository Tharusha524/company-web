import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, CalendarCheck, MapPin, Monitor, Paperclip, Phone, Plus, Star } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { api, ApiError } from '@/lib/api'
import { useProducts } from '@/lib/queries'
import { Pill } from './PortalPages'
import { longDate, portalButton, portalCard, portalField, portalLabel, when } from './ui'

interface TicketRow { id: number; subject: string; priority: string; status: string; product: string | null; last_reply_at: string | null; created_at: string }
interface TicketView extends TicketRow { rating: number | null; rating_comment: string | null; messages: { id: number; body: string; from: 'you' | 'dio'; author: string | null; attachment: string | null; created_at: string }[] }

const errorText = (e: unknown, fallback: string) => (e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : fallback)

export function SupportPage() {
  const { data = [] } = useQuery({ queryKey: ['portal', 'tickets'], queryFn: () => api.get<{ data: TicketRow[] }>('/portal/tickets').then((r) => r.data) })
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="font-display text-3xl font-bold">Support</h1><p className="text-white/60">Ask our team for help. We reply by email and here.</p></div>
        <Link to="/portal/support/new" className={portalButton}><Plus className="size-4" aria-hidden="true" /> New request</Link>
      </div>
      <p className="text-sm text-white/60">Tip: many answers are in the <Link to="/help" className="text-teal-300 underline">help centre</Link>.</p>
      {data.length === 0 && <p className="text-white/60">No support requests yet.</p>}
      <ul className="space-y-3">
        {data.map((t) => (
          <li key={t.id}>
            <Link to={`/portal/support/${t.id}`} className={`${portalCard} flex flex-wrap items-center gap-3 p-4 transition hover:border-teal-400/40`}>
              <span className="min-w-0 flex-1"><span className="block font-semibold">#{t.id} {t.subject}</span><span className="text-xs text-white/50">{t.product ? `${t.product} · ` : ''}updated {longDate(t.last_reply_at)}</span></span>
              <Pill status={t.status} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function NewTicketPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { data: products = [] } = useProducts()
  const [error, setError] = useState<string | null>(null)
  const create = useMutation({
    mutationFn: (fd: FormData) => api.post<{ data: TicketView }>('/portal/tickets', fd).then((r) => r.data),
    onSuccess: (t) => {
      void qc.invalidateQueries({ queryKey: ['portal'] })
      navigate(`/portal/support/${t.id}`)
    },
    onError: (e) => setError(errorText(e, 'Could not send your request.')),
  })
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)
    const fd = new FormData(e.currentTarget)
    if (!(fd.get('attachment') as File | null)?.size) fd.delete('attachment')
    create.mutate(fd)
  }
  return (
    <div className="max-w-2xl space-y-6">
      <Link to="/portal/support" className="inline-flex items-center gap-1 text-sm font-semibold text-teal-300 hover:underline"><ArrowLeft className="size-4" aria-hidden="true" /> Support</Link>
      <h1 className="font-display text-3xl font-bold">New support request</h1>
      <form onSubmit={submit} className={`${portalCard} space-y-4`}>
        <div><label htmlFor="t-subject" className={portalLabel}>What is the problem? (short)</label><input id="t-subject" name="subject" defaultValue={params.get('subject')?.slice(0, 191) ?? ''} required minLength={4} maxLength={191} placeholder="e.g. Receipt printer not printing" className={portalField} /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label htmlFor="t-product" className={portalLabel}>System</label><select id="t-product" name="product" className={portalField}><option value="">Not sure / other</option>{products.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}</select></div>
          <div><label htmlFor="t-priority" className={portalLabel}>How urgent?</label>
            <select id="t-priority" name="priority" defaultValue="normal" className={portalField}>
              <option value="low">Low — a question</option><option value="normal">Normal</option><option value="high">High — work is slowed down</option><option value="urgent">Urgent — we cannot work</option>
            </select>
          </div>
        </div>
        <div><label htmlFor="t-body" className={portalLabel}>Tell us more</label><textarea id="t-body" name="body" required minLength={10} rows={6} placeholder="What happened, when, and any error message you saw." className={portalField} /></div>
        <div><label htmlFor="t-file" className={portalLabel}>Screenshot or file (optional — PDF, Word, Excel, JPG, PNG, up to 10 MB)</label><input id="t-file" name="attachment" type="file" className="text-sm text-white/70" /></div>
        {error && <p role="alert" className="rounded-xl bg-rose-500/10 p-3 text-sm text-rose-200">{error}</p>}
        <button type="submit" disabled={create.isPending} className={portalButton}>{create.isPending ? 'Sending…' : 'Send request'}</button>
      </form>
    </div>
  )
}

/** Stars for a finished request. */
function RateTicket({ ticket, onSaved }: { ticket: TicketView; onSaved: (t: TicketView) => void }) {
  const [stars, setStars] = useState(ticket.rating ?? 0)
  const [comment, setComment] = useState(ticket.rating_comment ?? '')
  const [editing, setEditing] = useState(ticket.rating === null)
  const save = useMutation({
    mutationFn: () => api.post<{ data: TicketView }>(`/portal/tickets/${ticket.id}/rate`, { rating: stars, comment }).then((r) => r.data),
    onSuccess: (d) => { setEditing(false); onSaved(d) },
  })
  return (
    <section aria-label="Rate our support" className="rounded-3xl border border-teal-400/30 bg-teal-500/10 p-6">
      <h2 className="font-display text-lg font-bold">{editing ? 'How did we do?' : 'Thank you for your rating'}</h2>
      <div role="radiogroup" aria-label="Stars" className="mt-3 flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={n === 1 ? '1 star' : `${n} stars`} disabled={!editing} onClick={() => setStars(n)} className="rounded-lg p-1 transition enabled:hover:scale-110">
            <Star aria-hidden="true" className={`size-8 ${n <= stars ? 'fill-amber-400 text-amber-400' : 'text-white/35'}`} />
          </button>
        ))}
      </div>
      {editing && stars > 0 && (
        <div className="mt-4 space-y-3">
          <label htmlFor="rate-comment" className={portalLabel}>{stars <= 3 ? 'What could we do better? (optional)' : 'Anything to add? (optional)'}</label>
          <textarea id="rate-comment" rows={2} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} className={portalField} />
          <button type="button" disabled={save.isPending} onClick={() => save.mutate()} className={portalButton}>Send my rating</button>
          {save.isError && <p role="alert" className="text-sm text-rose-200">{errorText(save.error, 'Could not save. Please try again.')}</p>}
        </div>
      )}
      {!editing && <button type="button" onClick={() => setEditing(true)} className="mt-2 text-sm font-semibold text-teal-300 hover:underline">Change</button>}
    </section>
  )
}

export function TicketPage() {
  const { id = '' } = useParams()
  const qc = useQueryClient()
  const key = ['portal', 'ticket', id]
  const [error, setError] = useState<string | null>(null)
  const { data: t } = useQuery({ queryKey: key, queryFn: () => api.get<{ data: TicketView }>(`/portal/tickets/${id}`).then((r) => r.data) })
  const reply = useMutation({
    mutationFn: (fd: FormData) => api.post<{ data: TicketView }>(`/portal/tickets/${id}/reply`, fd).then((r) => r.data),
    onSuccess: (d) => { qc.setQueryData(key, d); setError(null) },
    onError: (e) => setError(errorText(e, 'Could not send.')),
  })
  const close = useMutation({ mutationFn: () => api.post<{ data: TicketView }>(`/portal/tickets/${id}/close`).then((r) => r.data), onSuccess: (d) => qc.setQueryData(key, d) })
  if (!t) return <p className="text-white/60">Loading…</p>

  return (
    <div className="max-w-3xl space-y-6">
      <Link to="/portal/support" className="inline-flex items-center gap-1 text-sm font-semibold text-teal-300 hover:underline"><ArrowLeft className="size-4" aria-hidden="true" /> Support</Link>
      <div className="flex flex-wrap items-center gap-3"><h1 className="font-display text-2xl font-bold">#{t.id} {t.subject}</h1><Pill status={t.status} /></div>
      <ol className="space-y-3">
        {t.messages.map((m) => (
          <li key={m.id} className={`rounded-3xl p-5 ${m.from === 'you' ? 'border border-white/10 bg-[#0f2236]' : 'ml-6 border border-teal-400/25 bg-teal-500/10'}`}>
            <p className="mb-1 text-xs font-semibold text-white/50">{m.from === 'you' ? 'You' : m.author ?? 'DIO Solutions'} · {new Date(m.created_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</p>
            <p className="whitespace-pre-line text-white/85">{m.body}</p>
            {m.attachment && <a href={`/api/v1/portal/tickets/${t.id}/messages/${m.id}/attachment`} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-teal-300 hover:underline"><Paperclip className="size-4" aria-hidden="true" />{m.attachment}</a>}
          </li>
        ))}
      </ol>
      {t.status === 'closed' && <RateTicket key={t.id} ticket={t} onSaved={(d) => qc.setQueryData(key, d)} />}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const form = e.currentTarget
          const fd = new FormData(form)
          if (!(fd.get('attachment') as File | null)?.size) fd.delete('attachment')
          reply.mutate(fd, { onSuccess: () => form.reset() })
        }}
        className={`${portalCard} space-y-3`}
      >
        <label htmlFor="r-body" className={portalLabel}>{t.status === 'closed' ? 'Reply to reopen this request' : 'Your reply'}</label>
        <textarea id="r-body" name="body" required rows={4} className={portalField} />
        <input name="attachment" type="file" aria-label="Attach a file" className="text-sm text-white/70" />
        {error && <p role="alert" className="rounded-xl bg-rose-500/10 p-3 text-sm text-rose-200">{error}</p>}
        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={reply.isPending} className={portalButton}>Send reply</button>
          {t.status !== 'closed' && <button type="button" onClick={() => close.mutate()} className="rounded-full border border-white/15 px-5 py-2.5 text-sm font-semibold hover:bg-white/10">My problem is solved — close it</button>}
        </div>
      </form>
    </div>
  )
}

interface Training { id: number; starts_at: string; duration_minutes: number; mode: 'online' | 'onsite' | 'phone'; status: string; product: string | null; notes: string | null; can_cancel: boolean }
const MODES = [{ value: 'online', label: 'Online', icon: Monitor }, { value: 'onsite', label: 'At our business', icon: MapPin }, { value: 'phone', label: 'Phone', icon: Phone }] as const
const dayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
const to12h = (hhmm: string) => { const [h = 0, m = 0] = hhmm.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}` }

/** Staff training sessions, booked on the same calendar as demos. */
export function TrainingPage() {
  const qc = useQueryClient()
  const { data: products = [] } = useProducts()
  const { data } = useQuery({ queryKey: ['portal', 'trainings'], queryFn: () => api.get<{ data: Training[]; slots: { enabled: boolean; slot_minutes: number; days: { date: string; slots: string[] }[] } }>('/portal/trainings') })
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [mode, setMode] = useState<'online' | 'onsite' | 'phone'>('onsite')
  const [error, setError] = useState<string | null>(null)
  const [booked, setBooked] = useState<string | null>(null)
  const refresh = () => void qc.invalidateQueries({ queryKey: ['portal'] })
  const book = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.post<{ data: Training }>('/portal/trainings', body).then((r) => r.data),
    onSuccess: (b) => { setBooked(b.starts_at); setDate(''); setTime(''); refresh() },
    onError: (e) => setError(errorText(e, 'Could not book.')),
  })
  const cancel = useMutation({ mutationFn: (id: number) => api.post(`/portal/trainings/${id}/cancel`), onSuccess: refresh })
  const day = data?.slots.days.find((d) => d.date === date)
  const chip = (on: boolean) => `rounded-2xl border px-4 py-2.5 text-sm font-semibold transition ${on ? 'border-teal-400 bg-teal-500 text-navy-950' : 'border-white/10 bg-white/[0.04] hover:border-teal-400/50'}`

  return (
    <div className="space-y-8">
      <div><h1 className="font-display text-3xl font-bold">Training</h1><p className="text-white/60">Book a session to train new staff or learn new features.</p></div>
      {booked && <p role="status" className="flex items-center gap-2 rounded-2xl bg-emerald-500/10 p-4 text-emerald-200"><CalendarCheck className="size-5" aria-hidden="true" /> Booked for {when(booked)}. We emailed you the details.</p>}
      {data && data.data.length > 0 && (
        <ul className="space-y-3">
          {data.data.map((b) => (
            <li key={b.id} className={`${portalCard} flex flex-wrap items-center gap-3 p-4`}>
              <span className="min-w-0 flex-1"><span className="block font-semibold">{when(b.starts_at)}</span><span className="text-xs text-white/50">{MODES.find((m) => m.value === b.mode)?.label}{b.product ? ` · ${b.product}` : ''} · {b.duration_minutes} min</span></span>
              <Pill status={b.status} />
              {b.can_cancel && <button type="button" onClick={() => cancel.mutate(b.id)} className="text-sm font-semibold text-white/70 hover:text-white">Cancel</button>}
            </li>
          ))}
        </ul>
      )}
      {data && (!data.slots.enabled || data.slots.days.length === 0 ? (
        <p className="text-white/60">No free times right now. Please open a support request and we will arrange training with you.</p>
      ) : (
        <form
          className={`${portalCard} min-w-0 space-y-6`}
          onSubmit={(e) => {
            e.preventDefault()
            const f = new FormData(e.currentTarget)
            setError(null)
            book.mutate({ date, time, mode, product: f.get('product') || null, notes: f.get('notes') || null })
          }}
        >
          <h2 className="font-display text-lg font-bold">Book a training session</h2>
          <fieldset className="min-w-0"><legend className={portalLabel}>Day</legend>
            <div className="flex gap-2 overflow-x-auto pb-2">{data.slots.days.map((d) => <button key={d.date} type="button" aria-pressed={d.date === date} onClick={() => { setDate(d.date); setTime('') }} className={`${chip(d.date === date)} shrink-0`}>{dayFmt.format(new Date(`${d.date}T00:00:00`))}</button>)}</div>
          </fieldset>
          {day && <fieldset className="min-w-0"><legend className={portalLabel}>Time (Sri Lanka)</legend><div className="flex flex-wrap gap-2">{day.slots.map((s) => <button key={s} type="button" aria-pressed={s === time} onClick={() => setTime(s)} className={chip(s === time)}>{to12h(s)}</button>)}</div></fieldset>}
          {day && time && (
            <>
              <fieldset><legend className={portalLabel}>Where</legend><div className="flex flex-wrap gap-2">{MODES.map((m) => <button key={m.value} type="button" aria-pressed={mode === m.value} onClick={() => setMode(m.value)} className={`${chip(mode === m.value)} inline-flex items-center gap-2`}><m.icon className="size-4" aria-hidden="true" />{m.label}</button>)}</div></fieldset>
              <div className="grid gap-4 sm:grid-cols-2">
                <div><label htmlFor="tr-product" className={portalLabel}>System</label><select id="tr-product" name="product" className={portalField}><option value="">—</option>{products.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}</select></div>
                <div><label htmlFor="tr-notes" className={portalLabel}>What should we cover? (optional)</label><input id="tr-notes" name="notes" className={portalField} /></div>
              </div>
              {error && <p role="alert" className="rounded-xl bg-rose-500/10 p-3 text-sm text-rose-200">{error}</p>}
              <button type="submit" disabled={book.isPending} className={portalButton}>Book {dayFmt.format(new Date(`${date}T00:00:00`))} at {to12h(time)}</button>
            </>
          )}
        </form>
      ))}
    </div>
  )
}
