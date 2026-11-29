import { motion } from 'motion/react'
import { CountUp } from '@/components/motion/CountUp'

/**
 * Illustrative BizOS-style KPI dashboard built in HTML/CSS (no heavy images).
 * Figures are sample UI values, not company results.
 */
const bars = [42, 58, 51, 66, 61, 78, 92]
const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

const kpis = [
  { label: 'Sales', prefix: 'LKR ', value: 248.5, decimals: 1, suffix: 'K', change: '+12%' },
  { label: 'Bills', prefix: '', value: 1284, decimals: 0, suffix: '', change: '+5%' },
  { label: 'Avg. bill', prefix: 'LKR ', value: 1936, decimals: 0, suffix: '', change: '+3%' },
]

export function DashboardMockup({ dark = false }: { dark?: boolean }) {
  const card = dark ? 'bg-navy-900/85 border-white/10 text-white' : 'bg-white border-line text-ink'
  const tile = dark ? 'bg-white/[0.04] ring-1 ring-white/5' : 'bg-surface'
  const muted = dark ? 'text-white/55' : 'text-muted'

  return (
    <div role="img" aria-label="Illustration of a business KPI dashboard" className={`rounded-2xl border p-5 shadow-2xl shadow-navy-950/40 backdrop-blur-xl sm:p-6 ${card}`}>
      {/* window chrome */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex gap-1.5" aria-hidden="true">
            <span className="size-2.5 rounded-full bg-white/15" />
            <span className="size-2.5 rounded-full bg-white/15" />
            <span className="size-2.5 rounded-full bg-white/15" />
          </div>
          <span className="text-sm font-semibold">BizOS · Today</span>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full bg-teal-500/15 px-2.5 py-1 text-[11px] font-semibold text-teal-400">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-teal-400 opacity-60 motion-reduce:animate-none" />
            <span className="relative inline-flex size-2 rounded-full bg-teal-400" />
          </span>
          Live · sample data
        </span>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3">
        {kpis.map((k, i) => (
          <motion.div
            key={k.label}
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.5 + i * 0.1 }}
            className={`rounded-xl p-3 sm:p-4 ${tile}`}
          >
            <p className={`text-[11px] ${muted}`}>{k.label}</p>
            <p className="mt-1 text-sm font-bold sm:text-lg">
              <CountUp value={k.value} decimals={k.decimals} prefix={k.prefix} suffix={k.suffix} />
            </p>
            <p className="mt-0.5 text-[11px] font-semibold text-teal-400">{k.change}</p>
          </motion.div>
        ))}
      </div>

      <div className={`mt-4 rounded-xl p-4 ${tile}`}>
        <div className="flex items-center justify-between">
          <p className={`text-xs ${muted}`}>Sales this week</p>
          <p className={`text-[11px] ${muted}`}>LKR</p>
        </div>
        <div className="mt-3 flex h-32 items-end gap-2">
          {bars.map((h, i) => {
            const today = i === bars.length - 1
            return (
              <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                <motion.div
                  className={`w-full rounded-t-md ${today ? 'bg-linear-to-t from-teal-600 to-teal-400 shadow-[0_0_24px_rgba(79,192,191,0.45)]' : dark ? 'bg-white/15' : 'bg-navy-800/15'}`}
                  initial={{ scaleY: 0 }}
                  whileInView={{ scaleY: 1 }}
                  viewport={{ once: true }}
                  style={{ height: `${h}%`, originY: 1 }}
                  transition={{ duration: 0.9, delay: 0.6 + i * 0.07, ease: [0.22, 1, 0.36, 1] }}
                />
                <span className={`text-[10px] ${today ? 'font-semibold text-teal-400' : muted}`}>{days[i]}</span>
              </div>
            )
          })}
        </div>
      </div>

      <div className="mt-4 space-y-2.5">
        {[
          ['Main branch', 72],
          ['City branch', 54],
        ].map(([name, pct], i) => (
          <div key={name} className="flex items-center gap-3 text-xs">
            <span className={`w-24 ${muted}`}>{name}</span>
            <div className={`h-1.5 flex-1 overflow-hidden rounded-full ${dark ? 'bg-white/10' : 'bg-line'}`}>
              <motion.div
                className="h-full rounded-full bg-linear-to-r from-teal-600 to-teal-400"
                initial={{ width: 0 }}
                whileInView={{ width: `${pct}%` }}
                viewport={{ once: true }}
                transition={{ duration: 1.2, delay: 1 + i * 0.15, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
            <span className="w-8 text-right font-semibold">{pct}%</span>
          </div>
        ))}
      </div>
    </div>
  )
}
