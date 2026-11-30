import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Download, FileText, Mail, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { api, ApiError } from '@/lib/api'
import { Alert, Button, Card, CardHeader, ConfirmDialog, PageTitle, StatusBadge, Tabs } from '../ui/AdminUi'
import { inputCls } from '../ui/styles'
import type { CustomerRow } from './CustomersPage'

interface System { id: number; product_id: number | null; product: string | null; name: string; plan: string | null; starts_on: string | null; renews_on: string | null; status: string; notes: string | null }
interface Doc { id: number; title: string; original_name: string; size: number; created_at: string }
interface Invoice { id: number; number: string; title: string; amount: number; currency: string; due_on: string | null; status: string; paid_at: string | null }
interface Detail extends CustomerRow {
  notes: string | null
  systems: System[]
  documents: Doc[]
  invoices: Invoice[]
  tickets: { id: number; subject: string; status: string; priority: string; last_reply_at: string | null }[]
  trainings: { id: number; starts_at: string; status: string; mode: string }[]
}
type Tab = 'details' | 'systems' | 'documents' | 'invoices' | 'support'

const money = (n: number, c = 'LKR') => `${c} ${n.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const date = (iso: string | null) => (iso ? new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—')
const field = 'mb-1 block text-sm font-semibold text-navy-800'

/** One customer: contact details, their systems, shared documents, invoices and support history. */
export function CustomerDetailPage() {
  const { id = '' } = useParams()
  const qc = useQueryClient()
  const location = useLocation()
  const [tab, setTab] = useState<Tab>('details')
  const [message, setMessage] = useState<{ tone: 'success' | 'error' | 'info'; text: string } | null>((location.state as { invited?: boolean } | null)?.invited ? { tone: 'success', text: 'Customer added — an invitation to set their password was emailed.' } : null)
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const [confirm, setConfirm] = useState<{ title: string; run: () => void } | null>(null)
  const key = ['admin', 'customer', id]
  const { data: c, isPending } = useQuery({ queryKey: key, queryFn: () => api.get<{ data: Detail }>(`/admin/customers/${id}`).then((r) => r.data) })
  const { data: products = [] } = useQuery({ queryKey: ['admin', 'content', 'products', 'options'], queryFn: () => api.get<{ data: { id: number; title: string }[] }>('/admin/content/products?per_page=100').then((r) => r.data) })

  const run = useMutation({
    mutationFn: ({ method, path, body }: { method: 'post' | 'put' | 'patch' | 'delete'; path: string; body?: unknown; done?: string }) =>
      (method === 'delete' ? api.delete<{ data: Detail }>(path) : api[method]<{ data: Detail }>(path, body)).then((r) => r?.data),
    onSuccess: (d, v) => {
      setErrors({})
      if (d && 'company' in d) qc.setQueryData(key, d)
      void qc.invalidateQueries({ queryKey: ['admin', 'customers'] })
      if (v.done) setMessage({ tone: 'success', text: v.done })
    },
    onError: (e) => {
      setErrors(e instanceof ApiError ? e.errors : {})
      setMessage({ tone: 'error', text: e instanceof ApiError ? e.message : 'Could not save.' })
    },
  })
  const err = (k: string) => Object.entries(errors).find(([p]) => p === k || p.startsWith(`${k}.`))?.[1]?.[0]

  if (isPending || !c) return <p className="text-muted">Loading…</p>

  const saveDetails = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    run.mutate({ method: 'put', path: `/admin/customers/${id}`, body: { company: f.get('company'), name: f.get('name'), email: f.get('email'), phone: f.get('phone') || null, notes: f.get('notes') || null, is_active: f.get('is_active') === 'on' }, done: 'Saved.' })
  }

  return (
    <>
      <Link to="/admin/customers" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:underline"><ArrowLeft className="size-4" aria-hidden="true" /> All customers</Link>
      <PageTitle
        title={c.company}
        subtitle={`${c.name} · ${c.email}${c.phone ? ` · ${c.phone}` : ''}`}
        actions={
          c.is_active && (
            <Button variant="secondary" onClick={() => run.mutate({ method: 'post', path: `/admin/customers/${id}/invite`, done: c.has_password ? 'A password reset link was emailed.' : 'The invitation was emailed again.' })}>
              <Mail className="size-4" aria-hidden="true" /> {c.has_password ? 'Send password link' : 'Resend invitation'}
            </Button>
          )
        }
      />
      <div className="mb-5 space-y-3" aria-live="polite">{message && <Alert tone={message.tone}>{message.text}</Alert>}</div>
      <div className="mb-5">
        <Tabs
          label="Section"
          value={tab}
          onChange={(v) => { setTab(v); setMessage(null) }}
          items={[
            { value: 'details', label: 'Details' },
            { value: 'systems', label: 'Systems', count: c.systems.length },
            { value: 'documents', label: 'Documents', count: c.documents.length },
            { value: 'invoices', label: 'Invoices', count: c.invoices.length },
            { value: 'support', label: 'Support & training', count: c.tickets.length },
          ]}
        />
      </div>

      {tab === 'details' && (
        <Card className="p-5">
          <form onSubmit={saveDetails} className="grid gap-4 md:grid-cols-2">
            {[['company', 'Company name', c.company], ['name', 'Contact person', c.name], ['email', 'Email', c.email], ['phone', 'Phone', c.phone ?? '']].map(([n, l, v]) => (
              <div key={n}>
                <label htmlFor={`d-${n}`} className={field}>{l}</label>
                <input id={`d-${n}`} name={n} defaultValue={v} className={inputCls} />
                {err(n!) && <p className="mt-1 text-sm text-danger">{err(n!)}</p>}
              </div>
            ))}
            <div className="md:col-span-2">
              <label htmlFor="d-notes" className={field}>Staff notes (not shown to the customer)</label>
              <textarea id="d-notes" name="notes" rows={3} defaultValue={c.notes ?? ''} className={inputCls} />
            </div>
            <label className="flex items-center gap-2 text-sm font-semibold text-navy-800 md:col-span-2">
              <input type="checkbox" name="is_active" defaultChecked={c.is_active} className="size-4 accent-teal-600" /> Portal access switched on
            </label>
            <div className="md:col-span-2"><Button type="submit" loading={run.isPending}>Save details</Button></div>
          </form>
        </Card>
      )}

      {tab === 'systems' && (
        <div className="space-y-4">
          {c.systems.map((s) => <SystemForm key={s.id} system={s} products={products} onSave={(body) => run.mutate({ method: 'put', path: `/admin/customers/${id}/systems/${s.id}`, body, done: 'System saved.' })} onDelete={() => setConfirm({ title: `Remove “${s.name}”?`, run: () => run.mutate({ method: 'delete', path: `/admin/customers/${id}/systems/${s.id}`, done: 'System removed.' }) })} />)}
          <SystemForm products={products} onSave={(body) => run.mutate({ method: 'post', path: `/admin/customers/${id}/systems`, body, done: 'System added.' })} />
        </div>
      )}

      {tab === 'documents' && (
        <Card>
          <CardHeader title="Documents shared with this customer" subtitle="Agreements, quotations, manuals. Only this customer can download them." />
          <ul className="divide-y divide-line">
            {c.documents.map((d) => (
              <li key={d.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                <FileText className="size-5 text-muted" aria-hidden="true" />
                <span className="min-w-0 flex-1"><span className="block font-semibold text-navy-800">{d.title}</span><span className="text-xs text-muted">{d.original_name} · {Math.round(d.size / 1024)} KB · {date(d.created_at)}</span></span>
                <a href={`/api/v1/admin/customers/${id}/documents/${d.id}`} className="grid size-9 place-items-center rounded-lg hover:bg-surface" aria-label={`Download ${d.title}`}><Download className="size-4" /></a>
                <button type="button" onClick={() => setConfirm({ title: `Delete “${d.title}”?`, run: () => run.mutate({ method: 'delete', path: `/admin/customers/${id}/documents/${d.id}`, done: 'Document deleted.' }) })} className="grid size-9 place-items-center rounded-lg text-danger hover:bg-danger/10" aria-label={`Delete ${d.title}`}><Trash2 className="size-4" /></button>
              </li>
            ))}
            {c.documents.length === 0 && <li className="px-5 py-6 text-sm text-muted">No documents yet.</li>}
          </ul>
          <form
            className="flex flex-wrap items-end gap-3 border-t border-line p-5"
            onSubmit={(e) => {
              e.preventDefault()
              const form = e.currentTarget
              run.mutate({ method: 'post', path: `/admin/customers/${id}/documents`, body: new FormData(form), done: 'Document shared.' }, { onSuccess: () => form.reset() })
            }}
          >
            <div className="min-w-48 flex-1"><label htmlFor="doc-title" className={field}>Title</label><input id="doc-title" name="title" required className={inputCls} placeholder="e.g. Support agreement 2027" /></div>
            <div><label htmlFor="doc-file" className={field}>File (PDF, Word, Excel, JPG, PNG)</label><input id="doc-file" name="file" type="file" required className="text-sm" /></div>
            <Button type="submit" loading={run.isPending}>Upload</Button>
            {err('file') && <p className="w-full text-sm text-danger">{err('file')}</p>}
          </form>
        </Card>
      )}

      {tab === 'invoices' && (
        <div className="space-y-4">
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-sm">
              <thead className="bg-surface text-left text-xs font-semibold tracking-wide text-muted uppercase"><tr><th className="px-4 py-3">Invoice</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Due</th><th className="px-4 py-3">Status</th><th className="px-4 py-3" /></tr></thead>
              <tbody className="divide-y divide-line">
                {c.invoices.map((i) => (
                  <tr key={i.id}>
                    <td className="px-4 py-3"><span className="block font-semibold text-navy-800">{i.number}</span><span className="text-xs text-muted">{i.title}</span></td>
                    <td className="px-4 py-3 tabular-nums">{money(i.amount, i.currency)}</td>
                    <td className="px-4 py-3">{date(i.due_on)}</td>
                    <td className="px-4 py-3"><StatusBadge status={i.status} />{i.paid_at && <span className="ml-2 text-xs text-muted">{date(i.paid_at)}</span>}</td>
                    <td className="px-4 py-3 text-right">
                      {i.status === 'unpaid' && (
                        <>
                          <Button variant="ghost" onClick={() => setConfirm({ title: `Mark ${i.number} as paid (bank transfer or cash)?`, run: () => run.mutate({ method: 'patch', path: `/admin/customers/${id}/invoices/${i.id}`, body: { status: 'paid' }, done: 'Marked as paid.' }) })}>Mark paid</Button>
                          <Button variant="ghost" onClick={() => setConfirm({ title: `Cancel ${i.number}?`, run: () => run.mutate({ method: 'patch', path: `/admin/customers/${id}/invoices/${i.id}`, body: { status: 'cancelled' }, done: 'Invoice cancelled.' }) })}>Cancel</Button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
                {c.invoices.length === 0 && <tr><td colSpan={5} className="px-4 py-6 text-muted">No invoices yet.</td></tr>}
              </tbody>
            </table>
          </Card>
          <InvoiceForm error={err} pending={run.isPending} onCreate={(body) => run.mutate({ method: 'post', path: `/admin/customers/${id}/invoices`, body, done: 'Invoice created and emailed to the customer.' })} />
        </div>
      )}

      {tab === 'support' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader title="Support tickets" />
            <ul className="divide-y divide-line">
              {c.tickets.map((t) => (
                <li key={t.id}><Link to={`/admin/support/${t.id}`} className="flex items-center justify-between gap-3 px-5 py-3 text-sm hover:bg-surface"><span className="font-medium text-navy-800">#{t.id} {t.subject}</span><StatusBadge status={t.status} /></Link></li>
              ))}
              {c.tickets.length === 0 && <li className="px-5 py-6 text-sm text-muted">No tickets.</li>}
            </ul>
          </Card>
          <Card>
            <CardHeader title="Training sessions" />
            <ul className="divide-y divide-line">
              {c.trainings.map((b) => (
                <li key={b.id} className="flex items-center justify-between px-5 py-3 text-sm"><span>{new Date(b.starts_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Colombo' })} · {b.mode}</span><StatusBadge status={b.status} /></li>
              ))}
              {c.trainings.length === 0 && <li className="px-5 py-6 text-sm text-muted">No training booked.</li>}
            </ul>
          </Card>
        </div>
      )}

      <ConfirmDialog open={!!confirm} title={confirm?.title ?? ''} message="" confirmLabel="Yes" onConfirm={() => { confirm?.run(); setConfirm(null) }} onCancel={() => setConfirm(null)} />
    </>
  )
}

function SystemForm({ system, products, onSave, onDelete }: { system?: System; products: { id: number; title: string }[]; onSave: (body: Record<string, unknown>) => void; onDelete?: () => void }) {
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const v = (k: string) => (f.get(k) as string) || null
    onSave({ product_id: v('product_id') ? Number(v('product_id')) : null, name: v('name'), plan: v('plan'), starts_on: v('starts_on'), renews_on: v('renews_on'), status: v('status') ?? 'active', notes: v('notes') })
    if (!system) e.currentTarget.reset()
  }
  const p = system?.id ?? 'new'
  return (
    <Card className="p-5">
      <form onSubmit={submit} className="grid gap-4 md:grid-cols-3">
        <h3 className="font-semibold text-navy-800 md:col-span-3">{system ? system.name : 'Add a system'}</h3>
        <div><label htmlFor={`s-${p}-product`} className={field}>Product</label>
          <select id={`s-${p}-product`} name="product_id" defaultValue={system?.product_id ?? ''} className={inputCls}><option value="">—</option>{products.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</select></div>
        <div><label htmlFor={`s-${p}-name`} className={field}>Name</label><input id={`s-${p}-name`} name="name" required defaultValue={system?.name} placeholder="e.g. POS — Main branch" className={inputCls} /></div>
        <div><label htmlFor={`s-${p}-plan`} className={field}>Plan</label><input id={`s-${p}-plan`} name="plan" defaultValue={system?.plan ?? ''} className={inputCls} /></div>
        <div><label htmlFor={`s-${p}-start`} className={field}>Started</label><input id={`s-${p}-start`} name="starts_on" type="date" defaultValue={system?.starts_on ?? ''} className={inputCls} /></div>
        <div><label htmlFor={`s-${p}-renew`} className={field}>Renews</label><input id={`s-${p}-renew`} name="renews_on" type="date" defaultValue={system?.renews_on ?? ''} className={inputCls} /></div>
        <div><label htmlFor={`s-${p}-status`} className={field}>Status</label>
          <select id={`s-${p}-status`} name="status" defaultValue={system?.status ?? 'active'} className={inputCls}><option value="active">Active</option><option value="expired">Expired</option><option value="suspended">Suspended</option></select></div>
        <div className="md:col-span-3"><label htmlFor={`s-${p}-notes`} className={field}>Notes for the customer</label><input id={`s-${p}-notes`} name="notes" defaultValue={system?.notes ?? ''} className={inputCls} /></div>
        <div className="flex gap-2 md:col-span-3">
          <Button type="submit">{system ? 'Save' : <><Plus className="size-4" aria-hidden="true" /> Add system</>}</Button>
          {onDelete && <Button type="button" variant="ghost" onClick={onDelete}>Remove</Button>}
        </div>
      </form>
    </Card>
  )
}

function InvoiceForm({ onCreate, pending, error }: { onCreate: (body: Record<string, unknown>) => void; pending: boolean; error: (k: string) => string | undefined }) {
  const [items, setItems] = useState([{ description: '', quantity: 1, unit_price: 0 }])
  const total = items.reduce((s, i) => s + i.quantity * i.unit_price, 0)
  return (
    <Card className="p-5">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          const f = new FormData(e.currentTarget)
          onCreate({ title: f.get('title'), due_on: f.get('due_on') || null, notes: f.get('notes') || null, items, notify: true })
        }}
      >
        <h3 className="font-semibold text-navy-800">New invoice</h3>
        <div className="grid gap-4 md:grid-cols-2">
          <div><label htmlFor="inv-title" className={field}>Title</label><input id="inv-title" name="title" required placeholder="e.g. Annual support 2027" className={inputCls} />{error('title') && <p className="mt-1 text-sm text-danger">{error('title')}</p>}</div>
          <div><label htmlFor="inv-due" className={field}>Due date</label><input id="inv-due" name="due_on" type="date" className={inputCls} /></div>
        </div>
        <div className="space-y-2">
          {items.map((it, i) => (
            <div key={i} className="flex flex-wrap gap-2">
              <input aria-label={`Item ${i + 1} description`} placeholder="Description" value={it.description} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))} className={`${inputCls} min-w-48 flex-1`} />
              <input aria-label={`Item ${i + 1} quantity`} type="number" min={0.01} step="any" value={it.quantity} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, quantity: Number(e.target.value) } : x)))} className={`${inputCls} w-24`} />
              <input aria-label={`Item ${i + 1} unit price (LKR)`} type="number" min={0} step="0.01" value={it.unit_price} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, unit_price: Number(e.target.value) } : x)))} className={`${inputCls} w-36`} />
              <button type="button" disabled={items.length === 1} onClick={() => setItems(items.filter((_, j) => j !== i))} className="grid size-11 place-items-center rounded-lg text-danger hover:bg-danger/10 disabled:opacity-30" aria-label={`Remove item ${i + 1}`}><Trash2 className="size-4" /></button>
            </div>
          ))}
          {error('items') && <p className="text-sm text-danger">{error('items')}</p>}
          <button type="button" onClick={() => setItems([...items, { description: '', quantity: 1, unit_price: 0 }])} className="inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:underline"><Plus className="size-4" aria-hidden="true" /> Add line</button>
        </div>
        <div><label htmlFor="inv-notes" className={field}>Notes (shown on the invoice)</label><input id="inv-notes" name="notes" className={inputCls} /></div>
        <div className="flex items-center justify-between">
          <p className="font-display text-lg font-bold text-navy-800">Total {money(total)}</p>
          <Button type="submit" loading={pending}>Create and email invoice</Button>
        </div>
      </form>
    </Card>
  )
}
