import { ArrowUpRight, Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { HeroBadge, PageHero } from '@/components/layout/PageHero'
import { Reveal } from '@/components/motion/Reveal'
import { Seo } from '@/components/seo/Seo'
import { EmptyState, ErrorState, Skeleton } from '@/components/states/States'
import { useSearch } from '@/lib/queries'
import type { SearchResponse } from '@/types/content'
import { useText } from '@/lib/siteTexts'

const GROUP_LABELS: Record<keyof SearchResponse['data'], string> = {
  products: 'Products',
  services: 'Services',
  industries: 'Industries',
  projects: 'Projects',
  insights: 'Articles',
  help: 'Help guides',
  pages: 'Pages',
}

export function SearchPage() {
  const t = useText()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const [draft, setDraft] = useState(q)
  const inputRef = useRef<HTMLInputElement>(null)
  const { data, isFetching, isError, refetch } = useSearch(q)

  useEffect(() => inputRef.current?.focus(), [])

  useEffect(() => {
    if (draft === q) return
    const t = setTimeout(() => setParams(draft.trim() ? { q: draft.trim() } : {}, { replace: true }), 350)
    return () => clearTimeout(t)
  }, [draft, q, setParams])

  const groups = data
    ? (Object.keys(GROUP_LABELS) as (keyof SearchResponse['data'])[]).filter((g) => (data.data[g] ?? []).length > 0)
    : []

  return (
    <>
      <Seo title={q ? `Search: ${q}` : 'Search'} noindex />
      <PageHero crumbs={[{ label: 'Search' }]} eyebrow={<HeroBadge>Search</HeroBadge>} title={t('search.hero.title')}>
        <form role="search" onSubmit={(e) => e.preventDefault()} className="relative w-full max-w-xl">
          <label htmlFor="site-search" className="sr-only">
            Search products, services and articles
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 left-5 z-10 size-5 -translate-y-1/2 text-white/60"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            id="site-search"
            type="search"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Try “POS”, “payroll” or “training”"
            className="w-full appearance-none rounded-full border border-white/15 bg-white/10 py-4 [&::-webkit-search-cancel-button]:hidden pr-5 pl-14 text-lg text-white placeholder:text-white/40 backdrop-blur focus:border-teal-400 focus:ring-4 focus:ring-teal-400/20 focus:outline-none"
          />
        </form>
      </PageHero>

      <section className="py-20" aria-live="polite">
        <div className="mx-auto max-w-4xl px-6">
          {q.trim().length < 2 && <p className="text-center text-white/60">Type at least two letters to search.</p>}
          {isFetching && !data && <Skeleton className="h-40" />}
          {isError && <ErrorState onRetry={() => void refetch()} />}
          {data && q.trim().length >= 2 && (
            <>
              <p className="text-sm text-white/60">
                {data.meta.total} result{data.meta.total === 1 ? '' : 's'} for “{data.meta.query}”
              </p>
              {data.meta.total === 0 && (
                <div className="mt-8">
                  <EmptyState title={t('search.empty.title')} text={t('search.empty.text')} />
                </div>
              )}
              <div className={`mt-8 space-y-12 transition-opacity ${isFetching ? 'opacity-60' : ''}`}>
                {groups.map((g) => (
                  <Reveal key={g}>
                    <h2 className="text-sm font-semibold tracking-widest text-teal-400 uppercase">{GROUP_LABELS[g]}</h2>
                    <ul className="mt-4 divide-y divide-white/10 rounded-3xl border border-white/10">
                      {data.data[g].map((r) => (
                        <li key={r.url}>
                          <Link
                            to={r.url}
                            className="group flex items-start justify-between gap-6 px-6 py-5 transition hover:bg-white/[0.04]"
                          >
                            <span>
                              <span className="block font-semibold text-white group-hover:text-teal-300">
                                {r.title}
                              </span>
                              {r.text && (
                                <span className="mt-1 line-clamp-2 block text-sm text-white/60">{r.text}</span>
                              )}
                            </span>
                            <ArrowUpRight
                              className="mt-1 size-4 shrink-0 text-white/60 transition group-hover:text-teal-600"
                              aria-hidden="true"
                            />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </Reveal>
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </>
  )
}
