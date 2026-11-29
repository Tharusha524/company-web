import { ChevronLeft, ChevronRight } from 'lucide-react'

/** Accessible previous / page / next navigation. */
export function Pagination({ page, lastPage, onChange }: { page: number; lastPage: number; onChange: (page: number) => void }) {
  if (lastPage <= 1) return null

  const pages = Array.from({ length: lastPage }, (_, i) => i + 1).filter((p) => p === 1 || p === lastPage || Math.abs(p - page) <= 1)

  const btn = 'grid size-11 place-items-center rounded-full text-sm font-semibold transition disabled:opacity-40'

  return (
    <nav aria-label="Pagination" className="mt-14 flex items-center justify-center gap-2">
      <button type="button" className={`${btn} border border-white/10 hover:border-teal-600`} disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page">
        <ChevronLeft className="size-4" />
      </button>
      {pages.map((p, i) => (
        <span key={p} className="flex items-center gap-2">
          {i > 0 && pages[i - 1] !== p - 1 && <span aria-hidden="true" className="text-white/60">…</span>}
          <button
            type="button"
            onClick={() => onChange(p)}
            aria-current={p === page ? 'page' : undefined}
            className={`${btn} ${p === page ? 'bg-navy-800 text-white' : 'border border-white/10 text-white hover:border-teal-600'}`}
          >
            {p}
          </button>
        </span>
      ))}
      <button type="button" className={`${btn} border border-white/10 hover:border-teal-600`} disabled={page >= lastPage} onClick={() => onChange(page + 1)} aria-label="Next page">
        <ChevronRight className="size-4" />
      </button>
    </nav>
  )
}
