import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Gift } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '@/lib/api'
import { can, type AdminUser } from '../auth/useAdmin'
import { Alert, Button, Card, EmptyRow, PageTitle } from '../ui/AdminUi'
import { errorText } from '../ui/errorText'
import { fmtDateTime } from '../ui/format'
import { inputCls } from '../ui/styles'

interface Referral {
  id: number
  name: string
  phone: string | null
  email: string | null
  company: string | null
  message: string | null
  product: string | null
  lead_id: number | null
  progress: 'waiting' | 'won' | 'lost' | 'rewarded'
  referrer: { name: string; phone: string | null; email: string | null; customer_id: number | null; company: string | null }
  reward_status: 'none' | 'given'
  reward_note: string | null
  rewarded_at: string | null
  created_at: string
}
const PROGRESS = {
  waiting: { label: 'In progress', cls: 'bg-info/10 text-info' },
  won: { label: 'Won: give the reward', cls: 'bg-warning/10 text-warning' },
  lost: { label: 'Lost', cls: 'bg-surface text-muted' },
  rewarded: { label: 'Reward given', cls: 'bg-success/10 text-success' },
}

/** Who recommended whom, and whether the thank-you was given. */
export function ReferralsPage({ user }: { user: AdminUser }) {
  const qc = useQueryClient()
  const key = ['admin', 'referrals']
  const canEdit = can(user, 'enquiries.manage')
  const { data, isPending } = useQuery({ queryKey: key, queryFn: () => api.get<{ data: Referral[]; totals: { all: number; won: number; reward_due: number } }>('/admin/referrals') })
  const [giving, setGiving] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const save = useMutation({
    mutationFn: ({ id, given }: { id: number; given: boolean }) => api.patch(`/admin/referrals/${id}`, { reward_status: given ? 'given' : 'none', reward_note: given ? note : null }),
    onSuccess: () => {
      setGiving(null)
      setNote('')
      void qc.invalidateQueries({ queryKey: key })
    },
  })
  return (
    <>
      <PageTitle title="Recommendations" subtitle="Businesses recommended by your customers and friends. Each one is also in the sales pipeline. The reward text is in Settings." />
      {data && (
        <div className="mb-5 grid gap-4 sm:grid-cols-3">
          {[['Recommended', data.totals.all], ['Became customers', data.totals.won], ['Rewards to give', data.totals.reward_due]].map(([l, v]) => <Card key={l} className="p-4"><p className="font-display text-2xl font-bold text-navy-800 tabular-nums">{v}</p><p className="text-sm text-muted">{l}</p></Card>)}
        </div>
      )}
      {save.isError && <div className="mb-4"><Alert>{errorText(save.error)}</Alert></div>}
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[52rem] text-sm">
          <thead className="bg-surface text-left text-xs font-semibold tracking-wide text-muted uppercase"><tr><th className="px-4 py-3">New business</th><th className="px-4 py-3">Recommended by</th><th className="px-4 py-3">Progress</th><th className="px-4 py-3">Reward</th></tr></thead>
          <tbody className="divide-y divide-line">
            {isPending && <EmptyRow colSpan={4}>Loading…</EmptyRow>}
            {data?.data.length === 0 && <EmptyRow colSpan={4}>No recommendations yet. Share dio.lk/refer-a-friend with your customers.</EmptyRow>}
            {data?.data.map((r) => (
              <tr key={r.id} className="align-top">
                <td className="px-4 py-3">
                  <span className="font-semibold text-navy-800">{r.name}</span>{r.company && `, ${r.company}`}
                  <span className="block text-xs text-muted">{[r.phone, r.email, r.product, fmtDateTime(r.created_at)].filter(Boolean).join(' · ')}</span>
                  {r.message && <span className="mt-1 line-clamp-2 block text-xs text-muted">“{r.message}”</span>}
                  {r.lead_id && <Link to={`/admin/pipeline?lead=${r.lead_id}`} className="text-xs font-semibold text-teal-700 hover:underline">Open in pipeline</Link>}
                </td>
                <td className="px-4 py-3">
                  {r.referrer.customer_id && can(user, 'customers.manage') ? <Link to={`/admin/customers/${r.referrer.customer_id}`} className="font-medium text-teal-700 hover:underline">{r.referrer.name}</Link> : <span className="font-medium text-navy-800">{r.referrer.name}</span>}
                  <span className="block text-xs text-muted">{[r.referrer.phone, r.referrer.email].filter(Boolean).join(' · ')}</span>
                </td>
                <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${PROGRESS[r.progress].cls}`}>{PROGRESS[r.progress].label}</span></td>
                <td className="px-4 py-3">
                  {r.reward_status === 'given' ? (
                    <span>{r.reward_note || 'Given'}<span className="block text-xs text-muted">{fmtDateTime(r.rewarded_at)}{canEdit && <> · <button type="button" onClick={() => save.mutate({ id: r.id, given: false })} className="font-semibold text-teal-700 hover:underline">Undo</button></>}</span></span>
                  ) : giving === r.id ? (
                    <form onSubmit={(e) => { e.preventDefault(); save.mutate({ id: r.id, given: true }) }} className="flex gap-2"><input autoFocus aria-label="What did you give?" placeholder="What did you give?" maxLength={191} value={note} onChange={(e) => setNote(e.target.value)} className={inputCls} /><Button type="submit" loading={save.isPending}>Save</Button></form>
                  ) : (
                    canEdit && <button type="button" onClick={() => { setGiving(r.id); setNote('') }} className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:underline"><Gift className="size-4" aria-hidden="true" /> Mark as given</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  )
}
