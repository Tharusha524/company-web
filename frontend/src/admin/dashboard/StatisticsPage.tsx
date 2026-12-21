import { useMutation, useQuery } from '@tanstack/react-query'
import { ExternalLink, Eye, Mail, MousePointerClick, Smartphone, Users } from 'lucide-react'
import { useId, useState } from 'react'
import { api } from '@/lib/api'
import { Alert, Button, Card, CardHeader, PageTitle, Tabs } from '../ui/AdminUi'
import { errorText } from '../ui/errorText'

interface Stats {
  days: number
  totals: { visitors: number; views: number; leads: number; conversion: number | null; mobile_share: number }
  series: { date: string; visitors: number; views: number }[]
  pages: { name: string; views: number }[]
  sources: { name: string; views: number }[]
}

const fmt = new Intl.NumberFormat('en-GB')
const fmtDay = (iso: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(new Date(`${iso}T00:00:00`))

/** Visitors per day: one series, so no legend — the card title names it. Hover shows the exact numbers. */
function VisitorsChart({ data }: { data: Stats['series'] }) {
  const [hover, setHover] = useState<number | null>(null)
  const [asTable, setAsTable] = useState(false)
  const titleId = useId()
  const max = Math.max(1, ...data.map((d) => d.visitors))
  const ticks = [0, Math.ceil(max / 2), max]
  const W = 720
  const H = 220
  const pad = { l: 36, r: 8, t: 10, b: 26 }
  const slot = (W - pad.l - pad.r) / data.length
  const barW = Math.max(2, Math.min(28, slot - 2))
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / max)
  const labelEvery = Math.ceil(data.length / 8)
  const active = hover !== null ? data[hover] : null

  return (
    <div>
      <div className="mb-2 flex justify-end">
        <button type="button" onClick={() => setAsTable((v) => !v)} className="text-xs font-semibold text-teal-700 hover:underline">
          {asTable ? 'Show chart' : 'Show as table'}
        </button>
      </div>
      {asTable ? (
        <div className="max-h-72 overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-white text-left text-muted">
              <tr><th className="py-1.5">Day</th><th className="py-1.5 text-right">Visitors</th><th className="py-1.5 text-right">Page views</th></tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.date} className="border-t border-line"><td className="py-1.5">{fmtDay(d.date)}</td><td className="py-1.5 text-right tabular-nums">{d.visitors}</td><td className="py-1.5 text-right tabular-nums">{d.views}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-labelledby={titleId} onMouseLeave={() => setHover(null)}>
            <title id={titleId}>Visitors per day</title>
            {ticks.map((tk) => (
              <g key={tk}>
                <line x1={pad.l} x2={W - pad.r} y1={y(tk)} y2={y(tk)} stroke="#e6ebf0" />
                <text x={pad.l - 6} y={y(tk) + 4} textAnchor="end" fontSize="11" fill="#64748b">{tk}</text>
              </g>
            ))}
            {data.map((d, i) => {
              const x = pad.l + i * slot + (slot - barW) / 2
              const h = Math.max(0, H - pad.b - y(d.visitors))
              return (
                <g key={d.date}>
                  {/* Hit target is the whole column, bigger than the bar. */}
                  <rect x={pad.l + i * slot} y={pad.t} width={slot} height={H - pad.t - pad.b} fill="transparent" onMouseEnter={() => setHover(i)} />
                  {h > 0 && <path d={`M${x},${H - pad.b} v${-h + Math.min(4, h)} q0,-${Math.min(4, h)} ${Math.min(4, barW / 2)},-${Math.min(4, h)} h${barW - 2 * Math.min(4, barW / 2)} q${Math.min(4, barW / 2)},0 ${Math.min(4, barW / 2)},${Math.min(4, h)} v${h - Math.min(4, h)} z`} className={hover === i ? 'fill-teal-700' : 'fill-teal-600'} pointerEvents="none" />}
                  {i % labelEvery === 0 && <text x={x + barW / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="#64748b">{fmtDay(d.date)}</text>}
                </g>
              )
            })}
          </svg>
          {active && hover !== null && (
            <div
              className="pointer-events-none absolute top-0 rounded-lg bg-navy-900 px-3 py-2 text-xs text-white shadow-lg"
              style={{ left: `${((pad.l + hover * slot + slot / 2) / W) * 100}%`, transform: 'translateX(-50%)' }}
            >
              <p className="font-semibold">{fmtDay(active.date)}</p>
              <p>{fmt.format(active.visitors)} visitors · {fmt.format(active.views)} page views</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function TopList({ items, empty, link }: { items: { name: string; views: number }[]; empty: string; link?: boolean }) {
  const max = Math.max(1, ...items.map((i) => i.views))
  if (items.length === 0) return <p className="p-5 text-sm text-muted">{empty}</p>
  return (
    <ul className="space-y-2.5 p-5">
      {items.map((i) => (
        <li key={i.name} className="text-sm">
          <div className="mb-1 flex items-center justify-between gap-3">
            {link ? (
              <a href={i.name} target="_blank" rel="noreferrer" className="inline-flex min-w-0 items-center gap-1 truncate font-medium text-navy-800 hover:underline">
                <span className="truncate">{i.name}</span>
                <ExternalLink className="size-3 shrink-0 text-muted" aria-hidden="true" />
              </a>
            ) : (
              <span className="truncate font-medium text-navy-800">{i.name}</span>
            )}
            <span className="shrink-0 text-muted tabular-nums">{fmt.format(i.views)}</span>
          </div>
          <div className="h-1.5 rounded-full bg-surface" aria-hidden="true">
            <div className="h-1.5 rounded-full bg-teal-600" style={{ width: `${(i.views / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

/** Anonymous website statistics (no cookies): visitors, pages, where they came from, and how many became leads. */
export function StatisticsPage() {
  const [days, setDays] = useState<'7' | '30' | '90'>('30')
  const { data, isPending, isError } = useQuery({
    queryKey: ['admin', 'analytics', days],
    queryFn: () => api.get<{ data: Stats }>(`/admin/analytics?days=${days}`).then((r) => r.data),
  })

  const report = useMutation({ mutationFn: () => api.post<{ message: string }>('/admin/analytics/report') })

  const tiles = data
    ? [
        { label: 'Visitors', value: fmt.format(data.totals.visitors), icon: Users },
        { label: 'Page views', value: fmt.format(data.totals.views), icon: Eye },
        { label: 'Enquiries + demo requests', value: fmt.format(data.totals.leads), icon: MousePointerClick, note: data.totals.conversion !== null ? `${data.totals.conversion}% of visitors` : undefined },
        { label: 'On mobile', value: `${data.totals.mobile_share}%`, icon: Smartphone, note: 'of page views' },
      ]
    : []

  return (
    <>
      <PageTitle title="Statistics" subtitle="How many people visit the website, what they look at, and how many contact you. Anonymous — no cookies." actions={<Button variant="secondary" loading={report.isPending} onClick={() => report.mutate()}><Mail className="size-4" aria-hidden="true" /> Email me last month’s report</Button>} />
      <div aria-live="polite">
        {report.data && <div className="mb-5"><Alert tone="success">{report.data.message}</Alert></div>}
        {report.isError && <div className="mb-5"><Alert>{errorText(report.error)}</Alert></div>}
      </div>
      <div className="mb-5">
        <Tabs label="Period" value={days} onChange={setDays} items={[{ value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last 90 days' }]} />
      </div>
      {isPending && <p className="text-muted">Loading…</p>}
      {isError && <p className="text-danger">Statistics could not be loaded. Please refresh.</p>}
      {data && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {tiles.map((tile) => (
              <Card key={tile.label} className="flex items-center gap-4 p-5">
                <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-teal-100 text-teal-700">
                  <tile.icon className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-display text-2xl font-bold text-navy-800 tabular-nums">{tile.value}</p>
                  <p className="text-sm text-muted">{tile.label}{tile.note ? ` · ${tile.note}` : ''}</p>
                </div>
              </Card>
            ))}
          </div>
          <Card>
            <CardHeader title="Visitors per day" />
            <div className="p-5">
              {data.totals.views === 0 ? <p className="text-sm text-muted">No visits counted in this period yet.</p> : <VisitorsChart data={data.series} />}
            </div>
          </Card>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader title="Most viewed pages" />
              <TopList items={data.pages} empty="No page views yet." link />
            </Card>
            <Card>
              <CardHeader title="Where visitors come from" subtitle="“Direct” = typed the address, a bookmark or an app." />
              <TopList items={data.sources} empty="No visits yet." />
            </Card>
          </div>
        </div>
      )}
    </>
  )
}
