import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Lock, Paperclip, Star } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { api, ApiError } from '@/lib/api'
import { can, type AdminUser } from '../auth/useAdmin'
import { Alert, Button, Card, EmptyRow, PageTitle, StatusBadge, Tabs } from '../ui/AdminUi'
import { inputCls } from '../ui/styles'

interface TicketRow {
  id: number
  subject: string
  priority: 'low' | 'normal' | 'high' | 'urgent'
  status: 'open' | 'answered' | 'closed'
  customer: { id: number; company: string; name: string } | null
  product: string | null
  assigned_to: number | null
  assignee: string | null
  last_reply_at: string | null
  created_at: string
  rating: number | null
}
interface TicketDetail extends TicketRow {
  rating_comment: string | null
  customer_email: string | null
  customer_phone: string | null
  messages: { id: number; body: string; is_internal: boolean; from: 'customer' | 'staff'; author: string | null; attachment: string | null; created_at: string }[]
}

const PRIORITY: Record<TicketRow['priority'], string> = {
  urgent: 'bg-danger/10 text-danger', high: 'bg-orange-100 text-orange-800', normal: 'bg-surface text-navy-800', low: 'bg-surface text-muted',
}
const ago = (iso: string | null) => (iso ? new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '—')

/** Support desk: tickets waiting for DIO first, most urgent at the top. */
export function SupportListPage() {
  const [status, setStatus] = useState<'open' | 'answered' | 'closed' | 'all'>('open')
  const [mine, setMine] = useState(false)
  const { data, isPending } = useQuery({
    queryKey: ['admin', 'tickets', status, mine],
    queryFn: () => api.get<{ data: TicketRow[]; counts: Record<string, number>; rating: { average: number | null; count: number } }>(`/admin/tickets?status=${status}${mine ? '&assigned=me' : ''}`),
    refetchInterval: 60_000,
  })
  return (
    <>
      <PageTitle title="Support tickets" subtitle="Requests from customers in the portal. “Waiting for us” comes first, most urgent at the top." />
      <div className="mb-5 flex flex-wrap items-center gap-4">
        <Tabs
          label="Status"
          value={status}
          onChange={setStatus}
          items={[
            { value: 'open', label: 'Waiting for us', count: data?.counts.open },
            { value: 'answered', label: 'Waiting for customer', count: data?.counts.answered },
            { value: 'closed', label: 'Closed' },
            { value: 'all', label: 'All' },
          ]}
        />
        <label className="inline-flex items-center gap-2 text-sm font-medium text-navy-800"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} className="size-4 accent-teal-600" /> Only mine</label>
        {data && data.rating.average !== null && <p className="ml-auto flex items-center gap-1.5 text-sm text-navy-800"><Star className="size-4 fill-amber-400 text-amber-500" aria-hidden="true" /> <strong>{data.rating.average}</strong> out of 5 ({data.rating.count} {data.rating.count === 1 ? 'rating' : 'ratings'})</p>}
      </div>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[44rem] text-sm">
          <thead className="bg-surface text-left text-xs font-semibold tracking-wide text-muted uppercase"><tr><th className="px-4 py-3">Ticket</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Priority</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Handled by</th><th className="px-4 py-3">Last reply</th></tr></thead>
          <tbody className="divide-y divide-line">
            {isPending && <EmptyRow colSpan={6}>Loading…</EmptyRow>}
            {data && data.data.length === 0 && <EmptyRow colSpan={6}>Nothing here. 🎉</EmptyRow>}
            {data?.data.map((t) => (
              <tr key={t.id} className="hover:bg-surface/60">
                <td className="px-4 py-3"><Link to={`/admin/support/${t.id}`} className="font-semibold text-navy-800 hover:text-teal-700">#{t.id} {t.subject}</Link>{t.product && <span className="block text-xs text-muted">{t.product}</span>}</td>
                <td className="px-4 py-3">{t.customer?.company}</td>
                <td className="px-4 py-3"><span className={`rounded px-2 py-0.5 text-xs font-semibold capitalize ${PRIORITY[t.priority]}`}>{t.priority}</span></td>
                <td className="px-4 py-3"><StatusBadge status={t.status} />{t.rating && <span className="ml-2 inline-flex items-center gap-0.5 text-xs font-semibold text-navy-800"><Star className="size-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />{t.rating}<span className="sr-only"> out of 5</span></span>}</td>
                <td className="px-4 py-3 text-muted">{t.assignee ?? '—'}</td>
                <td className="px-4 py-3 text-muted">{ago(t.last_reply_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  )
}

/** One ticket: the conversation, a reply box (or a private note), and status / priority / owner. */
export function TicketPage({ user }: { user: AdminUser }) {
  const { id = '' } = useParams()
  const qc = useQueryClient()
  const key = ['admin', 'ticket', id]
  const [body, setBody] = useState('')
  const [internal, setInternal] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)
  const { data: t } = useQuery({ queryKey: key, queryFn: () => api.get<{ data: TicketDetail }>(`/admin/tickets/${id}`).then((r) => r.data) })
  const { data: users = [] } = useQuery({ queryKey: ['admin', 'user-options'], queryFn: () => api.get<{ data: { id: number; name: string }[] }>('/admin/users/options').then((r) => r.data) })

  const done = (d: TicketDetail) => {
    qc.setQueryData(key, d)
    void qc.invalidateQueries({ queryKey: ['admin', 'tickets'] })
  }
  const reply = useMutation({
    mutationFn: () => {
      const fd = new FormData()
      fd.append('body', body)
      fd.append('internal', internal ? '1' : '0')
      if (file) fd.append('attachment', file)
      return api.post<{ data: TicketDetail }>(`/admin/tickets/${id}/reply`, fd).then((r) => r.data)
    },
    onSuccess: (d) => {
      setBody('')
      setFile(null)
      setInternal(false)
      setError(null)
      done(d)
    },
    onError: (e) => setError(e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : 'Could not send.'),
  })
  const update = useMutation({ mutationFn: (b: Record<string, unknown>) => api.patch<{ data: TicketDetail }>(`/admin/tickets/${id}`, b).then((r) => r.data), onSuccess: done })

  if (!t) return <p className="text-muted">Loading…</p>

  return (
    <>
      <Link to="/admin/support" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:underline"><ArrowLeft className="size-4" aria-hidden="true" /> All tickets</Link>
      <PageTitle title={`#${t.id} ${t.subject}`} subtitle={`${t.customer?.company ?? ''}${t.product ? ` · ${t.product}` : ''} · opened ${ago(t.created_at)}`} />
      <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
        <div className="space-y-4">
          <ol className="space-y-3">
            {t.messages.map((m) => (
              <li key={m.id} className={`rounded-2xl p-4 text-sm ${m.is_internal ? 'border border-dashed border-amber-400 bg-amber-50' : m.from === 'customer' ? 'bg-white ring-1 ring-line' : 'ml-8 bg-teal-50 ring-1 ring-teal-200'}`}>
                <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted">
                  {m.is_internal && <Lock className="size-3.5" aria-hidden="true" />}
                  {m.author ?? (m.from === 'customer' ? 'Customer' : 'Staff')}{m.is_internal ? ' · private note' : ''} · {ago(m.created_at)}
                </p>
                <p className="whitespace-pre-line text-navy-800">{m.body}</p>
                {m.attachment && (
                  <a href={`/api/v1/admin/tickets/${t.id}/messages/${m.id}/attachment`} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"><Paperclip className="size-3.5" aria-hidden="true" />{m.attachment}</a>
                )}
              </li>
            ))}
          </ol>
          {can(user, 'support.manage') && (
            <Card className="p-4">
              <form onSubmit={(e) => { e.preventDefault(); if (body.trim()) reply.mutate() }} className="space-y-3">
                <label htmlFor="reply" className="text-sm font-semibold text-navy-800">{internal ? 'Private note (only staff see this)' : `Reply to ${t.customer?.name ?? 'the customer'}`}</label>
                <textarea id="reply" rows={5} value={body} onChange={(e) => setBody(e.target.value)} maxLength={10000} className={`${inputCls} ${internal ? 'bg-amber-50' : ''}`} />
                {error && <Alert>{error}</Alert>}
                <div className="flex flex-wrap items-center gap-4">
                  <Button type="submit" loading={reply.isPending} disabled={!body.trim()}>{internal ? 'Save note' : 'Send reply'}</Button>
                  <label className="inline-flex items-center gap-2 text-sm text-navy-800"><input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} className="size-4 accent-amber-500" /> Private note</label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-sm text-navy-800"><Paperclip className="size-4" aria-hidden="true" /> {file ? file.name : 'Attach a file'}<input type="file" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
                </div>
              </form>
            </Card>
          )}
        </div>
        <aside className="space-y-4">
          <Card className="space-y-4 p-4 text-sm">
            <label className="block font-semibold text-navy-800">Status
              <select value={t.status} onChange={(e) => update.mutate({ status: e.target.value })} className={`${inputCls} mt-1`}>
                <option value="open">Waiting for us</option><option value="answered">Waiting for customer</option><option value="closed">Closed</option>
              </select>
            </label>
            <label className="block font-semibold text-navy-800">Priority
              <select value={t.priority} onChange={(e) => update.mutate({ priority: e.target.value })} className={`${inputCls} mt-1`}>
                {(['low', 'normal', 'high', 'urgent'] as const).map((p) => <option key={p} value={p} className="capitalize">{p}</option>)}
              </select>
            </label>
            <label className="block font-semibold text-navy-800">Handled by
              <select value={t.assigned_to ?? ''} onChange={(e) => update.mutate({ assigned_to: e.target.value ? Number(e.target.value) : null })} className={`${inputCls} mt-1`}>
                <option value="">Nobody yet</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </label>
          </Card>
          {t.rating && (
            <Card className="p-4 text-sm">
              <p className="flex items-center gap-1.5 font-semibold text-navy-800"><Star className="size-4 fill-amber-400 text-amber-500" aria-hidden="true" /> {t.rating} out of 5</p>
              {t.rating_comment && <p className="mt-1 whitespace-pre-line text-muted">“{t.rating_comment}”</p>}
            </Card>
          )}
          <Card className="space-y-1 p-4 text-sm">
            <p className="font-semibold text-navy-800">{t.customer?.name}</p>
            {t.customer_phone && <a href={`tel:${t.customer_phone.replace(/\s/g, '')}`} className="block text-teal-700 hover:underline">{t.customer_phone}</a>}
            {t.customer_email && <a href={`mailto:${t.customer_email}`} className="block text-teal-700 hover:underline">{t.customer_email}</a>}
            {t.customer && <Link to={`/admin/customers/${t.customer.id}`} className="block pt-2 text-xs font-semibold text-teal-700 hover:underline">Open customer →</Link>}
          </Card>
        </aside>
      </div>
    </>
  )
}
