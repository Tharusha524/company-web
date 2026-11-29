import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { Pagination } from '@/components/ui/Pagination'
import { api } from '@/lib/api'
import { Card, EmptyRow, PageTitle } from '../ui/AdminUi'
import { fmtDateTime } from '../ui/format'
import { inputCls } from '../ui/styles'

interface Log {
  id: number
  action: string
  description: string | null
  user: { id: number; name: string } | null
  ip_address: string | null
  created_at: string
}

const ACTIONS = [
  ['', 'All activity'],
  ['login', 'Sign-ins'],
  ['login_failed', 'Failed sign-ins'],
  ['content_published', 'Publishing'],
  ['content_updated', 'Content changes'],
  ['content_deleted', 'Deletions'],
  ['file_downloaded', 'File downloads'],
  ['application_viewed', 'Applications viewed'],
  ['role_changed', 'Role changes'],
  ['user_created', 'New users'],
  ['settings_updated', 'Settings changes'],
  ['two_factor_reset', '2FA resets'],
] as const

/** Audit trail of sensitive actions (passwords and file contents are never logged). */
export function ActivityPage() {
  const [params, setParams] = useSearchParams()
  const action = params.get('action') ?? ''
  const page = Number(params.get('page')) || 1
  const q = new URLSearchParams({ page: String(page), per_page: '30' })
  if (action) q.set('action', action)

  const { data, isPending, isPlaceholderData } = useQuery({
    queryKey: ['admin', 'activity', q.toString()],
    queryFn: () => api.get<{ data: Log[]; meta: { current_page: number; last_page: number } }>(`/admin/activity-logs?${q}`),
    placeholderData: keepPreviousData,
  })

  return (
    <>
      <PageTitle
        title="Activity log"
        subtitle="Who did what, and when. Kept for security and accountability."
        actions={
          <select aria-label="Filter activity" value={action} onChange={(e) => setParams(e.target.value ? { action: e.target.value } : {})} className={`${inputCls} w-56`}>
            {ACTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        }
      />
      <Card className={`overflow-hidden transition-opacity ${isPlaceholderData ? 'opacity-60' : ''}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface text-left text-xs tracking-wider text-muted uppercase">
              <tr>
                <th scope="col" className="px-5 py-3">When</th>
                <th scope="col" className="px-5 py-3">Who</th>
                <th scope="col" className="px-5 py-3">What</th>
                <th scope="col" className="px-5 py-3">IP address</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {isPending && <EmptyRow colSpan={4}>Loading…</EmptyRow>}
              {data && data.data.length === 0 && <EmptyRow colSpan={4}>No activity found.</EmptyRow>}
              {data?.data.map((l) => (
                <tr key={l.id} className={l.action === 'login_failed' ? 'bg-danger/5' : ''}>
                  <td className="px-5 py-3 whitespace-nowrap text-muted">{fmtDateTime(l.created_at)}</td>
                  <td className="px-5 py-3 font-medium text-navy-800">{l.user?.name ?? '—'}</td>
                  <td className="px-5 py-3 text-ink">{l.description ?? l.action}</td>
                  <td className="px-5 py-3 font-mono text-xs text-muted">{l.ip_address ?? '—'}</td>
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
