import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CalendarDays, FileText, Gift, LayoutDashboard, LifeBuoy, LogOut, Receipt, UserRound } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router'
import { Seo } from '@/components/seo/Seo'
import { api, ApiError } from '@/lib/api'
import { portalButton, portalCard, portalField, portalLabel, useMe, type PortalUser } from './ui'
import { useSettings } from '@/lib/queries'
import { PortalReferralsPage } from './PortalReferrals'
import { AccountPage, DashboardPage, DocumentsPage, InvoicesPage } from './PortalPages'
import { NewTicketPage, SupportPage, TicketPage, TrainingPage } from './PortalSupport'

function AuthShell({ title, text, children }: { title: string; text?: string; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-navy-950 px-4 py-16">
      <Seo title={title} noindex />
      <div className="w-full max-w-md">
        <Link to="/" className="mx-auto mb-8 flex w-fit items-center gap-3 text-white">
          <span className="rounded-xl bg-white p-2"><img src="/brand/dio-logo.webp" alt="" className="h-8 w-auto" /></span>
          <span className="font-display text-lg font-bold">Customer portal</span>
        </Link>
        <div className={portalCard}>
          <h1 className="font-display text-2xl font-bold text-white">{title}</h1>
          {text && <p className="mt-2 text-sm text-white/60">{text}</p>}
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  )
}

function LoginPage() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const location = useLocation()
  const [error, setError] = useState<string | null>(null)
  const login = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.post<{ data: PortalUser }>('/portal/login', body).then((r) => r.data),
    onSuccess: (u) => {
      qc.setQueryData(['portal', 'me'], u)
      navigate((location.state as { from?: string } | null)?.from ?? '/portal', { replace: true })
    },
    onError: (e) => setError(e instanceof ApiError ? (e.errors.email?.[0] ?? e.message) : 'Could not sign in. Please try again.'),
  })
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setError(null)
    login.mutate({ email: f.get('email'), password: f.get('password'), remember: f.get('remember') === 'on' })
  }
  return (
    <AuthShell title="Sign in" text="For DIO Solutions customers. Your account is created by our team.">
      <form onSubmit={submit} className="space-y-4">
        <div><label htmlFor="p-email" className={portalLabel}>Email</label><input id="p-email" name="email" type="email" autoComplete="email" required className={portalField} /></div>
        <div><label htmlFor="p-password" className={portalLabel}>Password</label><input id="p-password" name="password" type="password" autoComplete="current-password" required className={portalField} /></div>
        <label className="flex items-center gap-2 text-sm text-white/70"><input type="checkbox" name="remember" className="size-4 accent-teal-500" /> Keep me signed in on this device</label>
        {error && <p role="alert" className="rounded-xl bg-rose-500/10 p-3 text-sm text-rose-200">{error}</p>}
        <button type="submit" disabled={login.isPending} className={`${portalButton} w-full`}>{login.isPending ? 'Signing in…' : 'Sign in'}</button>
        <p className="text-center text-sm"><Link to="/portal/forgot-password" className="text-teal-300 hover:underline">Forgot your password?</Link></p>
      </form>
    </AuthShell>
  )
}

function ForgotPage() {
  const [done, setDone] = useState<string | null>(null)
  const send = useMutation({ mutationFn: (email: string) => api.post<{ message: string }>('/portal/forgot-password', { email }), onSuccess: (r) => setDone(r.message) })
  return (
    <AuthShell title="Forgot your password?" text="Enter your email and we will send you a link to choose a new password.">
      {done ? (
        <p role="status" className="text-white/80">{done}</p>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); send.mutate(String(new FormData(e.currentTarget).get('email'))) }} className="space-y-4">
          <div><label htmlFor="f-email" className={portalLabel}>Email</label><input id="f-email" name="email" type="email" required className={portalField} /></div>
          <button type="submit" disabled={send.isPending} className={`${portalButton} w-full`}>Send the link</button>
        </form>
      )}
      <p className="mt-4 text-center text-sm"><Link to="/portal/login" className="text-teal-300 hover:underline">Back to sign in</Link></p>
    </AuthShell>
  )
}

/** Used for both the invitation ("set your password") and "forgot password" emails. */
function ResetPage() {
  const [params] = useSearchParams()
  const [done, setDone] = useState(false)
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const reset = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.post('/portal/reset-password', body),
    onSuccess: () => setDone(true),
    onError: (e) => setErrors(e instanceof ApiError ? e.errors : { email: ['Something went wrong.'] }),
  })
  return (
    <AuthShell title="Set your password" text="At least 10 characters, with letters and numbers.">
      {done ? (
        <div role="status" className="space-y-4 text-white/80"><p>Your password is set.</p><Link to="/portal/login" className={portalButton}>Sign in</Link></div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const f = new FormData(e.currentTarget)
            setErrors({})
            reset.mutate({ token: params.get('token'), email: params.get('email'), password: f.get('password'), password_confirmation: f.get('password_confirmation') })
          }}
          className="space-y-4"
        >
          <p className="text-sm text-white/60">{params.get('email')}</p>
          <div><label htmlFor="r-pw" className={portalLabel}>New password</label><input id="r-pw" name="password" type="password" autoComplete="new-password" required minLength={10} className={portalField} />{errors.password && <p className="mt-1 text-sm text-rose-300">{errors.password[0]}</p>}</div>
          <div><label htmlFor="r-pw2" className={portalLabel}>Type it again</label><input id="r-pw2" name="password_confirmation" type="password" autoComplete="new-password" required className={portalField} /></div>
          {errors.email && <p role="alert" className="rounded-xl bg-rose-500/10 p-3 text-sm text-rose-200">{errors.email[0]}</p>}
          <button type="submit" disabled={reset.isPending} className={`${portalButton} w-full`}>Save password</button>
        </form>
      )}
    </AuthShell>
  )
}

const NAV = [
  { to: '/portal', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/portal/invoices', label: 'Invoices', icon: Receipt },
  { to: '/portal/documents', label: 'Documents', icon: FileText },
  { to: '/portal/support', label: 'Support', icon: LifeBuoy },
  { to: '/portal/training', label: 'Training', icon: CalendarDays },
  { to: '/portal/refer', label: 'Recommend a friend', icon: Gift },
  { to: '/portal/account', label: 'Account', icon: UserRound },
]

function PortalLayout({ user, children }: { user: PortalUser; children: ReactNode }) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { data: settings } = useSettings()
  const logout = async () => {
    await api.post('/portal/logout').catch(() => undefined)
    qc.setQueryData(['portal', 'me'], null)
    qc.removeQueries({ queryKey: ['portal'], predicate: (q) => q.queryKey[1] !== 'me' })
    navigate('/portal/login')
  }
  return (
    <div className="min-h-dvh bg-navy-950 text-white">
      <Seo title="Customer portal" noindex />
      <header className="border-b border-white/10 bg-navy-950/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-(--container-content) items-center gap-4 px-6 py-4">
          <Link to="/portal" className="flex items-center gap-3">
            <span className="rounded-xl bg-white p-1.5"><img src="/brand/dio-logo.webp" alt="" className="h-7 w-auto" /></span>
            <span className="hidden font-display font-bold sm:inline">Customer portal</span>
          </Link>
          <span className="ml-auto truncate text-right text-sm"><span className="block font-semibold">{user.company}</span><span className="text-white/50">{user.name}</span></span>
          <button type="button" onClick={() => void logout()} className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-2 text-sm font-semibold hover:bg-white/10"><LogOut className="size-4" aria-hidden="true" /> <span className="hidden sm:inline">Sign out</span></button>
        </div>
        <nav aria-label="Portal" className="mx-auto max-w-(--container-content) overflow-x-auto px-6">
          <ul className="flex gap-1 pb-2">
            {NAV.filter((n) => n.to !== '/portal/refer' || settings?.['referrals.enabled'] === true).map((n) => (
              <li key={n.to}>
                <NavLink to={n.to} end={n.end} className={({ isActive }) => `inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap transition ${isActive ? 'bg-teal-500 text-navy-950' : 'text-white/70 hover:bg-white/10 hover:text-white'}`}>
                  <n.icon className="size-4" aria-hidden="true" /> {n.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main className="mx-auto max-w-(--container-content) px-6 py-10">{children}</main>
      <footer className="mx-auto max-w-(--container-content) px-6 pb-10 text-xs text-white/40">
        <Link to="/" className="hover:text-white">← dio.lk</Link> · <Link to="/help" className="hover:text-white">Help centre</Link>
      </footer>
    </div>
  )
}

/** Customer portal (own chunk). Signed-out visitors only see the sign-in screens. */
export function PortalRoot() {
  const { data: user, isPending } = useMe()
  const location = useLocation()
  if (isPending) return <div className="grid min-h-dvh place-items-center bg-navy-950"><span className="size-10 animate-spin rounded-full border-2 border-white/15 border-t-teal-400" /></div>

  if (!user) {
    return (
      <Routes>
        <Route path="login" element={<LoginPage />} />
        <Route path="forgot-password" element={<ForgotPage />} />
        <Route path="reset-password" element={<ResetPage />} />
        <Route path="*" element={<Navigate to="/portal/login" replace state={{ from: location.pathname + location.search }} />} />
      </Routes>
    )
  }
  return (
    <PortalLayout user={user}>
      <Routes>
        <Route index element={<DashboardPage user={user} />} />
        <Route path="invoices" element={<InvoicesPage />} />
        <Route path="documents" element={<DocumentsPage />} />
        <Route path="support" element={<SupportPage />} />
        <Route path="support/new" element={<NewTicketPage />} />
        <Route path="support/:id" element={<TicketPage />} />
        <Route path="training" element={<TrainingPage />} />
        <Route path="refer" element={<PortalReferralsPage />} />
        <Route path="account" element={<AccountPage user={user} />} />
        <Route path="reset-password" element={<ResetPage />} />
        <Route path="*" element={<Navigate to="/portal" replace />} />
      </Routes>
    </PortalLayout>
  )
}
