import { useId, useMemo, useState } from 'react'

export interface ChartPoint {
  date: string
  enquiries?: number
  quotes?: number
  applications?: number
}

/**
 * Stacked daily bars. Palette validated with the dataviz validator (light surface):
 * blue / orange / aqua in fixed categorical order — colour follows the series, never rank.
 * Two colours are below 3:1 on white, so a legend AND a table view are always available.
 */
const SERIES = [
  { key: 'enquiries', label: 'Enquiries', color: '#257de0' },
  { key: 'quotes', label: 'Quote requests', color: '#f47230' },
  { key: 'applications', label: 'Job applications', color: '#00b894' },
] as const

type SeriesKey = (typeof SERIES)[number]['key']

const fmtDay = (iso: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(new Date(`${iso}T00:00:00`))

export function SubmissionsChart({ data }: { data: ChartPoint[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const [asTable, setAsTable] = useState(false)
  const titleId = useId()

  const series = SERIES.filter((s) => data.some((d) => d[s.key] !== undefined))
  const totals = data.map((d) => series.reduce((sum, s) => sum + (d[s.key as SeriesKey] ?? 0), 0))
  const max = Math.max(4, ...totals)
  const step = max <= 8 ? 2 : max <= 20 ? 5 : Math.ceil(max / 4 / 5) * 5
  const top = Math.ceil(max / step) * step
  const ticks = useMemo(() => Array.from({ length: top / step + 1 }, (_, i) => i * step), [top, step])

  // Geometry (viewBox units)
  const W = 720
  const H = 220
  const padL = 28
  const padB = 24
  const padT = 12
  const plotW = W - padL
  const plotH = H - padB - padT
  const slot = plotW / data.length
  const barW = Math.max(3, Math.min(18, slot * 0.62))
  const y = (v: number) => padT + plotH - (v / top) * plotH
  const labelEvery = Math.ceil(data.length / 8)

  const grand = series.map((s) => ({ ...s, total: data.reduce((sum, d) => sum + (d[s.key as SeriesKey] ?? 0), 0) }))

  return (
    <figure aria-labelledby={titleId} className="space-y-4">
      <figcaption id={titleId} className="sr-only">
        Submissions per day
      </figcaption>

      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Legend (always shown for 2+ series) */}
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-navy-800">
          {grand.map((s) => (
            <li key={s.key} className="flex items-center gap-2">
              <span aria-hidden="true" className="h-0.5 w-4 rounded-full" style={{ background: s.color, height: 3 }} />
              {s.label} <span className="font-semibold">{s.total}</span>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setAsTable((v) => !v)} className="text-sm font-semibold text-teal-700 hover:underline" aria-pressed={asTable}>
          {asTable ? 'View as chart' : 'View as table'}
        </button>
      </div>

      {asTable ? (
        <div className="max-h-72 overflow-auto rounded-lg border border-line">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-surface text-left text-xs text-muted uppercase">
              <tr>
                <th scope="col" className="px-3 py-2">Date</th>
                {series.map((s) => (
                  <th key={s.key} scope="col" className="px-3 py-2 text-right">{s.label}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.map((d) => (
                <tr key={d.date}>
                  <th scope="row" className="px-3 py-1.5 text-left font-normal text-ink">{fmtDay(d.date)}</th>
                  {series.map((s) => (
                    <td key={s.key} className="px-3 py-1.5 text-right tabular-nums">{d[s.key as SeriesKey] ?? 0}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative" onPointerLeave={() => setHover(null)}>
          <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Submissions per day over ${data.length} days. ${grand.map((s) => `${s.label}: ${s.total}`).join(', ')}.`}>
            {/* recessive grid + single y axis */}
            {ticks.map((t) => (
              <g key={t}>
                <line x1={padL} x2={W} y1={y(t)} y2={y(t)} stroke="#e2e8f0" strokeWidth={1} />
                <text x={padL - 6} y={y(t) + 4} textAnchor="end" fontSize={10} fill="#64748b">{t}</text>
              </g>
            ))}
            {data.map((d, i) => {
              const cx = padL + slot * i + slot / 2
              let acc = 0
              const segs = series
                .map((s) => ({ s, v: d[s.key as SeriesKey] ?? 0 }))
                .filter((x) => x.v > 0)
              return (
                <g key={d.date}>
                  {hover === i && <rect x={cx - slot / 2} y={padT} width={slot} height={plotH} fill="#0f172a" opacity={0.04} />}
                  {segs.map(({ s, v }, j) => {
                    const y0 = y(acc)
                    acc += v
                    const y1 = y(acc)
                    const isTop = j === segs.length - 1
                    const h = Math.max(0, y0 - y1 - (j > 0 ? 2 : 0)) // 2px surface gap between stacked segments
                    return (
                      <path
                        key={s.key}
                        fill={s.color}
                        d={
                          isTop && h > 4
                            ? `M${cx - barW / 2},${y1 + h} V${y1 + 4} Q${cx - barW / 2},${y1} ${cx - barW / 2 + 4},${y1} H${cx + barW / 2 - 4} Q${cx + barW / 2},${y1} ${cx + barW / 2},${y1 + 4} V${y1 + h} Z`
                            : `M${cx - barW / 2},${y1} H${cx + barW / 2} V${y1 + h} H${cx - barW / 2} Z`
                        }
                      />
                    )
                  })}
                  {i % labelEvery === 0 && (
                    <text x={cx} y={H - 6} textAnchor="middle" fontSize={10} fill="#64748b">{fmtDay(d.date)}</text>
                  )}
                  {/* hit target wider than the mark */}
                  <rect x={cx - slot / 2} y={padT} width={slot} height={plotH} fill="transparent" onPointerEnter={() => setHover(i)} />
                </g>
              )
            })}
            <line x1={padL} x2={W} y1={padT + plotH} y2={padT + plotH} stroke="#cbd5e1" />
          </svg>

          {hover !== null && data[hover] && (
            <div
              role="status"
              className="pointer-events-none absolute top-2 z-10 min-w-40 -translate-x-1/2 rounded-lg border border-line bg-white px-3 py-2 text-sm shadow-lift"
              style={{ left: `${((padL + slot * hover + slot / 2) / W) * 100}%` }}
            >
              <p className="text-xs text-muted">{fmtDay(data[hover].date)}</p>
              <ul className="mt-1 space-y-0.5">
                {series.map((s) => (
                  <li key={s.key} className="flex items-center gap-2">
                    <span aria-hidden="true" className="w-3 rounded-full" style={{ background: s.color, height: 3 }} />
                    <strong className="tabular-nums">{data[hover]?.[s.key as SeriesKey] ?? 0}</strong>
                    <span className="text-muted">{s.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </figure>
  )
}
