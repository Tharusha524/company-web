import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Calculator, Clock, Minus, PiggyBank, Plus } from 'lucide-react'
import { useId, useState } from 'react'
import { Link } from 'react-router'
import { HeroBadge, PageHero } from '@/components/layout/PageHero'
import { Reveal } from '@/components/motion/Reveal'
import { Seo } from '@/components/seo/Seo'
import { ErrorState } from '@/components/states/States'
import { DynamicIcon } from '@/components/ui/DynamicIcon'
import { api } from '@/lib/api'
import { estimate, money, savings, type PriceItem, type SavingsTask } from '@/lib/calculators'
import { withLang } from '@/lib/queries'
import { useText } from '@/lib/siteTexts'

interface Calculators {
  price: { range_percent: number; items: PriceItem[] } | null
  savings: { hourly_cost: number; items: SavingsTask[] } | null
}

const PERIOD = { once: 'one-time', month: 'per month', year: 'per year' } as const
const card = 'rounded-[2rem] border border-white/10 bg-[#0f2236] p-6 sm:p-8'

const useCalculators = () =>
  useQuery({ queryKey: ['calculators'], queryFn: () => api.get<{ data: Calculators }>(withLang('/calculators')).then((r) => r.data), staleTime: 5 * 60_000 })

function NotReady() {
  return (
    <p className="mx-auto max-w-lg rounded-3xl border border-white/10 p-8 text-center text-white/70">
      This calculator is being prepared. <Link to="/request-a-quote" className="text-teal-300 underline">Ask us for a quote</Link> and we will answer soon.
    </p>
  )
}

/** Number with − and + buttons (easy on a phone). */
function Stepper({ label, value, min, max, onChange, hint }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void; hint?: string }) {
  const id = useId()
  const clamp = (v: number) => Math.min(max, Math.max(min, Number.isFinite(v) ? Math.round(v) : min))
  const btn = 'grid size-11 shrink-0 place-items-center rounded-full border border-white/15 text-white transition hover:border-teal-400 hover:bg-teal-500/10 disabled:opacity-30'
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <label htmlFor={id} className="min-w-0 flex-1 font-medium text-white">
        {label}
        {hint && <span className="block text-sm font-normal text-white/50">{hint}</span>}
      </label>
      <div className="flex items-center gap-2">
        <button type="button" className={btn} aria-label={`Less: ${label}`} disabled={value <= min} onClick={() => onChange(clamp(value - 1))}><Minus className="size-4" aria-hidden="true" /></button>
        <input id={id} type="number" inputMode="numeric" min={min} max={max} value={value} onChange={(e) => onChange(clamp(Number(e.target.value)))} className="w-20 [appearance:textfield] rounded-xl border border-white/10 bg-navy-950 py-2.5 text-center font-semibold text-white tabular-nums focus:border-teal-400 focus:outline-none [&::-webkit-inner-spin-button]:appearance-none" />
        <button type="button" className={btn} aria-label={`More: ${label}`} disabled={value >= max} onClick={() => onChange(clamp(value + 1))}><Plus className="size-4" aria-hidden="true" /></button>
      </div>
    </div>
  )
}

function PriceForm({ item, range }: { item: PriceItem; range: number }) {
  const t = useText()
  const [amounts, setAmounts] = useState(() => item.units.map((u) => Math.max(1, u.included)))
  const [extras, setExtras] = useState<number[]>([])
  const { low, high } = estimate(item, amounts, extras, range)
  const price = low === high ? money(low) : `${money(low)} – ${money(high)}`

  const details = [
    `From the price calculator: ${item.product.name}.`,
    ...item.units.map((u, i) => `${u.label}: ${amounts[i]}.`),
    ...(extras.length ? [`Extras: ${extras.map((i) => item.extras[i]!.label).join(', ')}.`] : []),
    `Estimate shown: ${price} (${PERIOD[item.period]}).`,
  ].join('\n')

  return (
    <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr] lg:items-start">
      <div className={`${card} space-y-6`}>
        {item.units.map((u, i) => (
          <Stepper key={u.label} label={u.label} value={amounts[i]!} min={0} max={u.max} hint={u.included > 0 ? `${u.included} included` : undefined} onChange={(v) => setAmounts((a) => a.map((x, j) => (j === i ? v : x)))} />
        ))}
        {item.extras.length > 0 && (
          <fieldset>
            <legend className="mb-3 font-medium text-white">{t('calc.price.extras')}</legend>
            <div className="space-y-2">
              {item.extras.map((x, i) => (
                <label key={x.label} className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-4 transition ${extras.includes(i) ? 'border-teal-400/60 bg-teal-500/10' : 'border-white/10 hover:border-white/25'}`}>
                  <input type="checkbox" checked={extras.includes(i)} onChange={(e) => setExtras((l) => (e.target.checked ? [...l, i].sort() : l.filter((n) => n !== i)))} className="size-5 accent-teal-500" />
                  <span className="flex-1 text-white">{x.label}</span>
                  <span className="text-sm text-white/60 tabular-nums">+ {money(x.price)}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {item.units.length === 0 && item.extras.length === 0 && <p className="text-white/60">{t('calc.price.single')}</p>}
      </div>
      <aside className="rounded-[2rem] border border-teal-400/40 bg-gradient-to-b from-teal-500/15 to-[#0f2236] p-6 sm:p-8 lg:sticky lg:top-28">
        <p className="text-sm font-semibold tracking-wider text-teal-300 uppercase">{t('calc.price.result')}</p>
        <p aria-live="polite" className="mt-3 font-display text-3xl font-bold text-balance text-white tabular-nums">{price}</p>
        <p className="mt-1 text-white/60">{PERIOD[item.period]}</p>
        <p className="mt-5 text-sm text-white/60">{t('calc.price.note')}</p>
        <Link to={`/request-a-quote?${new URLSearchParams({ product: item.product.slug, details })}`} className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-teal-500 px-6 py-3.5 font-semibold text-navy-950 transition hover:bg-teal-400">
          {t('calc.price.button')} <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </aside>
    </div>
  )
}

/** Choose a product and sizes → see an estimate straight away. Prices come from Admin → Calculators. */
export function PriceCalculatorPage() {
  const t = useText()
  const { data, isPending, isError, refetch } = useCalculators()
  const [chosen, setChosen] = useState(0)
  const items = data?.price?.items ?? []
  const item = items[chosen]

  return (
    <>
      <Seo title={t('calc.price.seo')} description={t('calc.price.text')} noindex={data !== undefined && !data.price} />
      <PageHero crumbs={[{ label: t('calc.price.seo') }]} eyebrow={<HeroBadge><Calculator className="size-4" aria-hidden="true" /> {t('calc.price.seo')}</HeroBadge>} title={t('calc.price.title')} text={t('calc.price.text')} />
      <section className="pt-4 pb-24">
        <div className="mx-auto max-w-5xl px-6">
          {isPending && <div className="h-80 animate-pulse rounded-[2rem] bg-white/5" />}
          {isError && <ErrorState onRetry={() => void refetch()} />}
          {data && !item && <NotReady />}
          {item && (
            <>
              <div role="radiogroup" aria-label="Product" className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((p, i) => (
                  <button key={p.product.slug} type="button" role="radio" aria-checked={i === chosen} onClick={() => setChosen(i)} className={`flex items-center gap-3 rounded-2xl border p-4 text-left font-semibold transition ${i === chosen ? 'border-teal-400 bg-teal-500/15 text-white' : 'border-white/10 text-white/75 hover:border-white/30'}`}>
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/10 text-teal-300"><DynamicIcon icon={p.product.icon ?? 'box'} className="size-5" /></span>
                    {p.product.name}
                  </button>
                ))}
              </div>
              <PriceForm key={item.product.slug} item={item} range={data?.price?.range_percent ?? 0} />
            </>
          )}
        </div>
      </section>
    </>
  )
}

function SavingsForm({ tasks, cost: startCost }: { tasks: SavingsTask[]; cost: number }) {
  const t = useText()
  const [hours, setHours] = useState(() => tasks.map((x) => x.hours))
  const [cost, setCost] = useState(startCost)
  const total = savings(tasks, hours, cost)
  const fmt = new Intl.NumberFormat('en-LK', { maximumFractionDigits: 0 })

  return (
    <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr] lg:items-start">
      <div className={`${card} space-y-6`}>
        <div>
          <h2 className="font-display text-xl font-bold text-white">{t('calc.savings.tasks')}</h2>
          <p className="mt-1 text-sm text-white/60">{t('calc.savings.tasksHint')}</p>
        </div>
        {tasks.map((x, i) => (
          <Stepper key={x.label} label={x.label} value={hours[i]!} min={0} max={1000} hint={`hours a month${x.product ? ` · ${x.product.name}` : ''}`} onChange={(v) => setHours((l) => l.map((h, j) => (j === i ? v : h)))} />
        ))}
        <div className="border-t border-white/10 pt-6">
          <Stepper label={t('calc.savings.cost')} value={cost} min={0} max={1_000_000} hint="LKR" onChange={setCost} />
        </div>
      </div>
      <aside className="rounded-[2rem] border border-teal-400/40 bg-gradient-to-b from-teal-500/15 to-[#0f2236] p-6 sm:p-8 lg:sticky lg:top-28">
        <p className="text-sm font-semibold tracking-wider text-teal-300 uppercase">{t('calc.savings.result')}</p>
        <div aria-live="polite">
          <p className="mt-4 flex items-center gap-3 font-display text-3xl font-bold text-white tabular-nums"><Clock className="size-7 text-teal-300" aria-hidden="true" /> {fmt.format(total.hours)} hours</p>
          <p className="text-white/60">every month</p>
          <p className="mt-5 flex items-center gap-3 font-display text-3xl font-bold text-white tabular-nums"><PiggyBank className="size-7 text-teal-300" aria-hidden="true" /> {money(total.year)}</p>
          <p className="text-white/60">every year</p>
        </div>
        <p className="mt-5 text-sm text-white/60">{t('calc.savings.note')}</p>
        <Link to="/book-a-demo" className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-teal-500 px-6 py-3.5 font-semibold text-navy-950 transition hover:bg-teal-400">
          {t('calc.savings.button')} <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </aside>
    </div>
  )
}

/** Hours and money a business could save. Example numbers come from Admin → Calculators. */
export function SavingsCalculatorPage() {
  const t = useText()
  const { data, isPending, isError, refetch } = useCalculators()
  return (
    <>
      <Seo title={t('calc.savings.seo')} description={t('calc.savings.text')} noindex={data !== undefined && !data.savings} />
      <PageHero crumbs={[{ label: t('calc.savings.seo') }]} eyebrow={<HeroBadge><PiggyBank className="size-4" aria-hidden="true" /> {t('calc.savings.seo')}</HeroBadge>} title={t('calc.savings.title')} text={t('calc.savings.text')} />
      <section className="pt-4 pb-24">
        <Reveal className="mx-auto max-w-5xl px-6">
          {isPending && <div className="h-80 animate-pulse rounded-[2rem] bg-white/5" />}
          {isError && <ErrorState onRetry={() => void refetch()} />}
          {data && !data.savings && <NotReady />}
          {data?.savings && <SavingsForm tasks={data.savings.items} cost={data.savings.hourly_cost} />}
        </Reveal>
      </section>
    </>
  )
}
