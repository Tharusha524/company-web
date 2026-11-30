import { Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { PostCard } from '@/components/cards/EditorialCards'
import { HeroBadge, PageHero } from '@/components/layout/PageHero'
import { Reveal } from '@/components/motion/Reveal'
import { Seo } from '@/components/seo/Seo'
import { CardGridSkeleton, EmptyState, ErrorState } from '@/components/states/States'
import { Pagination } from '@/components/ui/Pagination'
import { useInsightCategories, useInsights } from '@/lib/queries'
import { useText } from '@/lib/siteTexts'

export function InsightsPage() {
  const t = useText()
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get('page')) || 1)
  const category = params.get('category') ?? ''
  const search = params.get('search') ?? ''
  const [draft, setDraft] = useState(search)

  const { data, isPending, isError, refetch, isPlaceholderData } = useInsights({ page, category, search })
  const { data: categories = [] } = useInsightCategories()

  // Debounced search: update the URL 400 ms after typing stops.
  useEffect(() => {
    if (draft === search) return
    const t = setTimeout(
      () =>
        setParams((p) => {
          const next = new URLSearchParams(p)
          if (draft) next.set('search', draft)
          else next.delete('search')
          next.delete('page')
          return next
        }),
      400,
    )
    return () => clearTimeout(t)
  }, [draft, search, setParams])

  const setCategory = (slug: string) =>
    setParams((p) => {
      const next = new URLSearchParams(p)
      if (slug) next.set('category', slug)
      else next.delete('category')
      next.delete('page')
      return next
    })

  const posts = data?.data ?? []
  const showFeatured = page === 1 && !category && !search && posts[0]?.is_featured
  const [featured, ...rest] = showFeatured ? posts : [undefined, ...posts]

  return (
    <>
      <Seo title={t('insights.seo.title')} description={t('insights.seo.description')} />
      <PageHero
        crumbs={[{ label: 'Insights' }]}
        eyebrow={<HeroBadge>{t('insights.hero.eyebrow')}</HeroBadge>}
        title={t('insights.hero.title')}
        text={t('insights.hero.text')}
      />

      <section className="py-20">
        <div className="mx-auto max-w-(--container-content) px-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div role="group" aria-label="Filter by category" className="flex flex-wrap gap-2">
              {[{ name: 'All', slug: '' }, ...categories].map((c) => (
                <button
                  key={c.slug || 'all'}
                  type="button"
                  aria-pressed={category === c.slug}
                  onClick={() => setCategory(c.slug)}
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition ${category === c.slug ? 'bg-navy-800 text-white' : 'bg-white/[0.04] text-white hover:bg-teal-500/15'}`}
                >
                  {c.name}
                </button>
              ))}
            </div>
            <label className="relative block md:w-72">
              <span className="sr-only">Search articles</span>
              <Search
                className="pointer-events-none absolute top-1/2 left-4 z-10 size-4 -translate-y-1/2 text-white/60"
                aria-hidden="true"
              />
              <input
                type="search"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Search articles…"
                className="w-full rounded-full border border-white/10 py-3 pr-4 pl-11 focus:border-teal-600 focus:ring-4 focus:ring-teal-500/15 focus:outline-none"
              />
            </label>
          </div>

          <div className={`mt-12 transition-opacity ${isPlaceholderData ? 'opacity-60' : ''}`}>
            {isPending && <CardGridSkeleton />}
            {isError && <ErrorState onRetry={() => void refetch()} />}
            {data && posts.length === 0 && (
              <EmptyState
                title={search || category ? 'No articles match your search' : t('insights.empty.title')}
                text={search || category ? 'Try another word or category.' : undefined}
              />
            )}
            {featured && (
              <Reveal className="mb-8">
                <PostCard post={featured} large />
              </Reveal>
            )}
            {rest.length > 0 && (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {rest.map((p, i) =>
                  p ? (
                    <Reveal key={p.slug} delay={(i % 3) * 0.08}>
                      <PostCard post={p} />
                    </Reveal>
                  ) : null,
                )}
              </div>
            )}
            {data && (
              <Pagination
                page={data.meta.current_page}
                lastPage={data.meta.last_page}
                onChange={(p) =>
                  setParams((prev) => {
                    const next = new URLSearchParams(prev)
                    next.set('page', String(p))
                    return next
                  })
                }
              />
            )}
          </div>
        </div>
      </section>
    </>
  )
}
