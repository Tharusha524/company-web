import { useQuery } from '@tanstack/react-query'
import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { api } from '@/lib/api'
import { Card, CardHeader, EmptyRow, PageTitle, Tabs } from '../ui/AdminUi'
import { inputCls } from '../ui/styles'

interface Ads {
  rows: { source: string; campaign: string; visits: number; leads: number; won: number; value: number }[]
  totals: { visits: number; leads: number; won: number; value: number }
  site_url: string
}
const fmt = new Intl.NumberFormat('en-LK', { maximumFractionDigits: 0 })
const PLACES = ['facebook', 'instagram', 'google', 'youtube', 'tiktok', 'linkedin', 'whatsapp', 'email', 'poster']
const name = (s: string) => ({ tiktok: 'TikTok', youtube: 'YouTube', linkedin: 'LinkedIn', whatsapp: 'WhatsApp' })[s] ?? s.charAt(0).toUpperCase() + s.slice(1)

/** Makes a website link that we can recognise when someone clicks the advertisement. */
function LinkMaker({ site }: { site: string }) {
  const [source, setSource] = useState('facebook')
  const [campaign, setCampaign] = useState('')
  const [page, setPage] = useState('/')
  const [copied, setCopied] = useState(false)
  const path = page.trim().startsWith('/') ? page.trim() : `/${page.trim()}`
  const link = `${site}${path}${path.includes('?') ? '&' : '?'}${new URLSearchParams({ utm_source: source, utm_medium: 'paid', utm_campaign: campaign.trim() || 'campaign' })}`
  const copy = async () => {
    await navigator.clipboard.writeText(link).then(() => setCopied(true), () => setCopied(false))
    setTimeout(() => setCopied(false), 2500)
  }
  return (
    <Card className="mb-6">
      <CardHeader title="1. Make a link for your advertisement" subtitle="Use a different link for every advertisement. Then we can see which one brings customers." />
      <div className="grid gap-4 p-5 sm:grid-cols-3">
        <label className="block text-sm font-semibold text-navy-800">Where is the advertisement?<select value={source} onChange={(e) => setSource(e.target.value)} className={`${inputCls} mt-1`}>{PLACES.map((p) => <option key={p} value={p}>{name(p)}</option>)}</select></label>
        <label className="block text-sm font-semibold text-navy-800">Name of the advertisement<input value={campaign} maxLength={60} onChange={(e) => setCampaign(e.target.value)} placeholder="e.g. New Year POS offer" className={`${inputCls} mt-1`} /></label>
        <label className="block text-sm font-semibold text-navy-800">Page to open<input value={page} onChange={(e) => setPage(e.target.value)} placeholder="/products/supermarket-pos" className={`${inputCls} mt-1`} /></label>
        <div className="flex flex-wrap gap-2 sm:col-span-3">
          <input readOnly value={link} aria-label="Your link" onFocus={(e) => e.target.select()} className={`${inputCls} min-w-0 flex-1 basis-72 bg-surface text-sm`} />
          <button type="button" disabled={!campaign.trim()} onClick={() => void copy()} className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50">{copied ? <><Check className="size-4" aria-hidden="true" /> Copied</> : <><Copy className="size-4" aria-hidden="true" /> Copy link</>}</button>
        </div>
      </div>
    </Card>
  )
}

/** Which advertisement brings visitors, customers and sales. */
export function AdsPage() {
  const [days, setDays] = useState<'7' | '30' | '90' | '365'>('30')
  const { data, isPending } = useQuery({ queryKey: ['admin', 'ads', days], queryFn: () => api.get<{ data: Ads }>(`/admin/ads?days=${days}`).then((r) => r.data) })
  const th = 'px-4 py-3'
  const n = 'px-4 py-3 text-right tabular-nums'
  return (
    <>
      <PageTitle title="Advertising results" subtitle="See which advertisement brings visitors, customers and sales." />
      <LinkMaker site={data?.site_url ?? window.location.origin} />
      <Card>
        <CardHeader title="2. See the results" subtitle="“Customers” = people who sent a message, asked for a quote or booked a demo after clicking." action={<Tabs label="Period" value={days} onChange={setDays} items={[{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }, { value: '365', label: '1 year' }]} />} />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[42rem] text-sm">
            <thead className="bg-surface text-left text-xs font-semibold tracking-wide text-muted uppercase"><tr><th className={th}>Where</th><th className={th}>Advertisement</th><th className={`${th} text-right`}>Visits</th><th className={`${th} text-right`}>Customers</th><th className={`${th} text-right`}>Won</th><th className={`${th} text-right`}>Sales (LKR)</th></tr></thead>
            <tbody className="divide-y divide-line">
              {isPending && <EmptyRow colSpan={6}>Loading…</EmptyRow>}
              {data?.rows.length === 0 && <EmptyRow colSpan={6}>No clicks counted yet. Use the link above in your next advertisement.</EmptyRow>}
              {data?.rows.map((r) => <tr key={`${r.source}|${r.campaign}`}><td className={`${th} font-semibold text-navy-800`}>{name(r.source)}</td><td className={th}>{r.campaign || '—'}</td><td className={n}>{fmt.format(r.visits)}</td><td className={n}>{fmt.format(r.leads)}</td><td className={n}>{fmt.format(r.won)}</td><td className={n}>{fmt.format(r.value)}</td></tr>)}
            </tbody>
            {data && data.rows.length > 1 && <tfoot className="border-t-2 border-line font-bold text-navy-800"><tr><td className={th} colSpan={2}>Total</td><td className={n}>{fmt.format(data.totals.visits)}</td><td className={n}>{fmt.format(data.totals.leads)}</td><td className={n}>{fmt.format(data.totals.won)}</td><td className={n}>{fmt.format(data.totals.value)}</td></tr></tfoot>}
          </table>
        </div>
      </Card>
    </>
  )
}
