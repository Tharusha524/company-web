import { useQueryClient } from '@tanstack/react-query'
import { Copy, ShieldCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { api, ApiError } from '@/lib/api'
import { AdminInput, Alert, Button } from '../ui/AdminUi'
import { AuthShell } from './AuthPages'
import { logout } from './useAdmin'

type Step = 'password' | 'scan' | 'codes'

/**
 * Required two-factor setup for Super Admin / Administrator:
 * confirm password → scan QR code → confirm a code → save recovery codes.
 */
export function TwoFactorSetup({ onDone }: { onDone: () => void }) {
  const qc = useQueryClient()
  const [step, setStep] = useState<Step>('password')
  const [qr, setQr] = useState<{ svg: string; secret: string } | null>(null)
  const [codes, setCodes] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const run = async (fn: () => Promise<void>, fallback: string) => {
    setPending(true)
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError(e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : fallback)
    } finally {
      setPending(false)
    }
  }

  const confirmPassword = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const password = new FormData(e.currentTarget).get('password')
    void run(async () => {
      await api.post('/auth/user/confirm-password', { password })
      await api.post('/auth/user/two-factor-authentication')
      const [{ svg }, { secretKey }] = await Promise.all([
        api.get<{ svg: string }>('/auth/user/two-factor-qr-code'),
        api.get<{ secretKey: string }>('/auth/user/two-factor-secret-key'),
      ])
      setQr({ svg, secret: secretKey })
      setStep('scan')
    }, 'Could not start two-factor setup.')
  }

  const confirmCode = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const code = String(new FormData(e.currentTarget).get('code') ?? '').replace(/\s/g, '')
    void run(async () => {
      await api.post('/auth/user/confirmed-two-factor-authentication', { code })
      setCodes(await api.get<string[]>('/auth/user/two-factor-recovery-codes'))
      setStep('codes')
    }, 'That code is not valid. Check the time on your phone and try again.')
  }

  return (
    <AuthShell title="Secure your account" subtitle="Your role requires two-factor authentication. This takes about two minutes.">
      <ol className="mb-8 flex gap-2 text-xs font-semibold" aria-label="Setup steps">
        {(['password', 'scan', 'codes'] as Step[]).map((s, i) => (
          <li key={s} aria-current={step === s ? 'step' : undefined} className={`flex-1 rounded-full py-1.5 text-center ${step === s ? 'bg-teal-600 text-white' : 'bg-white text-muted ring-1 ring-line'}`}>
            {i + 1}. {s === 'password' ? 'Confirm' : s === 'scan' ? 'Scan' : 'Save codes'}
          </li>
        ))}
      </ol>

      {error && (
        <div className="mb-5">
          <Alert>{error}</Alert>
        </div>
      )}

      {step === 'password' && (
        <form onSubmit={confirmPassword} className="space-y-5">
          <AdminInput label="Confirm your password" name="password" type="password" autoComplete="current-password" required autoFocus />
          <Button type="submit" loading={pending} className="w-full py-3">
            Continue
          </Button>
        </form>
      )}

      {step === 'scan' && qr && (
        <form onSubmit={confirmCode} className="space-y-5">
          <p className="text-sm text-muted">Scan this QR code with Google Authenticator, Microsoft Authenticator or a similar app.</p>
          {/* Server-generated SVG shown as an image (scripts can never run inside <img>). */}
          <img src={`data:image/svg+xml;utf8,${encodeURIComponent(qr.svg)}`} alt="Two-factor QR code" className="mx-auto size-48 rounded-xl bg-white p-3 ring-1 ring-line" />
          <details className="text-sm text-muted">
            <summary className="cursor-pointer font-semibold text-navy-800">Can’t scan? Enter the key manually</summary>
            <code className="mt-2 block rounded-lg bg-white p-3 font-mono text-xs break-all ring-1 ring-line">{qr.secret}</code>
          </details>
          <AdminInput label="6-digit code from the app" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required autoFocus />
          <Button type="submit" loading={pending} className="w-full py-3">
            Turn on two-factor
          </Button>
        </form>
      )}

      {step === 'codes' && (
        <div className="space-y-5">
          <Alert tone="success">
            <span className="flex items-center gap-2 font-semibold">
              <ShieldCheck className="size-4" aria-hidden="true" /> Two-factor authentication is on.
            </span>
          </Alert>
          <p className="text-sm text-muted">
            Save these recovery codes somewhere safe (not on your phone). Each code works once if you lose your phone.
          </p>
          <ul className="grid grid-cols-2 gap-2 rounded-xl bg-white p-4 font-mono text-sm ring-1 ring-line">
            {codes.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          <Button variant="secondary" className="w-full" onClick={() => void navigator.clipboard?.writeText(codes.join('\n'))}>
            <Copy className="size-4" aria-hidden="true" /> Copy codes
          </Button>
          <Button className="w-full py-3" onClick={onDone}>
            I have saved my codes — continue
          </Button>
        </div>
      )}

      <button type="button" onClick={() => void logout(qc)} className="mt-8 block w-full text-center text-sm text-muted hover:text-navy-800">
        Sign out
      </button>
    </AuthShell>
  )
}
