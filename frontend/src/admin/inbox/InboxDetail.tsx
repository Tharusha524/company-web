import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Download, ExternalLink, Mail, Phone, ShieldAlert, Trash2 } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '@/lib/api'
import { can, type AdminUser } from '../auth/useAdmin'
import { Alert, Button, Card, CardHeader, ConfirmDialog, StatusBadge } from '../ui/AdminUi'
import { fmtDateTime } from '../ui/format'
import { INBOX_TYPES, type InboxType } from './types'

interface Detail {
  id: number
  name: string
  email: string
  phone: string | null
  company?: string | null
  status: string
  assigned_to: number | null
  assignee: string | null
  spam_score: number
  consent_at: string | null
  privacy_policy_version: string | null
  source_url: string | null
  notified_at: string | null
  created_at: string
  notes: { id: number; body: string; user: string | null; created_at: string }[]
  // type-specific
  subject?: string | null
  message?: string
  product?: string | null
  service?: string | null
  description?: string
  budget_range?: string | null
  timeline?: string | null
  position?: string | null
  portfolio_url?: string | null
  cover_letter?: string | null
  has_file?: boolean
  file_name?: string | null
  file_size?: number | null
}

const LABELS: Record<string, string> = {
  under_250k: 'Under LKR 250,000', '250k_1m': 'LKR 250,000 – 1 million', '1m_3m': 'LKR 1 – 3 million', over_3m: 'Over LKR 3 million', not_sure: 'Not sure',
  asap: 'As soon as possible', '1_3_months': '1–3 months', '3_6_months': '3–6 months', flexible: 'Flexible',
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold tracking-wider text-muted uppercase">{label}</dt>
      <dd className="mt-1 text-ink">{children}</dd>
    </div>
  )
}

function LongText({ text }: { text: string | null | undefined }) {
  return text ? <p className="leading-relaxed whitespace-pre-line text-ink">{text}</p> : <p className="text-muted">—</p>
}

export function InboxDetail({ user }: { user: AdminUser }) {
  const { type = 'enquiries', id } = useParams() as { type: InboxType; id: string }
  const cfg = INBOX_TYPES[type]
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [note, setNote] = useState('')
  const key = ['admin', 'inbox', type, 'item', id]

  const { data: item, isPending, isError } = useQuery({
    queryKey: key,
    queryFn: () => api.get<{ data: Detail }>(`/admin/inbox/${type}/${id}`).then((r) => r.data),
  })
  const { data: users = [] } = useQuery({
    queryKey: ['admin', 'user-options'],
    queryFn: () => api.get<{ data: { id: number; name: string }[] }>('/admin/users/options').then((r) => r.data),
    staleTime: 5 * 60_000,
  })

  const manage = type === 'applications' ? 'applications.manage' : 'enquiries.manage'
  const canManage = can(user, manage)

  const update = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.patch<{ data: Detail }>(`/admin/inbox/${type}/${id}`, body).then((r) => r.data),
    onSuccess: (d) => {
      qc.setQueryData(key, d)
      void qc.invalidateQueries({ queryKey: ['admin', 'inbox', type] })
      void qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] })
    },
  })
  const addNote = useMutation({
    mutationFn: (body: string) => api.post<{ data: Detail }>(`/admin/inbox/${type}/${id}/notes`, { body }).then((r) => r.data),
    onSuccess: (d) => {
      qc.setQueryData(key, d)
      setNote('')
    },
  })
  const remove = useMutation({
    mutationFn: () => api.delete(`/admin/inbox/${type}/${id}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'inbox', type] })
      navigate(`/admin/inbox/${type}`)
    },
  })

  if (isPending) return <p className="text-muted">Loading…</p>
  if (isError || !item) return <Alert>This item could not be loaded. It may have been deleted.</Alert>

  const submitNote = (e: FormEvent) => {
    e.preventDefault()
    if (note.trim()) addNote.mutate(note.trim())
  }

  return (
    <>
      <Link to={`/admin/inbox/${type}`} className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:underline">
        <ArrowLeft className="size-4" aria-hidden="true" /> {cfg.title}
      </Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-navy-800">{item.name}</h1>
          <p className="mt-1 text-sm text-muted">Received {fmtDateTime(item.created_at)}</p>
        </div>
        <StatusBadge status={item.status} />
      </div>

      {item.status === 'spam' && (
        <div className="mb-6">
          <Alert>
            <span className="inline-flex items-center gap-2"><ShieldAlert className="size-4" aria-hidden="true" /> Marked as spam (score {item.spam_score}/100). Do not open links in this message.</span>
          </Alert>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader title={type === 'applications' ? 'Application' : type === 'quotes' ? 'Request' : 'Message'} />
            <div className="space-y-6 p-5">
              {type === 'enquiries' && (
                <>
                  {item.subject && <Field label="Subject">{item.subject}</Field>}
                  <Field label="Message"><LongText text={item.message} /></Field>
                </>
              )}
              {type === 'quotes' && (
                <>
                  <dl className="grid gap-4 sm:grid-cols-2">
                    <Field label="Product">{item.product ?? 'Not specified'}</Field>
                    <Field label="Budget">{item.budget_range ? LABELS[item.budget_range] ?? item.budget_range : '—'}</Field>
                    <Field label="Timeline">{item.timeline ? LABELS[item.timeline] ?? item.timeline : '—'}</Field>
                  </dl>
                  <Field label="Description"><LongText text={item.description} /></Field>
                </>
              )}
              {type === 'applications' && (
                <>
                  <dl className="grid gap-4 sm:grid-cols-2">
                    <Field label="Position">{item.position ?? '—'}</Field>
                    <Field label="Portfolio">
                      {item.portfolio_url ? (
                        <a href={item.portfolio_url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-teal-700 hover:underline">
                          Open link <ExternalLink className="size-3.5" aria-hidden="true" />
                        </a>
                      ) : '—'}
                    </Field>
                  </dl>
                  <Field label="Cover letter"><LongText text={item.cover_letter} /></Field>
                </>
              )}
              {item.has_file && (
                <a href={`/api/v1/admin/inbox/${type}/${item.id}/file`} className="inline-flex items-center gap-2 rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-navy-800 hover:bg-surface">
                  <Download className="size-4" aria-hidden="true" /> Download {type === 'applications' ? 'CV' : 'attachment'}
                  {item.file_size ? <span className="font-normal text-muted">({Math.round(item.file_size / 1024)} KB)</span> : null}
                </a>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Internal notes" subtitle="Only visible to your team." />
            <ul className="divide-y divide-line">
              {item.notes.length === 0 && <li className="px-5 py-4 text-sm text-muted">No notes yet.</li>}
              {item.notes.map((n) => (
                <li key={n.id} className="px-5 py-4 text-sm">
                  <p className="whitespace-pre-line text-ink">{n.body}</p>
                  <p className="mt-1 text-xs text-muted">{n.user ?? 'Former user'} · {fmtDateTime(n.created_at)}</p>
                </li>
              ))}
            </ul>
            {canManage && (
              <form onSubmit={submitNote} className="space-y-3 border-t border-line p-5">
                <label htmlFor="note" className="sr-only">Add a note</label>
                <textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={5000} placeholder="Add a note, e.g. “Called — visit booked for Monday”" className="w-full rounded-lg border border-line px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none" />
                <Button type="submit" loading={addNote.isPending} disabled={!note.trim()}>Add note</Button>
              </form>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Contact" />
            <dl className="space-y-4 p-5 text-sm">
              <Field label="Email">
                <a href={`mailto:${item.email}`} className="inline-flex items-center gap-1.5 break-all text-teal-700 hover:underline"><Mail className="size-4 shrink-0" aria-hidden="true" />{item.email}</a>
              </Field>
              {item.phone && (
                <Field label="Phone">
                  <a href={`tel:${item.phone.replace(/[^+\d]/g, '')}`} className="inline-flex items-center gap-1.5 text-teal-700 hover:underline"><Phone className="size-4" aria-hidden="true" />{item.phone}</a>
                </Field>
              )}
              {item.company && <Field label="Company">{item.company}</Field>}
            </dl>
          </Card>

          {canManage && (
            <Card>
              <CardHeader title="Workflow" />
              <div className="space-y-4 p-5">
                {update.isError && <Alert>Could not save. Please try again.</Alert>}
                <label className="block text-sm">
                  <span className="mb-1.5 block font-semibold text-navy-800">Status</span>
                  <select value={item.status} disabled={update.isPending} onChange={(e) => update.mutate({ status: e.target.value })} className="w-full rounded-lg border border-line px-3 py-2.5">
                    <option value="new">New</option>
                    <option value="in_progress">In progress</option>
                    <option value="closed">Closed</option>
                    <option value="spam">Spam</option>
                  </select>
                </label>
                <label className="block text-sm">
                  <span className="mb-1.5 block font-semibold text-navy-800">Assigned to</span>
                  <select value={item.assigned_to ?? ''} disabled={update.isPending} onChange={(e) => update.mutate({ assigned_to: e.target.value ? Number(e.target.value) : null })} className="w-full rounded-lg border border-line px-3 py-2.5">
                    <option value="">Nobody</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>{u.name}{u.id === user.id ? ' (me)' : ''}</option>
                    ))}
                  </select>
                </label>
              </div>
            </Card>
          )}

          <Card>
            <CardHeader title="Record" />
            <dl className="space-y-3 p-5 text-sm">
              <Field label="Consent">{item.consent_at ? `${fmtDateTime(item.consent_at)} · policy v${item.privacy_policy_version ?? '?'}` : '—'}</Field>
              <Field label="Team notified">{item.notified_at ? fmtDateTime(item.notified_at) : 'Not yet (email queued or mail not configured)'}</Field>
              {item.source_url && <Field label="Sent from page"><span className="break-all">{item.source_url}</span></Field>}
            </dl>
          </Card>

          {can(user, 'privacy.manage') && (
            <Button variant="secondary" className="w-full text-danger" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="size-4" aria-hidden="true" /> Delete permanently (privacy request)
            </Button>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete permanently?"
        message={<>This removes {item.name}’s {type === 'applications' ? 'application and CV' : 'submission'} and all notes. It cannot be undone. Use this for privacy requests.</>}
        confirmLabel="Delete permanently"
        loading={remove.isPending}
        onConfirm={() => remove.mutate()}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  )
}
