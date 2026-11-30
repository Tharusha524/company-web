import { AlertTriangle } from 'lucide-react'
import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { useText } from '@/lib/siteTexts'

/** Animated "message received" panel shown after a successful submission. */
export function SuccessPanel({ message, children }: { message: string; children?: ReactNode }) {
  const t = useText()
  return (
    <motion.div
      role="status"
      aria-live="polite"
      initial={{ opacity: 0, scale: 0.96, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-col items-center rounded-3xl border border-teal-600/20 bg-teal-500/10 px-8 py-14 text-center"
    >
      <svg viewBox="0 0 52 52" className="size-20" aria-hidden="true">
        <motion.circle
          cx="26"
          cy="26"
          r="24"
          fill="none"
          stroke="#28A2A2"
          strokeWidth="2.5"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.7 }}
        />
        <motion.path
          d="M15 27 l7 7 l15 -16"
          fill="none"
          stroke="#28A2A2"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.45, delay: 0.6 }}
        />
      </svg>
      <h3 className="mt-6 font-display text-2xl font-bold text-white">{t('forms.success.title')}</h3>
      <p className="mt-3 max-w-md text-white/60">{message}</p>
      {children}
    </motion.div>
  )
}

export function FormAlert({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger"
    >
      <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      {message}
    </div>
  )
}

export function SubmitButton({ pending, children }: { pending: boolean; children: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="group relative inline-flex w-full items-center justify-center gap-2 overflow-hidden rounded-full bg-teal-600 px-8 py-4 font-semibold text-white shadow-[0_10px_40px_rgba(40,162,162,0.35)] transition hover:bg-teal-500 disabled:cursor-wait disabled:opacity-70 sm:w-auto"
    >
      <span
        aria-hidden="true"
        className="absolute inset-0 -translate-x-full bg-linear-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full"
      />
      {pending && (
        <span
          aria-hidden="true"
          className="relative size-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
        />
      )}
      <span className="relative">{pending ? 'Sending…' : children}</span>
    </button>
  )
}
