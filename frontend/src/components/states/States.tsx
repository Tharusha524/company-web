import { RefreshCw, SearchX } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

/** Shimmering placeholder blocks while content loads. */
export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-2xl bg-white/[0.06] ${className}`} />
}

export function CardGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div role="status" aria-label="Loading" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-44" />
      ))}
    </div>
  )
}

export function ErrorState({ onRetry, children }: { onRetry?: () => void; children?: ReactNode }) {
  return (
    <div role="alert" className="mx-auto max-w-md rounded-3xl border border-white/10 bg-[#0f2236] p-8 text-center shadow-[0_20px_50px_-30px_rgba(0,0,0,0.8)]">
      <p className="font-semibold text-white">Something went wrong</p>
      <p className="mt-2 text-sm text-white/60">{children ?? 'We could not load this content. Please check your connection and try again.'}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-navy-800 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-navy-700"
        >
          <RefreshCw className="size-4" aria-hidden="true" /> Try again
        </button>
      )}
    </div>
  )
}

export function EmptyState({ title, text }: { title: string; text?: string }) {
  return (
    <div className="mx-auto max-w-md rounded-3xl border border-dashed border-white/10 p-10 text-center">
      <SearchX className="mx-auto size-8 text-white/60" aria-hidden="true" />
      <p className="mt-4 font-semibold text-white">{title}</p>
      {text && <p className="mt-2 text-sm text-white/60">{text}</p>}
      <Link to="/contact" className="mt-5 inline-block text-sm font-semibold text-teal-300 hover:underline">
        Contact our team
      </Link>
    </div>
  )
}
