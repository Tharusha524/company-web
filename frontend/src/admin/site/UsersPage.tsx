import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { KeyRound, Mail, ShieldCheck, ShieldOff, UserPlus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { api, ApiError } from '@/lib/api'
import { can, type AdminUser } from '../auth/useAdmin'
import { AdminInput, Alert, Button, Card, ConfirmDialog, EmptyRow, PageTitle } from '../ui/AdminUi'
import { fmtDateTime } from '../ui/format'
import { inputCls } from '../ui/styles'

interface Row {
  id: number
  name: string
  email: string
  role: string | null
  is_active: boolean
  two_factor_enabled: boolean
  last_login_at: string | null
}
interface Role {
  name: string
  permissions: string[]
}

const label = (r: string | null) => (r ?? 'none').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

export function UsersPage({ user }: { user: AdminUser }) {
  const qc = useQueryClient()
  const isSuper = user.roles.includes('super_admin')
  const { data, isPending } = useQuery({ queryKey: ['admin', 'users'], queryFn: () => api.get<{ data: Row[]; roles: Role[] }>('/admin/users') })
  const [inviteOpen, setInviteOpen] = useState(false)
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const [confirm2fa, setConfirm2fa] = useState<Row | null>(null)
  const [inviteError, setInviteError] = useState<string | null>(null)
  const [confirmDeactivate, setConfirmDeactivate] = useState<Row | null>(null)

  const onError = (e: unknown) => setMessage({ tone: 'error', text: e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : 'Something went wrong.' })
  const refresh = () => void qc.invalidateQueries({ queryKey: ['admin', 'users'] })

  const invite = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.post('/admin/users', body),
    onSuccess: () => {
      setInviteOpen(false)
      refresh()
      setMessage({ tone: 'success', text: 'User created. They will receive an email to set their own password.' })
    },
    onError: (e) => setInviteError(e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : 'Could not create the user.'),
  })
  const update = useMutation({ mutationFn: ({ id, ...body }: { id: number } & Record<string, unknown>) => api.patch(`/admin/users/${id}`, body), onSuccess: () => { setConfirmDeactivate(null); refresh(); setMessage({ tone: 'success', text: 'User updated.' }) }, onError: (e) => { setConfirmDeactivate(null); onError(e) } })
  const link = useMutation({ mutationFn: (id: number) => api.post(`/admin/users/${id}/password-link`), onSuccess: () => setMessage({ tone: 'success', text: 'Password link emailed.' }), onError })
  const reset2fa = useMutation({ mutationFn: (id: number) => api.post(`/admin/users/${id}/reset-two-factor`), onSuccess: () => { setConfirm2fa(null); refresh(); setMessage({ tone: 'success', text: 'Two-factor reset. The user sets it up again at next sign-in.' }) }, onError })

  const submitInvite = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    invite.mutate({ name: f.get('name'), email: f.get('email'), role: f.get('role') })
  }

  const roles = (data?.roles ?? []).filter((r) => isSuper || r.name !== 'super_admin')

  return (
    <>
      <PageTitle title="Users & roles" subtitle="Accounts are deactivated, never deleted, so the activity log keeps its history." actions={<Button disabled={!data} onClick={() => { setInviteError(null); setInviteOpen(true) }}><UserPlus className="size-4" aria-hidden="true" /> Add user</Button>} />
      {message && <div className="mb-4"><Alert tone={message.tone}>{message.text}</Alert></div>}

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface text-left text-xs tracking-wider text-muted uppercase">
              <tr>
                <th scope="col" className="px-5 py-3">User</th>
                <th scope="col" className="px-5 py-3">Role</th>
                <th scope="col" className="px-5 py-3">Security</th>
                <th scope="col" className="px-5 py-3">Last sign-in</th>
                <th scope="col" className="px-5 py-3">Active</th>
                <th scope="col" className="px-5 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {isPending && <EmptyRow colSpan={6}>Loading…</EmptyRow>}
              {data?.data.map((u) => {
                const self = u.id === user.id
                const locked = self || (u.role === 'super_admin' && !isSuper)
                return (
                  <tr key={u.id} className={u.is_active ? '' : 'bg-surface/60 text-muted'}>
                    <td className="px-5 py-3">
                      <span className="font-semibold text-navy-800">{u.name}{self && ' (you)'}</span>
                      <span className="block text-xs text-muted">{u.email}</span>
                    </td>
                    <td className="px-5 py-3">
                      <select aria-label={`Role for ${u.name}`} value={u.role ?? ''} disabled={locked || update.isPending} onChange={(e) => update.mutate({ id: u.id, role: e.target.value })} className={`${inputCls} py-2`}>
                        {(locked ? data.roles : roles).map((r) => <option key={r.name} value={r.name}>{label(r.name)}</option>)}
                      </select>
                    </td>
                    <td className="px-5 py-3">
                      {u.two_factor_enabled ? (
                        <span className="inline-flex items-center gap-1 text-success"><ShieldCheck className="size-4" aria-hidden="true" /> 2FA on</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-warning"><ShieldOff className="size-4" aria-hidden="true" /> 2FA off</span>
                      )}
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">{u.last_login_at ? fmtDateTime(u.last_login_at) : 'Never'}</td>
                    <td className="px-5 py-3">
                      <span className={`mr-2 ${u.is_active ? 'text-success' : 'text-muted'}`}>{u.is_active ? 'Active' : 'Deactivated'}</span>
                      {!locked && (
                        u.is_active ? (
                          <button type="button" onClick={() => setConfirmDeactivate(u)} className="text-xs font-semibold text-danger hover:underline">Deactivate</button>
                        ) : (
                          <button type="button" disabled={update.isPending} onClick={() => update.mutate({ id: u.id, is_active: true })} className="text-xs font-semibold text-teal-700 hover:underline">Activate</button>
                        )
                      )}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      {!locked && (
                        <button type="button" onClick={() => link.mutate(u.id)} className="mr-3 inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"><Mail className="size-3.5" aria-hidden="true" /> Password link</button>
                      )}
                      {can(user, 'roles.manage') && u.two_factor_enabled && !self && (
                        <button type="button" onClick={() => setConfirm2fa(u)} className="inline-flex items-center gap-1 text-xs font-semibold text-danger hover:underline"><KeyRound className="size-3.5" aria-hidden="true" /> Reset 2FA</button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {data && (
        <Card className="mt-6 p-5">
          <h2 className="font-semibold text-navy-800">What each role can do</h2>
          <dl className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.roles.map((r) => (
              <div key={r.name} className="rounded-xl bg-surface p-4">
                <dt className="font-semibold text-navy-800">{label(r.name)}</dt>
                <dd className="mt-1 text-xs leading-relaxed text-muted">{r.name === 'super_admin' ? 'Everything, including roles and security settings.' : r.permissions.map((p) => p.replace('.', ': ')).join(' · ')}</dd>
              </div>
            ))}
          </dl>
        </Card>
      )}

      {inviteOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-navy-950/50 p-4" role="presentation" onClick={() => setInviteOpen(false)}>
          <form role="dialog" aria-modal="true" aria-labelledby="invite-title" onSubmit={submitInvite} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.key === 'Escape' && setInviteOpen(false)} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-lift">
            <h2 id="invite-title" className="font-display text-lg font-bold text-navy-800">Add a user</h2>
            <p className="text-sm text-muted">They will receive an email link to choose their own password. Nobody else ever knows it.</p>
            {inviteError && <Alert>{inviteError}</Alert>}
            <AdminInput label="Full name" name="name" required autoFocus />
            <AdminInput label="Email" name="email" type="email" required />
            <div>
              <label htmlFor="invite-role" className="mb-1.5 block text-sm font-semibold text-navy-800">Role</label>
              <select id="invite-role" name="role" defaultValue="content_manager" className={inputCls}>
                {roles.map((r) => <option key={r.name} value={r.name}>{label(r.name)}</option>)}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setInviteOpen(false)}>Cancel</Button>
              <Button type="submit" loading={invite.isPending}>Create user</Button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={!!confirmDeactivate}
        title="Deactivate this user?"
        message={<>{confirmDeactivate?.name} will be signed out immediately and cannot sign in until reactivated. Their history stays in the activity log.</>}
        confirmLabel="Deactivate"
        loading={update.isPending}
        onConfirm={() => confirmDeactivate && update.mutate({ id: confirmDeactivate.id, is_active: false })}
        onCancel={() => setConfirmDeactivate(null)}
      />
      <ConfirmDialog
        open={!!confirm2fa}
        title="Reset two-factor?"
        message={<>Only do this if {confirm2fa?.name} lost their phone and recovery codes. They will be signed out and must set up 2FA again.</>}
        confirmLabel="Reset 2FA"
        loading={reset2fa.isPending}
        onConfirm={() => confirm2fa && reset2fa.mutate(confirm2fa.id)}
        onCancel={() => setConfirm2fa(null)}
      />
    </>
  )
}
