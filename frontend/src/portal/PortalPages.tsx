import { useMutation, useQuery } from '@tanstack/react-query'
import { AlertCircle, CalendarDays, CheckCircle2, CreditCard, Download, FileText, LifeBuoy, Receipt } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { DynamicIcon } from '@/components/ui/DynamicIcon'
import { api, ApiError } from '@/lib/api'
import { longDate, money, portalButton, portalCard, portalField, portalLabel, when, type PortalUser } from './ui'

const STATUS: Record<string, string> = {
  active: 'bg-emerald-500/15 text-emerald-300', expired: 'bg-rose-500/15 text-rose-300', suspended: 'bg-amber-500/15 text-amber-300',
  unpaid: 'bg-amber-500/15 text-amber-300', paid: 'bg-emerald-500/15 text-emerald-300', cancelled: 'bg-white/10 text-white/60',
  open: 'bg-sky-500/15 text-sky-300', answered: 'bg-teal-500/15 text-teal-300', closed: 'bg-white/10 text-white/60', confirmed: 'bg-emerald-500/15 text-emerald-300', completed: 'bg-white/10 text-white/60',
}
const LABEL: Record<string, string> = { open: 'Waiting for DIO', answered: 'DIO replied', closed: 'Closed', unpaid: 'Unpaid' }
export function Pill({ status }: { status: string }) {
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${STATUS[status] ?? 'bg-white/10 text-white/70'}`}>{LABEL[status] ?? status}</span>
}

interface System { id: number; name: string; plan: string | null; status: string; notes: string | null; starts_on: string | null; renews_on: string | null; product: { name: string; slug: string; icon: string | null } | null }
interface Dashboard { systems: System[]; unpaid: { count: number; total: number }; open_tickets: number; answered_tickets: number; next_training: { starts_at: string; mode: string; product: string | null } | null }

export function DashboardPage({ user }: { user: PortalUser }) {
  const { data } = useQuery({ queryKey: ['portal', 'dashboard'], queryFn: () => api.get<{ data: Dashboard }>('/portal/dashboard').then((r) => r.data) })
  const [now] = useState(() => Date.now())
  const soon = (d: string | null) => !!d && new Date(`${d}T00:00:00`).getTime() - now < 30 * 864e5

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold">Hello, {user.name.split(' ')[0]}</h1>
        <p className="mt-1 text-white/60">Everything about your DIO systems in one place.</p>
      </div>
      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Link to="/portal/invoices" className={`${portalCard} transition hover:border-teal-400/40`}>
              <Receipt className="size-6 text-teal-300" aria-hidden="true" />
              <p className="mt-3 font-display text-2xl font-bold">{data.unpaid.count ? money(data.unpaid.total) : 'All paid'}</p>
              <p className="text-sm text-white/60">{data.unpaid.count ? `${data.unpaid.count} unpaid invoice${data.unpaid.count > 1 ? 's' : ''}` : 'No unpaid invoices'}</p>
            </Link>
            <Link to="/portal/support" className={`${portalCard} transition hover:border-teal-400/40`}>
              <LifeBuoy className="size-6 text-teal-300" aria-hidden="true" />
              <p className="mt-3 font-display text-2xl font-bold">{data.open_tickets}</p>
              <p className="text-sm text-white/60">{data.answered_tickets ? `${data.answered_tickets} with a new reply from DIO` : 'open support requests'}</p>
            </Link>
            <Link to="/portal/training" className={`${portalCard} transition hover:border-teal-400/40`}>
              <CalendarDays className="size-6 text-teal-300" aria-hidden="true" />
              <p className="mt-3 font-display text-lg font-bold">{data.next_training ? when(data.next_training.starts_at) : 'No training booked'}</p>
              <p className="text-sm text-white/60">{data.next_training ? 'Next training session' : 'Book a session for your staff'}</p>
            </Link>
          </div>
          <section>
            <h2 className="mb-4 font-display text-xl font-bold">Your systems</h2>
            {data.systems.length === 0 && <p className="text-white/60">Your systems will appear here.</p>}
            <div className="grid gap-4 md:grid-cols-2">
              {data.systems.map((s) => (
                <div key={s.id} className={portalCard}>
                  <div className="flex items-start gap-3">
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-teal-500/15 text-teal-300"><DynamicIcon icon={s.product?.icon} className="size-5" /></span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{s.name}</h3><Pill status={s.status} /></div>
                      <p className="text-sm text-white/60">{[s.product?.name, s.plan].filter(Boolean).join(' · ')}</p>
                    </div>
                  </div>
                  <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                    <div><dt className="text-white/50">Started</dt><dd>{longDate(s.starts_on)}</dd></div>
                    <div><dt className="text-white/50">Renews</dt><dd className={soon(s.renews_on) ? 'font-semibold text-amber-300' : ''}>{longDate(s.renews_on)}</dd></div>
                  </dl>
                  {s.notes && <p className="mt-3 text-sm text-white/70">{s.notes}</p>}
                  {s.product && <Link to={`/help?product=${s.product.slug}`} className="mt-4 inline-block text-sm font-semibold text-teal-300 hover:underline">Guides for {s.product.name} →</Link>}
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  )
}

interface Invoice { id: number; number: string; title: string; items: { description: string; quantity: number; unit_price: number }[]; amount: number; currency: string; due_on: string | null; status: string; paid_at: string | null; notes: string | null }

/** Posts the PayHere checkout form: card details are entered on PayHere's own secure page. */
function goToPayHere(url: string, fields: Record<string, string>) {
  const form = Object.assign(document.createElement('form'), { method: 'POST', action: url })
  for (const [name, value] of Object.entries(fields)) form.append(Object.assign(document.createElement('input'), { type: 'hidden', name, value }))
  document.body.append(form)
  form.submit()
}

export function InvoicesPage() {
  const [params] = useSearchParams()
  const [error, setError] = useState<string | null>(null)
  const { data } = useQuery({ queryKey: ['portal', 'invoices'], queryFn: () => api.get<{ data: Invoice[]; meta: { payments_enabled: boolean; bank_details: string | null } }>('/portal/invoices'), refetchInterval: params.get('paid') ? 5000 : false })
  const pay = useMutation({
    mutationFn: (id: number) => api.post<{ data: { url: string; fields: Record<string, string> } }>(`/portal/invoices/${id}/pay`).then((r) => r.data),
    onSuccess: (d) => goToPayHere(d.url, d.fields),
    onError: (e) => setError(e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : 'Payment could not be started.'),
  })
  const paidNumber = params.get('paid')
  const justPaid = data?.data.find((i) => i.number === paidNumber)

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold">Invoices</h1>
      {paidNumber && (
        <p role="status" className="flex items-center gap-2 rounded-2xl bg-emerald-500/10 p-4 text-emerald-200">
          <CheckCircle2 className="size-5" aria-hidden="true" />
          {justPaid?.status === 'paid' ? `Thank you — ${paidNumber} is paid.` : `Thank you — we are confirming your payment for ${paidNumber}. This takes a few seconds.`}
        </p>
      )}
      {error && <p role="alert" className="flex items-center gap-2 rounded-2xl bg-rose-500/10 p-4 text-rose-200"><AlertCircle className="size-5" aria-hidden="true" />{error}</p>}
      {data?.data.length === 0 && <p className="text-white/60">No invoices yet.</p>}
      <div className="space-y-4">
        {data?.data.map((i) => (
          <details key={i.id} className={`${portalCard} group`} open={i.status === 'unpaid'}>
            <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3">
              <span className="min-w-0 flex-1"><span className="block font-semibold">{i.number} · {i.title}</span><span className="text-sm text-white/60">{i.status === 'paid' ? `Paid ${longDate(i.paid_at)}` : i.due_on ? `Due ${longDate(i.due_on)}` : ''}</span></span>
              <span className="font-display text-lg font-bold">{money(i.amount, i.currency)}</span>
              <Pill status={i.status} />
            </summary>
            <table className="mt-5 w-full text-sm">
              <thead className="text-left text-white/50"><tr><th className="py-1 font-medium">Item</th><th className="py-1 text-right font-medium">Qty</th><th className="py-1 text-right font-medium">Price</th><th className="py-1 text-right font-medium">Total</th></tr></thead>
              <tbody className="divide-y divide-white/10">
                {i.items.map((it, k) => <tr key={k}><td className="py-2">{it.description}</td><td className="py-2 text-right">{it.quantity}</td><td className="py-2 text-right">{money(it.unit_price, '')}</td><td className="py-2 text-right">{money(it.quantity * it.unit_price, '')}</td></tr>)}
              </tbody>
            </table>
            {i.notes && <p className="mt-3 text-sm text-white/60">{i.notes}</p>}
            {i.status === 'unpaid' && (
              <div className="mt-5 flex flex-wrap items-start gap-4">
                {data.meta.payments_enabled && <button type="button" onClick={() => { setError(null); pay.mutate(i.id) }} disabled={pay.isPending} className={portalButton}><CreditCard className="size-4" aria-hidden="true" /> Pay online by card</button>}
                {data.meta.bank_details && <div className="rounded-2xl border border-white/10 p-4 text-sm"><p className="font-semibold">Or pay by bank transfer</p><p className="mt-1 whitespace-pre-line text-white/70">{data.meta.bank_details}</p><p className="mt-1 text-white/50">Please use {i.number} as the reference.</p></div>}
              </div>
            )}
          </details>
        ))}
      </div>
    </div>
  )
}

export function DocumentsPage() {
  const { data = [] } = useQuery({ queryKey: ['portal', 'documents'], queryFn: () => api.get<{ data: { id: number; title: string; original_name: string; size: number; created_at: string }[] }>('/portal/documents').then((r) => r.data) })
  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold">Documents</h1>
      <p className="text-white/60">Agreements, quotations and manuals shared with you by DIO Solutions.</p>
      {data.length === 0 && <p className="text-white/60">No documents yet.</p>}
      <ul className="space-y-3">
        {data.map((d) => (
          <li key={d.id} className={`${portalCard} flex items-center gap-4 p-4`}>
            <FileText className="size-6 shrink-0 text-teal-300" aria-hidden="true" />
            <span className="min-w-0 flex-1"><span className="block font-semibold">{d.title}</span><span className="text-xs text-white/50">{d.original_name} · {Math.max(1, Math.round(d.size / 1024))} KB · {longDate(d.created_at)}</span></span>
            <a href={`/api/v1/portal/documents/${d.id}/download`} className={portalButton}><Download className="size-4" aria-hidden="true" /> Download</a>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function AccountPage({ user }: { user: PortalUser }) {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const change = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.post<{ message: string }>('/portal/password', body),
    onSuccess: (r) => setMsg({ ok: true, text: r.message }),
    onError: (e) => setMsg({ ok: false, text: e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : 'Could not change the password.' }),
  })
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    change.mutate({ current_password: f.get('current'), password: f.get('password'), password_confirmation: f.get('password_confirmation') }, { onSuccess: () => e.currentTarget?.reset() })
  }
  return (
    <div className="max-w-xl space-y-6">
      <h1 className="font-display text-3xl font-bold">Account</h1>
      <div className={portalCard}>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-white/50">Company</dt><dd>{user.company}</dd></div>
          <div><dt className="text-white/50">Name</dt><dd>{user.name}</dd></div>
          <div><dt className="text-white/50">Email</dt><dd>{user.email}</dd></div>
          <div><dt className="text-white/50">Phone</dt><dd>{user.phone ?? '—'}</dd></div>
        </dl>
        <p className="mt-4 text-xs text-white/50">To change these details, please contact DIO Solutions.</p>
      </div>
      <form onSubmit={submit} className={`${portalCard} space-y-4`}>
        <h2 className="font-display text-lg font-bold">Change password</h2>
        <div><label htmlFor="a-cur" className={portalLabel}>Current password</label><input id="a-cur" name="current" type="password" autoComplete="current-password" required className={portalField} /></div>
        <div><label htmlFor="a-new" className={portalLabel}>New password</label><input id="a-new" name="password" type="password" autoComplete="new-password" required minLength={10} className={portalField} /></div>
        <div><label htmlFor="a-new2" className={portalLabel}>Type it again</label><input id="a-new2" name="password_confirmation" type="password" autoComplete="new-password" required className={portalField} /></div>
        {msg && <p role="status" className={`rounded-xl p-3 text-sm ${msg.ok ? 'bg-emerald-500/10 text-emerald-200' : 'bg-rose-500/10 text-rose-200'}`}>{msg.text}</p>}
        <button type="submit" disabled={change.isPending} className={portalButton}>Change password</button>
      </form>
    </div>
  )
}
