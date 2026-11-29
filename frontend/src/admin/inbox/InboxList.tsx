import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Download, Paperclip, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { Pagination } from '@/components/ui/Pagination'
import { api } from '@/lib/api'
import { can, type AdminUser } from '../auth/useAdmin'
import { Card, EmptyRow, PageTitle, StatusBadge, Tabs } from '../ui/AdminUi'
import { fmtDateTime } from '../ui/format'
import { INBOX_TYPES, type InboxType } from './types'

interface Row {
  id: number
  name: string
  email: string
  phone: string | null
  status: string
  subject: string | null
  assignee: string | null
  created_at: string
}

interface ListResponse {
  data: Row[]
  meta: { current_page: number; last_page: number; total: number }
  counts: Record<string, number>
}

type StatusTab = 'open' | 'new' | 'in_progress' | 'closed' | 'spam'

export function InboxList({ user }: { user: AdminUser }) {
  const { type = 'enquiries' } = useParams() as { type: InboxType }
  const cfg = INBOX_TYPES[type] ?? INBOX_TYPES.enquiries
  const [params, setParams] = useSearchParams()
  const status = (params.get('status') ?? 'open') as StatusTab
  const page = Number(params.get('page')) || 1
  const assigned = params.get('assigned') ?? ''
  const search = params.get('search') ?? ''
  const [draft, setDraft] = useState(search)

  useEffect(() => {
    if (draft === search) return
    const t = setTimeout(() => setParams((p) => {
      const n = new URLSearchParams(p)
      if (draft) n.set('search', draft)
      else n.delete('search')
      n.delete('page')
      return n
    }), 350)
    return () => clearTimeout(t)
  }, [draft, search, setParams])

  const query = new URLSearchParams({ page: String(page) })
  if (status !== 'open') query.set('status', status)
  if (assigned) query.set('assigned', assigned)
  if (search) query.set('search', search)

  const { data, isPending, isError, isPlaceholderData } = useQuery({
    queryKey: ['admin', 'inbox', type, query.toString()],
    queryFn: () => api.get<ListResponse>(`/admin/inbox/${type}?${query}`),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  })

  const set = (key: string, value: string) =>
    setParams((p) => {
      const n = new URLSearchParams(p)
      if (value) n.set(key, value)
      else n.delete(key)
      n.delete('page')
      return n
    })

  const counts = data?.counts ?? {}
  const canExport = type !== 'applications' && can(user, 'enquiries.export')

  return (
    <>
      <PageTitle
        title={cfg.title}
        subtitle="Personal information — handle with care. Spam is hidden unless you open the Spam tab."
        actions={
          canExport && (
            <a href={`/api/v1/admin/inbox/${type}/export`} className="inline-flex items-center gap-2 rounded-lg border border-line bg-white px-4 py-2.5 text-sm font-semibold text-navy-800 hover:bg-surface">
              <Download className="size-4" aria-hidden="true" /> Export CSV
            </a>
          )
        }
      />

      <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <Tabs<StatusTab>
          label="Status"
          value={status}
          onChange={(v) => set('status', v === 'open' ? '' : v)}
          items={[
            { value: 'open', label: 'All open' },
            { value: 'new', label: 'New', count: counts.new ?? 0 },
            { value: 'in_progress', label: 'In progress', count: counts.in_progress ?? 0 },
            { value: 'closed', label: 'Closed', count: counts.closed ?? 0 },
            { value: 'spam', label: 'Spam', count: counts.spam ?? 0 },
          ]}
        />
        <div className="flex flex-wrap gap-2">
          <select aria-label="Assigned to" value={assigned} onChange={(e) => set('assigned', e.target.value)} className="rounded-lg border border-line bg-white px-3 py-2.5 text-sm">
            <option value="">Anyone</option>
            <option value="me">Assigned to me</option>
            <option value="unassigned">Unassigned</option>
          </select>
          <label className="relative">
            <span className="sr-only">Search by name, email or phone</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 z-10 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input type="search" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Name, email or phone" className="w-64 rounded-lg border border-line bg-white py-2.5 pr-3 pl-9 text-sm focus:border-teal-600 focus:outline-none" />
          </label>
        </div>
      </div>

      <Card className={`overflow-hidden transition-opacity ${isPlaceholderData ? 'opacity-60' : ''}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface text-left text-xs tracking-wider text-muted uppercase">
              <tr>
                <th scope="col" className="px-5 py-3">From</th>
                <th scope="col" className="px-5 py-3">{cfg.subjectLabel}</th>
                <th scope="col" className="px-5 py-3">Assigned</th>
                <th scope="col" className="px-5 py-3">Status</th>
                <th scope="col" className="px-5 py-3">Received</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {isPending && <EmptyRow colSpan={5}>Loading…</EmptyRow>}
              {isError && <EmptyRow colSpan={5}>Could not load the inbox. Please refresh.</EmptyRow>}
              {data && data.data.length === 0 && <EmptyRow colSpan={5}>Nothing here{search ? ' for this search' : ''}.</EmptyRow>}
              {data?.data.map((r) => (
                <tr key={r.id} className={`group hover:bg-surface ${r.status === 'new' ? 'font-semibold' : ''}`}>
                  <td className="px-5 py-3">
                    <Link to={`/admin/inbox/${type}/${r.id}`} className="block text-navy-800 group-hover:text-teal-700">
                      {r.name}
                      <span className="block text-xs font-normal text-muted">{r.email}</span>
                    </Link>
                  </td>
                  <td className="max-w-xs truncate px-5 py-3 font-normal text-ink">
                    {type === 'applications' && <Paperclip className="mr-1 inline size-3.5 text-muted" aria-label="CV attached" />}
                    {r.subject ?? '—'}
                  </td>
                  <td className="px-5 py-3 font-normal text-muted">{r.assignee ?? '—'}</td>
                  <td className="px-5 py-3"><StatusBadge status={r.status} /></td>
                  <td className="px-5 py-3 font-normal whitespace-nowrap text-muted">{fmtDateTime(r.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {data && <Pagination page={data.meta.current_page} lastPage={data.meta.last_page} onChange={(p) => setParams((prev) => { const n = new URLSearchParams(prev); n.set('page', String(p)); return n })} />}
    </>
  )
}
