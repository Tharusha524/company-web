import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarClock, CheckCircle2, CircleX, Printer } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { Seo } from '@/components/seo/Seo'
import { api, ApiError } from '@/lib/api'

interface Quotation {
  number: string
  title: string
  name: string
  company: string | null
  items: { description: string; quantity: number; unit_price: number }[]
  amount: number
  currency: string
  notes: string | null
  valid_until: string | null
  sent_at: string | null
  status: 'sent' | 'accepted' | 'declined' | 'cancelled' | 'expired'
  accepted_name: string | null
  answered_at: string | null
  contact: { phone: string | null; email: string | null }
}

const day = (iso: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Colombo' }).format(new Date(iso.length === 10 ? `${iso}T12:00:00+05:30` : iso))
const num = new Intl.NumberFormat('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const STATE = {
  accepted: { icon: CheckCircle2, tone: 'border-emerald-300 bg-emerald-50 text-emerald-900', text: 'You accepted this quotation. Thank you! Our team will contact you.' },
  declined: { icon: CircleX, tone: 'border-slate-300 bg-slate-50 text-slate-800', text: 'You declined this quotation. If you change your mind, please call us.' },
  cancelled: { icon: CircleX, tone: 'border-slate-300 bg-slate-50 text-slate-800', text: 'This quotation is no longer valid. Please ask us for a new one.' },
  expired: { icon: CalendarClock, tone: 'border-amber-300 bg-amber-50 text-amber-900', text: 'This quotation has expired. Please ask us for a new one.' },
}

/** The customer's private quotation page: read, print, accept or decline. Paper-style, so it also prints well. */
export function QuotationPage() {
  const { token = '' } = useParams()
  const [params] = useSearchParams()
  const preview = params.get('preview') === '1'
  const qc = useQueryClient()
  const key = ['quotation', token]
  const { data: q, isPending, isError } = useQuery({
    queryKey: key,
    queryFn: () => api.get<{ data: Quotation }>(`/quotations/${token}${preview ? '?preview=1' : ''}`).then((r) => r.data),
    retry: false,
    refetchOnWindowFocus: false,
  })
  const [mode, setMode] = useState<'accept' | 'decline' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const answer = useMutation({
    mutationFn: ({ kind, body }: { kind: 'accept' | 'decline'; body: Record<string, unknown> }) => api.post<{ data: Quotation }>(`/quotations/${token}/${kind}`, body).then((r) => r.data),
    onSuccess: (d) => {
      qc.setQueryData(key, d)
      setMode(null)
    },
    onError: (e) => setError(e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : 'Something went wrong. Please try again.'),
  })
  const field = 'mt-1 block w-full rounded-xl border border-slate-300 px-4 py-3 text-slate-900 focus:border-teal-600 focus:ring-4 focus:ring-teal-500/15 focus:outline-none'
  const state = q && q.status !== 'sent' ? STATE[q.status] : null

  return (
    <section className="print-paper px-4 pt-10 pb-24 sm:px-6 print:p-0">
      <Seo title={q ? `Quotation ${q.number}` : 'Your quotation'} noindex />
      <div className="mx-auto max-w-3xl">
        {isPending && <div className="h-[32rem] animate-pulse rounded-3xl bg-white/5" />}
        {isError && (
          <p className="rounded-2xl border border-white/10 p-6 text-white/70">
            This quotation link is not valid. Please check the link in your email, or <Link to="/contact" className="text-teal-300 underline">contact us</Link>.
          </p>
        )}
        {q && (
          <article className="rounded-3xl bg-white p-6 text-slate-700 [color-scheme:light] sm:p-10 print:rounded-none print:p-0">
            <header className="flex flex-wrap items-start justify-between gap-6 border-b border-slate-200 pb-6">
              <div>
                <img src="/brand/dio-logo.webp" alt="DIO Solutions" className="h-12 w-auto" />
                <p className="mt-3 text-sm">{[q.contact.phone, q.contact.email].filter(Boolean).join(' · ')}</p>
              </div>
              <div className="sm:text-right">
                <h1 className="font-display text-2xl font-bold text-navy-900">Quotation</h1>
                <p className="font-semibold">{q.number}</p>
                {q.sent_at && <p className="text-sm">Date: {day(q.sent_at)}</p>}
                {q.valid_until && <p className="text-sm">Valid until: {day(q.valid_until)}</p>}
              </div>
            </header>

            {state && <p role="status" className={`mt-6 flex items-center gap-3 rounded-2xl border p-4 font-medium ${state.tone}`}><state.icon className="size-5 shrink-0" aria-hidden="true" /> {state.text}</p>}

            <p className="mt-6 text-sm">For</p>
            <p className="font-semibold text-navy-900">{q.name}{q.company ? `, ${q.company}` : ''}</p>
            <h2 className="mt-6 font-display text-xl font-bold text-navy-900">{q.title}</h2>

            {/* On a phone, quantity and price go under the item, so the total is always visible. */}
            <div className="mt-4">
              <table className="w-full text-sm">
                <thead className="border-b-2 border-slate-300 text-left text-navy-900"><tr><th className="py-2 pr-3">Item</th><th className="hidden px-3 py-2 text-right sm:table-cell">Quantity</th><th className="hidden px-3 py-2 text-right sm:table-cell">Price</th><th className="py-2 pl-3 text-right">Total</th></tr></thead>
                <tbody>
                  {q.items.map((i, n) => (
                    <tr key={n} className="border-b border-slate-200 align-top">
                      <td className="py-3 pr-3 whitespace-pre-line wrap-anywhere text-navy-900">{i.description}<span className="mt-0.5 block text-slate-500 tabular-nums sm:hidden">{i.quantity} × {num.format(i.unit_price)}</span></td>
                      <td className="hidden px-3 py-3 text-right tabular-nums sm:table-cell">{i.quantity}</td>
                      <td className="hidden px-3 py-3 text-right tabular-nums sm:table-cell">{num.format(i.unit_price)}</td>
                      <td className="py-3 pl-3 text-right tabular-nums">{num.format(i.quantity * i.unit_price)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot><tr className="text-lg font-bold text-navy-900"><td className="py-4 pr-3">Total ({q.currency})</td><td className="hidden sm:table-cell" colSpan={2} /><td className="py-4 text-right tabular-nums">{num.format(q.amount)}</td></tr></tfoot>
              </table>
            </div>
            {q.notes && <div className="mt-4 rounded-2xl bg-slate-50 p-4 text-sm whitespace-pre-line print:bg-transparent print:p-0">{q.notes}</div>}
            {q.status === 'accepted' && q.accepted_name && q.answered_at && <p className="mt-6 text-sm">Accepted online by <strong className="text-navy-900">{q.accepted_name}</strong> on {day(q.answered_at)}.</p>}

            <div className="mt-8 border-t border-slate-200 pt-6 print:hidden">
              {preview && <p className="rounded-2xl bg-slate-100 p-4 text-sm">This is a staff preview. The customer sees the Accept and Decline buttons here.</p>}
              {!preview && q.status === 'sent' && mode === null && (
                <div className="flex flex-wrap gap-3">
                  <button type="button" onClick={() => { setMode('accept'); setError(null) }} className="rounded-full bg-teal-700 px-7 py-3.5 font-semibold text-white hover:bg-teal-800">Accept this quotation</button>
                  <button type="button" onClick={() => { setMode('decline'); setError(null) }} className="rounded-full border border-slate-300 px-6 py-3.5 font-semibold text-navy-900 hover:bg-slate-50">No, thank you</button>
                  <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-full px-5 py-3.5 font-semibold text-navy-900 hover:bg-slate-50"><Printer className="size-4" aria-hidden="true" /> Print or save as PDF</button>
                </div>
              )}
              {mode === 'accept' && (
                <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); setError(null); answer.mutate({ kind: 'accept', body: { name: f.get('name'), agree: f.get('agree') === 'on' } }) }}>
                  <label className="block text-sm font-semibold text-navy-900">Your full name<input name="name" required minLength={2} maxLength={150} defaultValue={q.name} autoComplete="name" className={field} /></label>
                  <label className="flex items-start gap-3 text-sm"><input type="checkbox" name="agree" required className="mt-0.5 size-5 accent-teal-700" /> I accept this quotation ({q.currency} {num.format(q.amount)}) for {q.company ?? 'my business'}.</label>
                  <div className="flex flex-wrap gap-3">
                    <button type="submit" disabled={answer.isPending} className="rounded-full bg-teal-700 px-7 py-3.5 font-semibold text-white hover:bg-teal-800 disabled:opacity-60">{answer.isPending ? 'Sending…' : 'Yes, I accept'}</button>
                    <button type="button" onClick={() => setMode(null)} className="rounded-full px-5 py-3.5 font-semibold text-navy-900 hover:bg-slate-50">Back</button>
                  </div>
                </form>
              )}
              {mode === 'decline' && (
                <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setError(null); answer.mutate({ kind: 'decline', body: { reason: new FormData(e.currentTarget).get('reason') } }) }}>
                  <label className="block text-sm font-semibold text-navy-900">Can you tell us why? (optional)<textarea name="reason" rows={3} maxLength={1000} placeholder="For example: the price, the time, or another company" className={field} /></label>
                  <div className="flex flex-wrap gap-3">
                    <button type="submit" disabled={answer.isPending} className="rounded-full bg-slate-700 px-7 py-3.5 font-semibold text-white hover:bg-slate-800 disabled:opacity-60">{answer.isPending ? 'Sending…' : 'Decline'}</button>
                    <button type="button" onClick={() => setMode(null)} className="rounded-full px-5 py-3.5 font-semibold text-navy-900 hover:bg-slate-50">Back</button>
                  </div>
                </form>
              )}
              {!preview && q.status !== 'sent' && <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-full border border-slate-300 px-5 py-3 font-semibold text-navy-900 hover:bg-slate-50"><Printer className="size-4" aria-hidden="true" /> Print or save as PDF</button>}
              {error && <p role="alert" className="mt-4 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            </div>
          </article>
        )}
      </div>
    </section>
  )
}
