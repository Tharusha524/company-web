import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Bot, Check, CheckCheck, Clock, MessageCircle, Phone, TriangleAlert, UserRound } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api, ApiError } from '@/lib/api'
import { can, type AdminUser } from '../auth/useAdmin'
import { Alert, Button, Card, PageTitle, Tabs } from '../ui/AdminUi'
import { inputCls } from '../ui/styles'

type Filter = 'all' | 'waiting' | 'bot' | 'closed'
interface ChatRow {
  id: number
  name: string | null
  phone: string
  mode: 'bot' | 'human'
  status: 'open' | 'closed'
  handover_reason: string | null
  unread: number
  lead_id: number | null
  assigned_to: number | null
  assignee: string | null
  window_open: boolean
  last_message: { body: string; sender: string } | null
  last_message_at: string | null
}
interface ChatMessage {
  id: number
  direction: 'in' | 'out'
  sender: 'customer' | 'bot' | 'staff'
  author: string | null
  type: string
  body: string
  status: 'received' | 'sent' | 'delivered' | 'read' | 'failed' | null
  error: string | null
  created_at: string
}
interface ChatDetail extends ChatRow {
  window_closes_at: string | null
  messages: ChatMessage[]
}
interface ListResponse {
  data: ChatRow[]
  counts: { waiting: number; bot: number }
  meta: { configured: boolean; ai: string | null; webhook_url: string }
}

const time = (iso: string | null) => (iso ? new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '')

/**
 * WhatsApp chats: the AI bot answers customers; chats that need a person are listed first.
 * Staff can reply (within WhatsApp's 24-hour window), take over, or hand a chat back to the bot.
 */
export function WhatsAppPage({ user }: { user: AdminUser }) {
  const { id } = useParams()
  const [filter, setFilter] = useState<Filter>('all')
  const { data, isPending } = useQuery({
    queryKey: ['admin', 'whatsapp', filter],
    queryFn: () => api.get<ListResponse>(`/admin/whatsapp?filter=${filter}`),
    refetchInterval: 15_000,
  })

  return (
    <>
      <PageTitle
        title="WhatsApp chats"
        subtitle="The AI assistant answers customers on WhatsApp. Chats that need a person appear under “Waiting for staff”."
      />
      {data && !data.meta.configured && <SetupNotice webhook={data.meta.webhook_url} />}
      {data?.meta.configured && !data.meta.ai && (
        <div className="mb-5"><Alert tone="info">No AI key is set, so the bot answers from your FAQs only and passes other questions to staff.</Alert></div>
      )}

      <div className="grid gap-5 lg:grid-cols-[22rem_1fr]">
        <div className={id ? 'hidden lg:block' : ''}>
          <div className="mb-3">
            <Tabs
              label="Show"
              value={filter}
              onChange={setFilter}
              items={[
                { value: 'all', label: 'Open' },
                { value: 'waiting', label: 'Waiting for staff', count: data?.counts.waiting },
                { value: 'bot', label: 'Bot answering', count: data?.counts.bot },
                { value: 'closed', label: 'Closed' },
              ]}
            />
          </div>
          <Card className="divide-y divide-line">
            {isPending && <p className="p-4 text-sm text-muted">Loading…</p>}
            {data && data.data.length === 0 && <p className="p-6 text-center text-sm text-muted">No chats here.</p>}
            {data?.data.map((c) => (
              <Link
                key={c.id}
                to={`/admin/whatsapp/${c.id}`}
                aria-current={String(c.id) === id ? 'page' : undefined}
                className={`block px-4 py-3 transition hover:bg-surface ${String(c.id) === id ? 'bg-teal-50' : ''}`}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold text-navy-800">{c.name ?? c.phone}</span>
                  {c.unread > 0 && <span className="rounded-full bg-teal-600 px-2 py-0.5 text-xs font-bold text-white">{c.unread}</span>}
                </span>
                <span className="mt-0.5 block truncate text-sm text-muted">
                  {c.last_message ? `${c.last_message.sender === 'customer' ? '' : c.last_message.sender === 'bot' ? 'Bot: ' : 'You: '}${c.last_message.body}` : ''}
                </span>
                <span className="mt-1 flex items-center gap-2 text-xs">
                  <ModeBadge mode={c.mode} status={c.status} />
                  <span className="text-muted">{time(c.last_message_at)}</span>
                </span>
              </Link>
            ))}
          </Card>
        </div>

        <div>
          {id ? (
            <ChatPanel key={id} id={id} user={user} />
          ) : (
            <Card className="hidden h-full min-h-80 place-items-center p-10 text-center text-muted lg:grid">
              <span>
                <MessageCircle className="mx-auto mb-2 size-8 text-teal-600" aria-hidden="true" />
                Choose a chat to read it.
              </span>
            </Card>
          )}
        </div>
      </div>
    </>
  )
}

function ModeBadge({ mode, status }: { mode: ChatRow['mode']; status: ChatRow['status'] }) {
  if (status === 'closed') return <span className="rounded bg-surface px-2 py-0.5 font-semibold text-muted">Closed</span>
  return mode === 'bot' ? (
    <span className="inline-flex items-center gap-1 rounded bg-teal-50 px-2 py-0.5 font-semibold text-teal-800"><Bot className="size-3.5" aria-hidden="true" />Bot answering</span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 font-semibold text-amber-900"><UserRound className="size-3.5" aria-hidden="true" />Staff</span>
  )
}

function ChatPanel({ id, user }: { id: string; user: AdminUser }) {
  const qc = useQueryClient()
  const key = ['admin', 'whatsapp-chat', id]
  const [body, setBody] = useState('')
  const [error, setError] = useState<string | null>(null)
  const end = useRef<HTMLLIElement>(null)
  const { data: c, isError } = useQuery({
    queryKey: key,
    queryFn: () => api.get<{ data: ChatDetail }>(`/admin/whatsapp/${id}`).then((r) => r.data),
    refetchInterval: 8_000,
  })
  const count = c?.messages.length ?? 0
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' })
  }, [count])

  const done = (d: ChatDetail) => {
    qc.setQueryData(key, d)
    void qc.invalidateQueries({ queryKey: ['admin', 'whatsapp'] })
  }
  const reply = useMutation({
    mutationFn: () => api.post<{ data: ChatDetail }>(`/admin/whatsapp/${id}/reply`, { body }).then((r) => r.data),
    onSuccess: (d) => {
      setBody('')
      setError(null)
      done(d)
    },
    onError: (e) => setError(e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : 'Could not send.'),
  })
  const update = useMutation({
    mutationFn: (b: Record<string, unknown>) => api.patch<{ data: ChatDetail }>(`/admin/whatsapp/${id}`, b).then((r) => r.data),
    onSuccess: done,
  })

  if (isError) return <Alert>This chat could not be loaded.</Alert>
  if (!c) return <p className="text-muted">Loading…</p>
  const canAnswer = can(user, 'whatsapp.manage')

  return (
    <Card className="flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div className="min-w-0">
          <Link to="/admin/whatsapp" className="mb-1 inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline lg:hidden"><ArrowLeft className="size-3.5" aria-hidden="true" /> All chats</Link>
          <h2 className="truncate font-display text-lg font-bold text-navy-800">{c.name ?? c.phone}</h2>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
            <a href={`tel:${c.phone}`} className="inline-flex items-center gap-1 hover:text-teal-700"><Phone className="size-3.5" aria-hidden="true" />{c.phone}</a>
            {c.lead_id && <Link to="/admin/pipeline" className="font-semibold text-teal-700 hover:underline">In sales pipeline</Link>}
            {c.assignee && <span>Handled by {c.assignee}</span>}
          </p>
        </div>
        {canAnswer && (
          <div className="flex flex-wrap gap-2">
            {c.status === 'open' && c.mode === 'human' && (
              <Button variant="secondary" onClick={() => update.mutate({ mode: 'bot' })} loading={update.isPending}><Bot className="size-4" aria-hidden="true" /> Let the bot answer</Button>
            )}
            {c.status === 'open' && c.mode === 'bot' && (
              <Button variant="secondary" onClick={() => update.mutate({ mode: 'human', assigned_to: user.id })} loading={update.isPending}><UserRound className="size-4" aria-hidden="true" /> I’ll answer</Button>
            )}
            <Button variant="secondary" onClick={() => update.mutate({ status: c.status === 'open' ? 'closed' : 'open' })} loading={update.isPending}>
              {c.status === 'open' ? 'Close chat' : 'Reopen'}
            </Button>
          </div>
        )}
      </div>

      {c.mode === 'human' && c.handover_reason && c.status === 'open' && (
        <p className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-5 py-2 text-sm text-amber-900"><TriangleAlert className="size-4 shrink-0" aria-hidden="true" />{c.handover_reason}. The bot is paused for this chat.</p>
      )}

      <ol className="max-h-[60vh] min-h-64 space-y-2 overflow-y-auto bg-[#efeae2] px-4 py-5">
        {c.messages.map((m) => (
          <li key={m.id} className={`flex ${m.direction === 'in' ? 'justify-start' : 'justify-end'}`}>
            <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm shadow-sm ${m.direction === 'in' ? 'rounded-tl-sm bg-white' : m.sender === 'bot' ? 'rounded-tr-sm bg-teal-50 ring-1 ring-teal-200' : 'rounded-tr-sm bg-[#d9fdd3]'}`}>
              {m.direction === 'out' && (
                <p className="mb-0.5 flex items-center gap-1 text-xs font-semibold text-muted">
                  {m.sender === 'bot' ? <><Bot className="size-3.5" aria-hidden="true" /> AI assistant</> : (m.author ?? 'Staff')}
                </p>
              )}
              <p className={`whitespace-pre-line break-words text-navy-900 ${m.type !== 'text' ? 'italic' : ''}`}><WaText text={m.body} /></p>
              <p className="mt-1 flex items-center justify-end gap-1 text-[11px] text-muted">
                {time(m.created_at)}
                {m.direction === 'out' && <Tick status={m.status} />}
              </p>
              {m.status === 'failed' && <p className="mt-1 text-xs font-semibold text-danger">Not delivered{m.error ? `: ${m.error}` : ''}</p>}
            </div>
          </li>
        ))}
        <li ref={end} aria-hidden="true" />
      </ol>

      {canAnswer && c.status === 'open' && (
        <form
          className="border-t border-line p-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (body.trim()) reply.mutate()
          }}
        >
          {c.window_open ? (
            <>
              <label htmlFor="wa-reply" className="sr-only">Reply on WhatsApp</label>
              <textarea
                id="wa-reply"
                rows={3}
                value={body}
                maxLength={4000}
                onChange={(e) => setBody(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && body.trim()) reply.mutate()
                }}
                placeholder="Type a reply… (sending it pauses the bot for this chat)"
                className={inputCls}
              />
              {error && <div className="mt-2"><Alert>{error}</Alert></div>}
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-xs text-muted"><Clock className="size-3.5" aria-hidden="true" />You can reply until {time(c.window_closes_at)}</span>
                <Button type="submit" loading={reply.isPending} disabled={!body.trim()}>Send on WhatsApp</Button>
              </div>
            </>
          ) : (
            <Alert tone="info">WhatsApp only allows replies within 24 hours of the customer’s last message. Please call {c.phone} instead, or wait until they message again.</Alert>
          )}
        </form>
      )}
    </Card>
  )
}

/** Shows WhatsApp's *bold* formatting the way the customer sees it. */
function WaText({ text }: { text: string }) {
  return text.split(/(\*[^*\n]+\*)/g).map((part, i) =>
    /^\*[^*\n]+\*$/.test(part) ? <strong key={i}>{part.slice(1, -1)}</strong> : part,
  )
}

function Tick({ status }: { status: ChatMessage['status'] }) {
  if (status === 'read') return <CheckCheck className="size-3.5 text-sky-500" aria-label="Read" />
  if (status === 'delivered') return <CheckCheck className="size-3.5" aria-label="Delivered" />
  if (status === 'sent') return <Check className="size-3.5" aria-label="Sent" />
  return null
}

function SetupNotice({ webhook }: { webhook: string }) {
  return (
    <div className="mb-5">
      <Alert tone="info">
        <strong>The WhatsApp bot is not connected yet.</strong> To switch it on, add WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID,
        WHATSAPP_APP_SECRET and WHATSAPP_VERIFY_TOKEN to the server’s .env file (see the WhatsApp setup guide), then give Meta
        this webhook address: <code className="rounded bg-white/70 px-1 break-all">{webhook}</code>
      </Alert>
    </div>
  )
}
