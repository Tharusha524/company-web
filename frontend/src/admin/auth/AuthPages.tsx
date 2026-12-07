import { useQueryClient } from '@tanstack/react-query'
import { KeyRound, ShieldCheck } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { OrbitArcs } from '@/components/brand/OrbitArcs'
import { api, ApiError } from '@/lib/api'
import { AdminInput, Alert, Button } from '../ui/AdminUi'

function firstError(e: unknown, fallback: string): string {
  if (e instanceof ApiError) {
    const first = Object.values(e.errors)[0]?.[0]
    if (e.status === 429) return 'Too many attempts. Please wait a minute and try again.'
    return first ?? e.message ?? fallback
  }
  return fallback
}

/** Split-screen shell shared by every sign-in screen. */
export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-navy-950 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden="true" className="absolute -top-40 -right-40 w-[40rem] max-w-none">
          <OrbitArcs tone="dark" opacity={0.8} className="w-full" />
        </div>
        <div className="relative inline-flex w-fit items-center gap-3">
          <span className="grid h-11 place-items-center rounded-xl bg-white px-2.5">
            <img src="/brand/dio-logo.webp" alt="" className="h-7 w-auto" />
          </span>
          <span className="font-display text-lg font-bold">DIO Admin</span>
        </div>
        <div className="relative">
          <p className="font-display text-4xl leading-tight font-bold">Manage your website, enquiries and team in one place.</p>
          <p className="mt-4 flex items-center gap-2 text-white/60">
            <ShieldCheck className="size-5 text-teal-400" aria-hidden="true" /> Protected with two-factor authentication
          </p>
        </div>
      </div>
      <div className="flex items-center justify-center bg-surface px-6 py-12">
        <div className="w-full max-w-sm">
          <h1 className="font-display text-3xl font-bold text-navy-800">{title}</h1>
          {subtitle && <p className="mt-2 text-muted">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  )
}

export function LoginPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    setPending(true)
    setError(null)
    try {
      const res = await api.post<{ two_factor: boolean }>('/auth/login', {
        email: form.get('email'),
        password: form.get('password'),
        remember: form.get('remember') === 'on',
      })
      if (res.two_factor) {
        navigate('/admin/two-factor')
      } else {
        await qc.invalidateQueries({ queryKey: ['admin', 'me'] })
        navigate('/admin')
      }
    } catch (err) {
      setError(firstError(err, 'Sign-in failed. Please try again.'))
    } finally {
      setPending(false)
    }
  }

  return (
    <AuthShell title="Sign in" subtitle="DIO Solutions website administration">
      <form onSubmit={submit} className="space-y-5" noValidate>
        {error && <Alert>{error}</Alert>}
        <AdminInput label="Email" name="email" type="email" autoComplete="username" required autoFocus />
        <AdminInput label="Password" name="password" type="password" autoComplete="current-password" required />
        <div className="flex items-center justify-between text-sm">
          <label className="flex items-center gap-2 text-muted">
            <input type="checkbox" name="remember" className="size-4 rounded accent-teal-600" /> Keep me signed in
          </label>
          <Link to="/admin/forgot-password" className="font-semibold text-teal-700 hover:underline">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" loading={pending} className="w-full py-3">
          Sign in
        </Button>
      </form>
    </AuthShell>
  )
}

export function TwoFactorChallengePage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [useRecovery, setUseRecovery] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const value = String(new FormData(e.currentTarget).get('code') ?? '').trim()
    setPending(true)
    setError(null)
    try {
      await api.post('/auth/two-factor-challenge', useRecovery ? { recovery_code: value } : { code: value.replace(/\s/g, '') })
      await qc.invalidateQueries({ queryKey: ['admin', 'me'] })
      navigate('/admin')
    } catch (err) {
      setError(firstError(err, 'That code is not valid. Please try again.'))
    } finally {
      setPending(false)
    }
  }

  return (
    <AuthShell title="Two-factor check" subtitle={useRecovery ? 'Enter one of your recovery codes.' : 'Enter the 6-digit code from your authenticator app.'}>
      <form onSubmit={submit} className="space-y-5" noValidate>
        {error && <Alert>{error}</Alert>}
        <AdminInput
          key={useRecovery ? 'recovery' : 'code'}
          label={useRecovery ? 'Recovery code' : 'Authentication code'}
          name="code"
          inputMode={useRecovery ? 'text' : 'numeric'}
          autoComplete="one-time-code"
          maxLength={useRecovery ? 32 : 7}
          required
          autoFocus
        />
        <Button type="submit" loading={pending} className="w-full py-3">
          Verify
        </Button>
        <button type="button" onClick={() => setUseRecovery((v) => !v)} className="flex w-full items-center justify-center gap-2 text-sm font-semibold text-teal-700 hover:underline">
          <KeyRound className="size-4" aria-hidden="true" /> {useRecovery ? 'Use an authenticator code instead' : 'Lost your phone? Use a recovery code'}
        </button>
      </form>
    </AuthShell>
  )
}

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setPending(true)
    setError(null)
    try {
      await api.post('/auth/forgot-password', { email: new FormData(e.currentTarget).get('email') })
      setSent(true)
    } catch (err) {
      // Same message whether or not the account exists (no account discovery) — except rate limits.
      if (err instanceof ApiError && err.status === 429) setError(firstError(err, ''))
      else setSent(true)
    } finally {
      setPending(false)
    }
  }

  return (
    <AuthShell title="Reset your password" subtitle="We will email you a secure link that expires after 60 minutes.">
      {sent ? (
        <Alert tone="success">If an account exists for that email, a reset link is on its way. Check your inbox.</Alert>
      ) : (
        <form onSubmit={submit} className="space-y-5" noValidate>
          {error && <Alert>{error}</Alert>}
          <AdminInput label="Email" name="email" type="email" autoComplete="username" required autoFocus />
          <Button type="submit" loading={pending} className="w-full py-3">
            Send reset link
          </Button>
        </form>
      )}
      <Link to="/admin/login" className="mt-6 block text-center text-sm font-semibold text-teal-700 hover:underline">
        Back to sign in
      </Link>
    </AuthShell>
  )
}

export function ResetPasswordPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const [pending, setPending] = useState(false)

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    setPending(true)
    setErrors({})
    try {
      await api.post('/auth/reset-password', {
        token: params.get('token'),
        email: params.get('email'),
        password: form.get('password'),
        password_confirmation: form.get('password_confirmation'),
      })
      navigate('/admin/login?reset=1')
    } catch (err) {
      setErrors(err instanceof ApiError ? err.errors : { password: ['Something went wrong. Please request a new link.'] })
    } finally {
      setPending(false)
    }
  }

  return (
    <AuthShell title="Choose a new password" subtitle="At least 12 characters with upper and lower case letters, a number and a symbol.">
      <form onSubmit={submit} className="space-y-5" noValidate>
        {errors.email && <Alert>{errors.email[0]}</Alert>}
        <AdminInput label="New password" name="password" type="password" autoComplete="new-password" required error={errors.password?.[0]} />
        <AdminInput label="Confirm new password" name="password_confirmation" type="password" autoComplete="new-password" required />
        <Button type="submit" loading={pending} className="w-full py-3">
          Save new password
        </Button>
      </form>
    </AuthShell>
  )
}
