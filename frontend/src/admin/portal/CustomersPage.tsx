import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Building2, Search, UserPlus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { api, ApiError } from '@/lib/api'
import { Alert, Button, Card, EmptyRow, PageTitle } from '../ui/AdminUi'
import { inputCls } from '../ui/styles'

export interface CustomerRow {
  id: number
  company: string
  name: string
  email: string
  phone: string | null
  is_active: boolean
  has_password: boolean
  last_login_at: string | null
  systems_count?: number
  open_tickets?: number
  unpaid_invoices?: number
}

/** Customer portal accounts. Adding a customer emails them a link to set their password. */
export function CustomersPage() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [adding, setAdding] = useState(false)
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const { data = [], isPending } = useQuery({
    queryKey: ['admin', 'customers', search.trim()],
    queryFn: () => api.get<{ data: CustomerRow[] }>(`/admin/customers?search=${encodeURIComponent(search.trim())}`).then((r) => r.data),
  })
  const create = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.post<{ data: CustomerRow }>('/admin/customers', body).then((r) => r.data),
    onSuccess: (c) => {
      void qc.invalidateQueries({ queryKey: ['admin', 'customers'] })
      navigate(`/admin/customers/${c.id}`, { state: { invited: true } })
    },
    onError: (e) => setErrors(e instanceof ApiError ? e.errors : { _: ['Could not add the customer.'] }),
  })
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setErrors({})
    create.mutate({ company: f.get('company'), name: f.get('name'), email: f.get('email'), phone: f.get('phone') || null, is_active: true })
  }
  const err = (k: string) => errors[k]?.[0]

  return (
    <>
      <PageTitle
        title="Customers"
        subtitle="Companies that use DIO systems. Each one can sign in to the customer portal to see invoices and documents, ask for support and book training."
        actions={<Button onClick={() => { setErrors({}); setAdding(true) }}><UserPlus className="size-4" aria-hidden="true" /> Add customer</Button>}
      />
      <label className="relative mb-5 block max-w-sm">
        <span className="sr-only">Search customers</span>
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Company, name or email" className={`${inputCls} pl-9`} />
      </label>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[42rem] text-sm">
          <thead className="bg-surface text-left text-xs font-semibold tracking-wide text-muted uppercase">
            <tr><th className="px-4 py-3">Company</th><th className="px-4 py-3">Contact</th><th className="px-4 py-3">Systems</th><th className="px-4 py-3">Open tickets</th><th className="px-4 py-3">Unpaid</th><th className="px-4 py-3">Portal</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {isPending && <EmptyRow colSpan={6}>Loading…</EmptyRow>}
            {!isPending && data.length === 0 && <EmptyRow colSpan={6}>No customers yet. Add your first customer to give them portal access.</EmptyRow>}
            {data.map((c) => (
              <tr key={c.id} className="hover:bg-surface/60">
                <td className="px-4 py-3">
                  <Link to={`/admin/customers/${c.id}`} className="inline-flex items-center gap-2 font-semibold text-navy-800 hover:text-teal-700">
                    <Building2 className="size-4 text-muted" aria-hidden="true" /> {c.company}
                  </Link>
                </td>
                <td className="px-4 py-3"><span className="block text-navy-800">{c.name}</span><span className="text-xs text-muted">{c.email}</span></td>
                <td className="px-4 py-3 tabular-nums">{c.systems_count}</td>
                <td className="px-4 py-3 tabular-nums">{c.open_tickets ? <span className="font-semibold text-warning">{c.open_tickets}</span> : 0}</td>
                <td className="px-4 py-3 tabular-nums">{c.unpaid_invoices ? <span className="font-semibold text-danger">{c.unpaid_invoices}</span> : 0}</td>
                <td className="px-4 py-3 text-xs">
                  {!c.is_active ? <span className="text-muted">Switched off</span> : c.has_password ? <span className="text-success">Active{c.last_login_at ? ` · last in ${new Date(c.last_login_at).toLocaleDateString('en-GB')}` : ''}</span> : <span className="text-warning">Invitation sent</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {adding && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-navy-950/50 p-4" role="presentation" onClick={() => setAdding(false)}>
          <form role="dialog" aria-modal="true" aria-labelledby="add-customer" onSubmit={submit} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.key === 'Escape' && setAdding(false)} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-lift">
            <h2 id="add-customer" className="font-display text-lg font-bold text-navy-800">Add a customer</h2>
            <p className="text-sm text-muted">They will get an email with a link to set their portal password.</p>
            {err('_') && <Alert>{err('_')}</Alert>}
            {[
              ['company', 'Company name', 'text'],
              ['name', 'Contact person', 'text'],
              ['email', 'Email', 'email'],
              ['phone', 'Phone (optional)', 'tel'],
            ].map(([n, l, type]) => (
              <div key={n}>
                <label htmlFor={`c-${n}`} className="mb-1.5 block text-sm font-semibold text-navy-800">{l}</label>
                <input id={`c-${n}`} name={n} type={type} required={n !== 'phone'} className={inputCls} aria-invalid={!!err(n!)} />
                {err(n!) && <p className="mt-1 text-sm text-danger">{err(n!)}</p>}
              </div>
            ))}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setAdding(false)}>Cancel</Button>
              <Button type="submit" loading={create.isPending}>Add and send invitation</Button>
            </div>
          </form>
        </div>
      )}
    </>
  )
}
