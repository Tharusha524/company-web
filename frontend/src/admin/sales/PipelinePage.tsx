import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlarmClock, Building2, ExternalLink, FileSignature, Mail, Phone, Search, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { api, ApiError } from '@/lib/api'
import { can, type AdminUser } from '../auth/useAdmin'
import { Alert, Button, Card, PageTitle } from '../ui/AdminUi'
import { inputCls } from '../ui/styles'

type Stage = 'new' | 'contacted' | 'demo' | 'proposal' | 'won' | 'lost'
interface Lead {
  id: number
  name: string
  email: string | null
  phone: string | null
  company: string | null
  source: string
  ad: { source: string; campaign: string | null } | null
  stage: Stage
  value: number | null
  follow_up_at: string | null
  product: string | null
  assigned_to: number | null
  assignee: string | null
  last_activity_at: string | null
  created_at: string
}
interface LeadDetail extends Lead {
  timeline: { kind: string; id: number; at: string; title: string; text: string | null; link: string | null }[]
  notes: { id: number; body: string; user: string | null; created_at: string }[]
}

const STAGES: { key: Stage; label: string; tone: string }[] = [
  { key: 'new', label: 'New', tone: 'border-t-sky-500' },
  { key: 'contacted', label: 'Contacted', tone: 'border-t-indigo-500' },
  { key: 'demo', label: 'Demo', tone: 'border-t-amber-500' },
  { key: 'proposal', label: 'Proposal sent', tone: 'border-t-orange-500' },
  { key: 'won', label: 'Won', tone: 'border-t-emerald-600' },
  { key: 'lost', label: 'Lost', tone: 'border-t-slate-400' },
]
const SOURCE: Record<string, string> = { enquiry: 'Message', quote: 'Quote request', brochure: 'Brochure', booking: 'Demo booking', whatsapp: 'WhatsApp', referral: 'Recommended', webinar: 'Workshop', quotation: 'Quotation' }
const money = new Intl.NumberFormat('en-LK', { style: 'currency', currency: 'LKR', maximumFractionDigits: 0 })
const day = (iso: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(new Date(`${iso.slice(0, 10)}T00:00:00`))
const today = () => new Date().toISOString().slice(0, 10)

function LeadCard({ lead, onOpen, draggable }: { lead: Lead; onOpen: () => void; draggable: boolean }) {
  const due = lead.follow_up_at && lead.follow_up_at <= today() && !['won', 'lost'].includes(lead.stage)
  return (
    <li>
      <button
        type="button"
        draggable={draggable}
        onDragStart={(e) => e.dataTransfer.setData('text/lead', String(lead.id))}
        onClick={onOpen}
        className="w-full cursor-grab rounded-xl border border-line bg-white p-3 text-left shadow-sm transition hover:border-teal-600/50 hover:shadow-card active:cursor-grabbing"
      >
        <p className="truncate font-semibold text-navy-800">{lead.name}</p>
        {lead.company && <p className="truncate text-xs text-muted">{lead.company}</p>}
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="rounded bg-surface px-1.5 py-0.5 font-medium text-muted">{SOURCE[lead.source] ?? lead.source}</span>
          {lead.product && <span className="rounded bg-teal-50 px-1.5 py-0.5 font-medium text-teal-800">{lead.product}</span>}
        </div>
        <div className="mt-2 flex items-center justify-between text-xs">
          <span className="font-semibold text-navy-800 tabular-nums">{lead.value ? money.format(lead.value) : ''}</span>
          {lead.follow_up_at && (
            <span className={`inline-flex items-center gap-1 ${due ? 'font-semibold text-danger' : 'text-muted'}`}>
              <AlarmClock className="size-3.5" aria-hidden="true" /> {due ? 'Due ' : ''}{day(lead.follow_up_at)}
            </span>
          )}
        </div>
      </button>
    </li>
  )
}

function LeadDrawer({ id, user, onClose }: { id: number; user: AdminUser; onClose: () => void }) {
  const qc = useQueryClient()
  const canEdit = can(user, 'enquiries.manage')
  const { data: lead } = useQuery({ queryKey: ['admin', 'lead', id], queryFn: () => api.get<{ data: LeadDetail }>(`/admin/leads/${id}`).then((r) => r.data) })
  const { data: users = [] } = useQuery({ queryKey: ['admin', 'user-options'], queryFn: () => api.get<{ data: { id: number; name: string }[] }>('/admin/users/options').then((r) => r.data) })
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    panel.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.patch<{ data: LeadDetail }>(`/admin/leads/${id}`, body).then((r) => r.data),
    onSuccess: (d) => {
      setError(null)
      qc.setQueryData(['admin', 'lead', id], d)
      void qc.invalidateQueries({ queryKey: ['admin', 'leads'] })
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Could not save.'),
  })
  const addNote = useMutation({
    mutationFn: () => api.post<{ data: LeadDetail }>(`/admin/leads/${id}/notes`, { body: note }).then((r) => r.data),
    onSuccess: (d) => {
      setNote('')
      qc.setQueryData(['admin', 'lead', id], d)
    },
  })

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-navy-950/40" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Customer" className="flex h-full w-full max-w-lg flex-col overflow-y-auto bg-white shadow-2xl outline-none">
        <div className="flex items-start justify-between gap-3 border-b border-line p-5">
          <div className="min-w-0">
            <h2 className="truncate font-display text-xl font-bold text-navy-800">{lead?.name ?? '…'}</h2>
            {lead?.company && <p className="flex items-center gap-1.5 text-sm text-muted"><Building2 className="size-4" aria-hidden="true" />{lead.company}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-9 place-items-center rounded-lg hover:bg-surface"><X className="size-5" /></button>
        </div>
        {lead && (
          <div className="space-y-6 p-5">
            {error && <Alert>{error}</Alert>}
            <div className="flex flex-wrap gap-2">
              {lead.phone && <a href={`tel:${lead.phone.replace(/\s/g, '')}`} className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-2 text-sm font-semibold text-white hover:bg-teal-700"><Phone className="size-4" aria-hidden="true" />{lead.phone}</a>}
              {lead.email && <a href={`mailto:${lead.email}`} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-navy-800 hover:bg-surface"><Mail className="size-4" aria-hidden="true" />{lead.email}</a>}
              {canEdit && <Link to={`/admin/quotations/new?lead=${lead.id}`} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-navy-800 hover:bg-surface"><FileSignature className="size-4" aria-hidden="true" />Write a quotation</Link>}
            </div>
            {lead.ad && <p className="text-sm text-muted">Came from an advertisement: <strong className="text-navy-800 capitalize">{lead.ad.source}</strong>{lead.ad.campaign ? ` (${lead.ad.campaign})` : ''}</p>}
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-semibold text-navy-800">Stage
                <select disabled={!canEdit} value={lead.stage} onChange={(e) => save.mutate({ stage: e.target.value })} className={`${inputCls} mt-1`}>
                  {STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                </select>
              </label>
              <label className="text-sm font-semibold text-navy-800">Expected value (LKR)
                <input disabled={!canEdit} type="number" min={0} defaultValue={lead.value ?? ''} key={`v${lead.value}`} onBlur={(e) => { const v = e.target.value === '' ? null : Number(e.target.value); if (v !== lead.value) save.mutate({ value: v }) }} className={`${inputCls} mt-1`} />
              </label>
              <label className="text-sm font-semibold text-navy-800">Follow up on
                <input disabled={!canEdit} type="date" value={lead.follow_up_at ?? ''} onChange={(e) => save.mutate({ follow_up_at: e.target.value || null })} className={`${inputCls} mt-1`} />
              </label>
              <label className="text-sm font-semibold text-navy-800">Handled by
                <select disabled={!canEdit} value={lead.assigned_to ?? ''} onChange={(e) => save.mutate({ assigned_to: e.target.value ? Number(e.target.value) : null })} className={`${inputCls} mt-1`}>
                  <option value="">Nobody yet</option>
                  {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                </select>
              </label>
            </div>
            <p className="text-xs text-muted">A reminder email is sent at 7:30 am on the follow-up day.</p>

            <section>
              <h3 className="mb-2 font-semibold text-navy-800">Notes</h3>
              {canEdit && (
                <form onSubmit={(e) => { e.preventDefault(); if (note.trim()) addNote.mutate() }} className="mb-3 flex gap-2">
                  <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Called — wants a visit next week" aria-label="New note" maxLength={5000} className={inputCls} />
                  <Button type="submit" loading={addNote.isPending} disabled={!note.trim()}>Add</Button>
                </form>
              )}
              <ul className="space-y-2">
                {lead.notes.map((n) => (
                  <li key={n.id} className="rounded-lg bg-surface p-3 text-sm">
                    <p className="whitespace-pre-line text-navy-800">{n.body}</p>
                    <p className="mt-1 text-xs text-muted">{n.user ?? 'Staff'} · {new Date(n.created_at).toLocaleString('en-GB')}</p>
                  </li>
                ))}
                {lead.notes.length === 0 && <li className="text-sm text-muted">No notes yet.</li>}
              </ul>
            </section>

            <section>
              <h3 className="mb-2 font-semibold text-navy-800">History</h3>
              <ol className="space-y-3 border-l-2 border-line pl-4">
                {lead.timeline.map((t) => (
                  <li key={`${t.kind}-${t.id}`} className="text-sm">
                    <p className="font-medium text-navy-800">{t.title}</p>
                    <p className="text-xs text-muted">{new Date(t.at).toLocaleString('en-GB')}</p>
                    {t.text && <p className="mt-1 line-clamp-3 text-muted">{t.text}</p>}
                    {t.link && <Link to={t.link} className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline">Open <ExternalLink className="size-3" aria-hidden="true" /></Link>}
                  </li>
                ))}
              </ol>
            </section>
          </div>
        )}
      </div>
    </div>
  )
}

/** Sales pipeline board: drag a card (or open it) to move a customer to the next stage. */
export function PipelinePage({ user }: { user: AdminUser }) {
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [mine, setMine] = useState(false)
  const [params, setParams] = useSearchParams()
  const open = Number(params.get('lead')) || null
  const setOpen = useCallback((id: number | null) => setParams(id ? { lead: String(id) } : {}, { replace: true }), [setParams])
  const closeLead = useCallback(() => setOpen(null), [setOpen])
  const [over, setOver] = useState<Stage | null>(null)
  const canEdit = can(user, 'enquiries.manage')
  const query = new URLSearchParams({ ...(search.trim() ? { search: search.trim() } : {}), ...(mine ? { assigned: 'me' } : {}) })
  const { data, isPending, isError } = useQuery({
    queryKey: ['admin', 'leads', search.trim(), mine],
    queryFn: () => api.get<{ data: Lead[]; totals: { open: number; open_value: number; due: number; won_this_month: number } }>(`/admin/leads?${query}`),
    refetchInterval: 60_000,
  })

  const move = useMutation({
    mutationFn: ({ id, stage }: { id: number; stage: Stage }) => api.patch(`/admin/leads/${id}`, { stage }),
    onMutate: ({ id, stage }) => {
      qc.setQueryData(['admin', 'leads', search.trim(), mine], (old: typeof data) => old && { ...old, data: old.data.map((l) => (l.id === id ? { ...l, stage } : l)) })
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: ['admin', 'leads'] }),
  })

  const drop = (stage: Stage) => (e: DragEvent) => {
    e.preventDefault()
    setOver(null)
    const id = Number(e.dataTransfer.getData('text/lead'))
    if (id && canEdit) move.mutate({ id, stage })
  }

  const tiles = data
    ? [
        { label: 'Open customers', value: String(data.totals.open) },
        { label: 'Expected value', value: money.format(data.totals.open_value) },
        { label: 'Follow-ups due', value: String(data.totals.due), alert: data.totals.due > 0 },
        { label: 'Won this month', value: String(data.totals.won_this_month) },
      ]
    : []

  return (
    <>
      <PageTitle title="Sales pipeline" subtitle="Every potential customer from the website — messages, quote requests, brochure downloads and demo bookings — grouped by person." />
      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((t) => (
          <Card key={t.label} className="p-4">
            <p className={`font-display text-2xl font-bold tabular-nums ${t.alert ? 'text-danger' : 'text-navy-800'}`}>{t.value}</p>
            <p className="text-sm text-muted">{t.label}</p>
          </Card>
        ))}
      </div>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <label className="relative w-full max-w-xs">
          <span className="sr-only">Search customers</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, company, phone…" className={`${inputCls} pl-9`} />
        </label>
        <label className="inline-flex items-center gap-2 text-sm font-medium text-navy-800">
          <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} className="size-4 accent-teal-600" /> Only mine
        </label>
      </div>
      {isPending && <p className="text-muted">Loading…</p>}
      {isError && <Alert>The pipeline could not be loaded.</Alert>}
      {data && (
        <div className="-mx-2 flex gap-3 overflow-x-auto px-2 pb-4">
          {STAGES.map((s) => {
            const leads = data.data.filter((l) => l.stage === s.key)
            const total = leads.reduce((sum, l) => sum + (l.value ?? 0), 0)
            return (
              <section
                key={s.key}
                aria-label={s.label}
                onDragOver={(e) => { if (canEdit) { e.preventDefault(); setOver(s.key) } }}
                onDragLeave={() => setOver(null)}
                onDrop={drop(s.key)}
                className={`flex w-64 shrink-0 flex-col rounded-2xl border-t-4 bg-surface p-3 transition ${s.tone} ${over === s.key ? 'ring-2 ring-teal-600' : ''}`}
              >
                <header className="mb-3 flex items-baseline justify-between px-1">
                  <h2 className="font-semibold text-navy-800">{s.label} <span className="text-muted">({leads.length})</span></h2>
                  {total > 0 && <span className="text-xs font-semibold text-muted tabular-nums">{money.format(total)}</span>}
                </header>
                <ul className="min-h-24 space-y-2">
                  {leads.map((l) => <LeadCard key={l.id} lead={l} draggable={canEdit} onOpen={() => setOpen(l.id)} />)}
                </ul>
              </section>
            )
          })}
        </div>
      )}
      {open !== null && <LeadDrawer id={open} user={user} onClose={closeLead} />}
    </>
  )
}
