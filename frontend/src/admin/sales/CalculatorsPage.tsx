import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ExternalLink, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { api } from '@/lib/api'
import { Alert, Button, Card, CardHeader, PageTitle } from '../ui/AdminUi'
import { errorText } from '../ui/errorText'
import { inputCls } from '../ui/styles'

type Num = number | string
interface PriceItem {
  product: string
  base: Num
  period: 'once' | 'month' | 'year'
  units: { label: string; price: Num; included: Num; max: Num }[]
  extras: { label: string; price: Num }[]
}
interface Data {
  price: { enabled: boolean; range_percent: Num; items: PriceItem[] }
  savings: { enabled: boolean; hourly_cost: Num; items: { label: string; product: string | null; hours: Num; percent: Num }[] }
}

const label = 'block text-sm font-semibold text-navy-800'
const replace = <T,>(list: T[], i: number, p: Partial<T>) => list.map((x, j) => (j === i ? { ...x, ...p } : x))
const without = <T,>(list: T[], i: number) => list.filter((_, j) => j !== i)

function Remove({ what, onClick }: { what: string; onClick: () => void }) {
  return <button type="button" aria-label={`Remove ${what}`} onClick={onClick} className="grid size-11 shrink-0 place-items-center self-end rounded-lg text-danger hover:bg-danger/10"><Trash2 className="size-4" /></button>
}
function Add({ children, onClick }: { children: string; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:underline"><Plus className="size-4" aria-hidden="true" /> {children}</button>
}
function NumField({ text, value, onChange, max }: { text: string; value: Num; onChange: (v: string) => void; max?: number }) {
  return <label className={label}>{text}<input type="number" min={0} max={max} step="any" value={value} onChange={(e) => onChange(e.target.value)} className={`${inputCls} mt-1`} /></label>
}
function Switch({ on, onChange, title, help, href }: { on: boolean; onChange: (v: boolean) => void; title: string; help: string; href: string }) {
  return (
    <div className="flex flex-wrap items-start gap-4 rounded-xl border border-line p-4">
      <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3"><input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-5 accent-teal-600" /><span><span className="block text-sm font-semibold text-navy-800">{title}</span><span className="block text-sm text-muted">{help}</span></span></label>
      <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:underline">See the page <ExternalLink className="size-3.5" aria-hidden="true" /></a>
    </div>
  )
}

/** Prices for the website price calculator, and the jobs in the savings calculator. Both stay hidden until switched on. */
export function CalculatorsPage() {
  const qc = useQueryClient()
  const key = ['admin', 'calculators']
  const { data: server } = useQuery({ queryKey: key, queryFn: () => api.get<{ data: Data }>('/admin/calculators').then((r) => r.data) })
  const { data: products = [] } = useQuery({ queryKey: ['admin', 'content', 'products', 'slugs'], queryFn: () => api.get<{ data: { id: number; title: string; slug: string }[] }>('/admin/content/products?per_page=100').then((r) => r.data) })
  const [edits, setEdits] = useState<Data | null>(null)
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const d = edits ?? server
  const save = useMutation({
    mutationFn: () => api.put<{ data: Data }>('/admin/calculators', d).then((r) => r.data),
    onSuccess: (x) => {
      qc.setQueryData(key, x)
      setEdits(null)
      setMessage({ tone: 'success', text: 'Saved. The website is updated.' })
      void qc.invalidateQueries({ queryKey: ['settings'] })
      void qc.invalidateQueries({ queryKey: ['calculators'] })
    },
    onError: (e) => setMessage({ tone: 'error', text: errorText(e) }),
  })
  if (!d) return <p className="text-muted">Loading…</p>

  const change = (next: Data) => { setMessage(null); setEdits(next) }
  const price = (p: Partial<Data['price']>) => change({ ...d, price: { ...d.price, ...p } })
  const item = (i: number, p: Partial<PriceItem>) => price({ items: replace(d.price.items, i, p) })
  const sav = (p: Partial<Data['savings']>) => change({ ...d, savings: { ...d.savings, ...p } })
  const free = products.filter((p) => !d.price.items.some((i) => i.product === p.slug))

  return (
    <>
      <PageTitle title="Calculators" subtitle="Help visitors see a price and the money they can save. They are hidden until you switch them on." actions={<Button onClick={() => save.mutate()} loading={save.isPending} disabled={!edits}>Save changes</Button>} />
      <div className="mb-5" aria-live="polite">{message && <Alert tone={message.tone}>{message.text}</Alert>}</div>
      <div className="space-y-6">
        <Card>
          <CardHeader title="Price calculator" subtitle="Enter your real prices. Example: POS starts at 50,000 with 1 counter; each extra counter is 10,000." />
          <div className="space-y-5 p-5">
            <Switch on={d.price.enabled} onChange={(enabled) => price({ enabled })} title="Show the price calculator on the website" help="Add at least one product with prices first." href="/price-calculator" />
            <div className="max-w-xs"><NumField text="Show the price as a range (± %)" value={d.price.range_percent} max={50} onChange={(v) => price({ range_percent: v })} /><p className="mt-1 text-xs text-muted">10 shows “90,000 – 110,000” for 100,000. Use 0 for one price.</p></div>
            {d.price.items.map((it, i) => (
              <fieldset key={i} className="space-y-5 rounded-2xl border border-line p-5">
                <legend className="px-2 font-semibold text-navy-800">{products.find((p) => p.slug === it.product)?.title ?? 'Product'}</legend>
                <div className="flex gap-3">
                  <div className="grid flex-1 gap-3 sm:grid-cols-3">
                    <label className={label}>Product<select value={it.product} onChange={(e) => item(i, { product: e.target.value })} className={`${inputCls} mt-1`}>{products.filter((p) => p.slug === it.product || free.includes(p)).map((p) => <option key={p.slug} value={p.slug}>{p.title}</option>)}</select></label>
                    <NumField text="Starting price (LKR)" value={it.base} onChange={(v) => item(i, { base: v })} />
                    <label className={label}>Paid<select value={it.period} onChange={(e) => item(i, { period: e.target.value as PriceItem['period'] })} className={`${inputCls} mt-1`}><option value="once">One time</option><option value="month">Every month</option><option value="year">Every year</option></select></label>
                  </div>
                  <Remove what="product" onClick={() => price({ items: without(d.price.items, i) })} />
                </div>
                <div className="space-y-3">
                  <p className="text-sm font-semibold text-navy-800">Questions with a number</p>
                  {it.units.map((u, n) => (
                    <div key={n} className="flex gap-3 rounded-xl bg-surface p-3">
                      <div className="grid flex-1 gap-3 sm:grid-cols-4">
                        <label className={label}>Question<input value={u.label} maxLength={80} placeholder="e.g. Counters" onChange={(e) => item(i, { units: replace(it.units, n, { label: e.target.value }) })} className={`${inputCls} mt-1`} /></label>
                        <NumField text="Price for each extra" value={u.price} onChange={(v) => item(i, { units: replace(it.units, n, { price: v }) })} />
                        <NumField text="Included" value={u.included} onChange={(v) => item(i, { units: replace(it.units, n, { included: v }) })} />
                        <NumField text="Highest number" value={u.max} onChange={(v) => item(i, { units: replace(it.units, n, { max: v }) })} />
                      </div>
                      <Remove what="question" onClick={() => item(i, { units: without(it.units, n) })} />
                    </div>
                  ))}
                  {it.units.length < 6 && <Add onClick={() => item(i, { units: [...it.units, { label: '', price: '', included: 1, max: 20 }] })}>Add a question</Add>}
                </div>
                <div className="space-y-3">
                  <p className="text-sm font-semibold text-navy-800">Extras they can tick</p>
                  {it.extras.map((x, n) => (
                    <div key={n} className="flex gap-3 rounded-xl bg-surface p-3">
                      <div className="grid flex-1 gap-3 sm:grid-cols-2">
                        <label className={label}>Extra<input value={x.label} maxLength={120} placeholder="e.g. Staff training" onChange={(e) => item(i, { extras: replace(it.extras, n, { label: e.target.value }) })} className={`${inputCls} mt-1`} /></label>
                        <NumField text="Price" value={x.price} onChange={(v) => item(i, { extras: replace(it.extras, n, { price: v }) })} />
                      </div>
                      <Remove what="extra" onClick={() => item(i, { extras: without(it.extras, n) })} />
                    </div>
                  ))}
                  {it.extras.length < 10 && <Add onClick={() => item(i, { extras: [...it.extras, { label: '', price: '' }] })}>Add an extra</Add>}
                </div>
              </fieldset>
            ))}
            {free[0] && <Button variant="secondary" onClick={() => price({ items: [...d.price.items, { product: free[0]!.slug, base: '', period: 'once', units: [], extras: [] }] })}><Plus className="size-4" aria-hidden="true" /> Add product</Button>}
          </div>
        </Card>
        <Card>
          <CardHeader title="Savings calculator" subtitle="Visitors change the hours; “time saved” is your promise, so please check it before you switch this on." />
          <div className="space-y-5 p-5">
            <Switch on={d.savings.enabled} onChange={(enabled) => sav({ enabled })} title="Show the savings calculator on the website" help="The jobs below are examples. Check them with your team first." href="/savings-calculator" />
            <div className="max-w-xs"><NumField text="Cost of one staff hour (LKR)" value={d.savings.hourly_cost} onChange={(v) => sav({ hourly_cost: v })} /></div>
            {d.savings.items.map((x, n) => (
              <div key={n} className="flex gap-3 rounded-xl bg-surface p-3">
                <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <label className={label}>Job<input value={x.label} maxLength={120} placeholder="e.g. Preparing salaries" onChange={(e) => sav({ items: replace(d.savings.items, n, { label: e.target.value }) })} className={`${inputCls} mt-1`} /></label>
                  <label className={label}>Product that helps<select value={x.product ?? ''} onChange={(e) => sav({ items: replace(d.savings.items, n, { product: e.target.value || null }) })} className={`${inputCls} mt-1`}><option value="">Any</option>{products.map((p) => <option key={p.slug} value={p.slug}>{p.title}</option>)}</select></label>
                  <NumField text="Hours a month (example)" value={x.hours} onChange={(v) => sav({ items: replace(d.savings.items, n, { hours: v }) })} />
                  <NumField text="Time saved (%)" max={100} value={x.percent} onChange={(v) => sav({ items: replace(d.savings.items, n, { percent: v }) })} />
                </div>
                <Remove what="job" onClick={() => sav({ items: without(d.savings.items, n) })} />
              </div>
            ))}
            {d.savings.items.length < 12 && <Add onClick={() => sav({ items: [...d.savings.items, { label: '', product: null, hours: 10, percent: 50 }] })}>Add a job</Add>}
          </div>
        </Card>
      </div>
    </>
  )
}
