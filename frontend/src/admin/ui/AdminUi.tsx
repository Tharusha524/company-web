import { AlertTriangle } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

/** Small, consistent building blocks for the admin panel. */

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-line bg-white shadow-sm ${className}`}>{children}</div>
}

export function CardHeader({ title, action, subtitle }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
      <div>
        <h2 className="font-semibold text-navy-800">{title}</h2>
        {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost'
const variants: Record<Variant, string> = {
  primary: 'bg-teal-600 text-white hover:bg-teal-700',
  secondary: 'border border-line bg-white text-navy-800 hover:bg-surface',
  danger: 'bg-danger text-white hover:bg-red-800',
  ghost: 'text-navy-800 hover:bg-surface',
}

export function Button({ variant = 'primary', loading = false, children, className = '', ...props }: { variant?: Variant; loading?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      disabled={props.disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant]} ${className}`}
    >
      {loading && <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-current/30 border-t-current" />}
      {children}
    </button>
  )
}

export function Alert({ children, tone = 'error' }: { children: ReactNode; tone?: 'error' | 'info' | 'success' }) {
  const styles = {
    error: 'border-danger/30 bg-danger/5 text-danger',
    info: 'border-info/30 bg-info/5 text-info',
    success: 'border-success/30 bg-success/5 text-success',
  }
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm ${styles[tone]}`}>
      {tone === 'error' && <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />}
      <div>{children}</div>
    </div>
  )
}

export function AdminInput({ label, error, ...props }: { label: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = props.id ?? props.name
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-navy-800">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`block w-full rounded-lg border px-3.5 py-2.5 text-ink transition focus:border-teal-600 focus:ring-4 focus:ring-teal-500/15 focus:outline-none ${error ? 'border-danger' : 'border-line'}`}
        {...props}
      />
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  )
}

export function PageTitle({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-2xl font-bold text-navy-800">{title}</h1>
        {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

/** Status shown with text, never colour alone. */
export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    new: 'bg-info/10 text-info',
    in_progress: 'bg-warning/10 text-warning',
    closed: 'bg-success/10 text-success',
    spam: 'bg-danger/10 text-danger',
    published: 'bg-success/10 text-success',
    draft: 'bg-surface text-muted ring-1 ring-line',
    archived: 'bg-surface text-muted',
    pending: 'bg-warning/10 text-warning',
    approved: 'bg-success/10 text-success',
    rejected: 'bg-danger/10 text-danger',
    trashed: 'bg-danger/10 text-danger',
    review: 'bg-violet-100 text-violet-800',
    scheduled: 'bg-info/10 text-info',
    unpaid: 'bg-warning/10 text-warning',
    paid: 'bg-success/10 text-success',
    cancelled: 'bg-surface text-muted',
    confirmed: 'bg-success/10 text-success',
    completed: 'bg-surface text-muted',
    open: 'bg-info/10 text-info',
    answered: 'bg-teal-100 text-teal-800',
    active: 'bg-success/10 text-success',
    quote_sent: 'bg-info/10 text-info',
    accepted: 'bg-success/10 text-success',
    declined: 'bg-danger/10 text-danger',
    expired: 'bg-warning/10 text-warning',
    sending: 'bg-info/10 text-info',
    sent: 'bg-success/10 text-success',
  }
  const labels: Record<string, string> = { review: 'waiting for approval', open: 'waiting for us', answered: 'waiting for customer', quote_sent: 'waiting for answer' }
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${styles[status] ?? 'bg-surface text-muted'}`}>{labels[status] ?? status.replace('_', ' ')}</span>
}

/** Confirmation dialog for destructive actions (native <dialog>: focus trap + Escape built in). */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Delete',
  onConfirm,
  onCancel,
  loading = false,
}: {
  open: boolean
  title: string
  message: ReactNode
  confirmLabel?: string
  onConfirm: () => void
  onCancel: () => void
  loading?: boolean
}) {
  return open ? (
    <div className="fixed inset-0 z-50 grid place-items-center bg-navy-950/50 p-4" role="presentation" onClick={onCancel}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-lift"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === 'Escape' && onCancel()}
      >
        <h2 id="confirm-title" className="font-display text-lg font-bold text-navy-800">{title}</h2>
        <div className="mt-2 text-sm text-muted">{message}</div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={onCancel} autoFocus>
            Cancel
          </Button>
          <Button variant="danger" loading={loading} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  ) : null
}

export function Tabs<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: { value: T; label: string; count?: number }[]; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-1 rounded-xl bg-white p-1 ring-1 ring-line">
      {items.map((t) => (
        <button
          key={t.value}
          role="tab"
          type="button"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={`rounded-lg px-3.5 py-2 text-sm font-medium transition ${value === t.value ? 'bg-navy-800 text-white' : 'text-muted hover:bg-surface hover:text-navy-800'}`}
        >
          {t.label}
          {t.count !== undefined && <span className={`ml-1.5 rounded-full px-1.5 text-xs ${value === t.value ? 'bg-white/20' : 'bg-surface'}`}>{t.count}</span>}
        </button>
      ))}
    </div>
  )
}

export function EmptyRow({ colSpan, children }: { colSpan: number; children: ReactNode }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-5 py-12 text-center text-muted">
        {children}
      </td>
    </tr>
  )
}
