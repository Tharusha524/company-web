import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Inbox, MessagesSquare, Receipt } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '@/lib/api'
import { Card, CardHeader, PageTitle, StatusBadge } from '../ui/AdminUi'
import { SubmissionsChart, type ChartPoint } from './SubmissionsChart'

interface DashboardData {
  inbox: Partial<Record<'enquiries' | 'quotes' | 'applications', number>>
  content: Record<string, { published: number; drafts: number }>
  chart: ChartPoint[] | null
  recent: { type: string; id: number; name: string; status: string; created_at: string }[]
  activity: { action: string; description: string | null; user: string | null; created_at: string }[]
}

const INBOX = [
  { key: 'enquiries', label: 'New enquiries', icon: MessagesSquare, to: '/admin/inbox/enquiries' },
  { key: 'quotes', label: 'New quote requests', icon: Receipt, to: '/admin/inbox/quotes' },
  { key: 'applications', label: 'New job applications', icon: Inbox, to: '/admin/inbox/applications' },
] as const

const CONTENT_LABELS: Record<string, string> = {
  products: 'Products', services: 'Services', industries: 'Industries', projects: 'Projects', posts: 'Insights', jobs: 'Job positions',
}

const TYPE_LABELS: Record<string, string> = { enquiries: 'Enquiry', quotes: 'Quote', applications: 'Application' }

const timeAgo = (iso: string) => {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours} h ago`
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(new Date(iso))
}

/** Content staff have sent for approval (shown only to people who can publish). */
function ApprovalsCard() {
  const { data = [] } = useQuery({
    queryKey: ['admin', 'approvals'],
    queryFn: () => api.get<{ data: { type: string; type_label: string; id: number; title: string; by: string | null; updated_at: string; edit_url: string }[] }>('/admin/approvals').then((r) => r.data),
    refetchInterval: 60_000,
  })
  if (data.length === 0) return null
  return (
    <Card className="mt-6 border-violet-200">
      <CardHeader title={`Waiting for your approval (${data.length})`} subtitle="Check each one, then publish it or send it back with a note." />
      <ul className="divide-y divide-line">
        {data.map((a) => (
          <li key={`${a.type}-${a.id}`}>
            <Link to={a.edit_url} className="flex items-center justify-between gap-3 px-5 py-3 text-sm hover:bg-surface">
              <span><span className="font-semibold text-navy-800">{a.title}</span> <span className="text-muted">· {a.type_label}{a.by ? ` · by ${a.by}` : ''}</span></span>
              <ArrowRight className="size-4 text-muted" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}

export function DashboardPage({ name }: { name: string }) {
  const [days, setDays] = useState(30)
  const { data, isPending, isError } = useQuery({
    queryKey: ['admin', 'dashboard', days],
    queryFn: () => api.get<{ data: DashboardData }>(`/admin/dashboard?days=${days}`).then((r) => r.data),
    refetchInterval: 60_000,
  })

  const inbox = INBOX.filter((i) => data?.inbox[i.key] !== undefined)

  return (
    <>
      <PageTitle title={`Welcome, ${name.split(' ')[0]}`} subtitle="Here is what is happening on your website." />

      {isError && <p className="text-danger">The dashboard could not be loaded. Please refresh.</p>}

      {/* Inbox stat tiles: single numbers, not charts */}
      {inbox.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-3">
          {inbox.map((i) => (
            <Link key={i.key} to={i.to} className="group">
              <Card className="flex items-center gap-4 p-5 transition group-hover:border-teal-600/40 group-hover:shadow-card">
                <span className="grid size-12 place-items-center rounded-xl bg-teal-100 text-teal-700">
                  <i.icon className="size-5" aria-hidden="true" />
                </span>
                <span className="flex-1">
                  <span className="block font-display text-3xl font-bold text-navy-800 tabular-nums">{data?.inbox[i.key]}</span>
                  <span className="text-sm text-muted">{i.label}</span>
                </span>
                <ArrowRight className="size-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-teal-700" aria-hidden="true" />
              </Card>
            </Link>
          ))}
        </div>
      )}

      <ApprovalsCard />

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        {data?.chart && (
          <Card>
            <CardHeader
              title="Submissions"
              subtitle="Contact enquiries, quote requests and applications per day (spam excluded)"
              action={
                <div role="group" aria-label="Date range" className="flex rounded-lg bg-surface p-1 text-sm">
                  {[7, 30, 90].map((d) => (
                    <button key={d} type="button" aria-pressed={days === d} onClick={() => setDays(d)} className={`rounded-md px-3 py-1 font-medium ${days === d ? 'bg-white text-navy-800 shadow-sm' : 'text-muted hover:text-navy-800'}`}>
                      {d} days
                    </button>
                  ))}
                </div>
              }
            />
            <div className="p-5">
              <SubmissionsChart data={data.chart} />
            </div>
          </Card>
        )}

        {data && data.recent.length > 0 && (
          <Card>
            <CardHeader title="Latest submissions" />
            <ul className="divide-y divide-line">
              {data.recent.map((r) => (
                <li key={`${r.type}-${r.id}`}>
                  <Link to={`/admin/inbox/${r.type}/${r.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-surface">
                    <span>
                      <span className="block font-medium text-navy-800">{r.name}</span>
                      <span className="text-xs text-muted">{TYPE_LABELS[r.type]} · {timeAgo(r.created_at)}</span>
                    </span>
                    <StatusBadge status={r.status} />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>

      {data && Object.keys(data.content).length > 0 && (
        <Card className="mt-6">
          <CardHeader title="Website content" />
          <div className="grid gap-px bg-line sm:grid-cols-3 lg:grid-cols-6">
            {Object.entries(data.content).map(([key, c]) => (
              <Link key={key} to={`/admin/content/${key}`} className="bg-white p-5 hover:bg-surface">
                <p className="text-sm text-muted">{CONTENT_LABELS[key] ?? key}</p>
                <p className="mt-1 font-display text-2xl font-bold text-navy-800 tabular-nums">{c.published}</p>
                <p className="text-xs text-muted">published{c.drafts > 0 ? ` · ${c.drafts} draft${c.drafts === 1 ? '' : 's'}` : ''}</p>
              </Link>
            ))}
          </div>
        </Card>
      )}

      {data && data.activity.length > 0 && (
        <Card className="mt-6">
          <CardHeader title="Recent activity" action={<Link to="/admin/activity" className="text-sm font-semibold text-teal-700 hover:underline">View all</Link>} />
          <ul className="divide-y divide-line">
            {data.activity.map((a, i) => (
              <li key={i} className="flex items-start justify-between gap-4 px-5 py-3 text-sm">
                <span>
                  <span className="font-medium text-navy-800">{a.user ?? 'System'}</span> <span className="text-muted">— {a.description ?? a.action}</span>
                </span>
                <span className="shrink-0 text-xs text-muted">{timeAgo(a.created_at)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {isPending && <p className="mt-6 text-muted">Loading…</p>}
    </>
  )
}
