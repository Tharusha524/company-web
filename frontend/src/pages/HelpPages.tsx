import { useQuery } from '@tanstack/react-query'
import { ArrowRight, BookOpen, LifeBuoy, PlayCircle, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { HeroBadge, PageHero } from '@/components/layout/PageHero'
import { CtaBand } from '@/components/layout/CtaBand'
import { Reveal } from '@/components/motion/Reveal'
import { Seo } from '@/components/seo/Seo'
import { ErrorState } from '@/components/states/States'
import { DynamicIcon } from '@/components/ui/DynamicIcon'
import { RichText } from '@/components/ui/RichText'
import { ProductVideo } from '@/features/products/ProductExtras'
import { api, ApiError } from '@/lib/api'
import { useFeatures, withLang } from '@/lib/queries'
import { embedUrl } from '@/lib/sales'
import { useText } from '@/lib/siteTexts'
import { NotFoundPage } from './NotFoundPage'

interface HelpSummary {
  title: string
  slug: string
  summary: string | null
  is_featured: boolean
  has_video: boolean
  video_url: string | null
  product: { name: string; slug: string; icon: string | null } | null
}
interface HelpDetail extends HelpSummary {
  body: string | null
  updated_at: string | null
  related: { title: string; slug: string }[]
}

/** Help centre: how-to guides and videos for every product. */
export function HelpCentrePage() {
  const t = useText()
  const { tutorials } = useFeatures()
  const [params, setParams] = useSearchParams()
  const product = params.get('product') ?? ''
  const [search, setSearch] = useState(params.get('q') ?? '')
  const q = search.trim()
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['help', product, q.length >= 2 ? q : ''],
    queryFn: () =>
      api.get<{ data: HelpSummary[]; products: { name: string; slug: string; icon: string | null }[] }>(
        withLang(`/help?${new URLSearchParams({ ...(product ? { product } : {}), ...(q.length >= 2 ? { search: q } : {}) })}`),
      ),
  })

  return (
    <>
      <Seo title="Help centre" description="Step-by-step guides and videos for DIO Solutions systems." />
      <PageHero crumbs={[{ label: 'Help centre' }]} eyebrow={<HeroBadge>Help centre</HeroBadge>} title="How can we help?" text="Step-by-step guides and short videos for every DIO system.">
        <label className="relative block w-full max-w-xl">
          <span className="sr-only">Search the help centre</span>
          <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-white/50" aria-hidden="true" />
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="e.g. print a report, add a product, payroll" className="w-full rounded-full border border-white/15 bg-white/5 py-3.5 pr-5 pl-12 text-white placeholder:text-white/40 focus:border-teal-400 focus:outline-none" />
        </label>
      </PageHero>

      <section className="py-16">
        <div className="mx-auto max-w-(--container-content) px-6">
          {data && data.products.length > 0 && (
            <div className="mb-10 flex flex-wrap gap-2" role="tablist" aria-label="Product">
              {[{ name: 'All products', slug: '', icon: null }, ...data.products].map((p) => (
                <button
                  key={p.slug || 'all'}
                  type="button"
                  role="tab"
                  aria-selected={product === p.slug}
                  onClick={() => setParams(p.slug ? { product: p.slug } : {}, { replace: true, preventScrollReset: true })}
                  className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${product === p.slug ? 'border-teal-400 bg-teal-500 text-navy-950' : 'border-white/10 text-white/80 hover:bg-white/10'}`}
                >
                  {p.icon && <DynamicIcon icon={p.icon} className="size-4" />} {p.name}
                </button>
              ))}
              {tutorials && (
                <Link to="/tutorials" className="inline-flex items-center gap-2 rounded-full border border-teal-400/40 px-4 py-2 text-sm font-semibold text-teal-300 transition hover:bg-teal-500/10"><PlayCircle className="size-4" aria-hidden="true" /> {t('tutorials.seo')}</Link>
              )}
            </div>
          )}
          {isPending && <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-40 animate-pulse rounded-3xl bg-white/5" />)}</div>}
          {isError && <ErrorState onRetry={() => void refetch()} />}
          {data && data.data.length === 0 && (
            <div className="mx-auto max-w-lg rounded-3xl border border-white/10 p-8 text-center text-white/70">
              <LifeBuoy className="mx-auto mb-3 size-8 text-teal-300" aria-hidden="true" />
              {q ? `No guides found for “${q}”.` : 'Guides are being written.'} Customers can ask our team in the <Link to="/portal" className="text-teal-300 underline">customer portal</Link>.
            </div>
          )}
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {data?.data.map((a, i) => (
              <Reveal key={a.slug} delay={(i % 3) * 0.06}>
                <Link to={`/help/${a.slug}`} className="group flex h-full flex-col rounded-3xl border border-white/10 bg-[#0f2236] p-6 transition hover:-translate-y-1 hover:border-teal-400/40">
                  <span className="flex items-center gap-2 text-xs font-semibold text-teal-300">
                    {a.has_video ? <PlayCircle className="size-4" aria-hidden="true" /> : <BookOpen className="size-4" aria-hidden="true" />}
                    {a.product?.name ?? 'General'}
                  </span>
                  <h2 className="mt-3 font-display text-lg font-bold text-white">{a.title}</h2>
                  {a.summary && <p className="mt-2 flex-1 text-sm text-white/60">{a.summary}</p>}
                  <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-teal-300">Read <ArrowRight className="size-4 transition group-hover:translate-x-1" aria-hidden="true" /></span>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
      <CtaBand title="Still need help?" text="Customers can open a support request in the customer portal, or call us." button={{ label: 'Customer portal', url: '/portal' }} />
    </>
  )
}

/** All how-to videos, grouped by product. A video plays in the page; nothing loads from YouTube before that. */
export function TutorialsPage() {
  const t = useText()
  const [open, setOpen] = useState<string | null>(null)
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ['tutorials'], queryFn: () => api.get<{ data: HelpSummary[] }>(withLang('/help?video=1')).then((r) => r.data) })
  const groups = useMemo(() => {
    const map = new Map<string, { icon: string | null; items: HelpSummary[] }>()
    for (const a of data ?? []) {
      const name = a.product?.name ?? 'General'
      const g = map.get(name) ?? { icon: a.product?.icon ?? null, items: [] }
      g.items.push(a)
      map.set(name, g)
    }
    return [...map]
  }, [data])

  return (
    <>
      <Seo title={t('tutorials.seo')} description={t('tutorials.text')} />
      <PageHero crumbs={[{ label: 'Help centre', to: '/help' }, { label: t('tutorials.seo') }]} eyebrow={<HeroBadge><PlayCircle className="size-4" aria-hidden="true" /> {t('tutorials.seo')}</HeroBadge>} title={t('tutorials.title')} text={t('tutorials.text')} />
      <section className="py-16">
        <div className="mx-auto max-w-(--container-content) space-y-14 px-6">
          {isPending && <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-40 animate-pulse rounded-3xl bg-white/5" />)}</div>}
          {isError && <ErrorState onRetry={() => void refetch()} />}
          {data && data.length === 0 && <p className="mx-auto max-w-lg rounded-3xl border border-white/10 p-8 text-center text-white/70">Videos are being made. Until then, please see our <Link to="/help" className="text-teal-300 underline">written guides</Link>.</p>}
          {groups.map(([name, g]) => (
            <div key={name}>
              <h2 className="mb-6 flex items-center gap-3 font-display text-2xl font-bold text-white">{g.icon && <DynamicIcon icon={g.icon} className="size-6 text-teal-300" />} {name}</h2>
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {g.items.map((a) => {
                  const embed = a.video_url ? embedUrl(a.video_url) : null
                  return (
                    <article key={a.slug} className={`flex flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#0f2236] ${open === a.slug ? 'md:col-span-2' : ''}`}>
                      {embed && open === a.slug ? (
                        <iframe src={embed} title={a.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen className="aspect-video w-full" />
                      ) : (
                        <button type="button" disabled={!embed} onClick={() => setOpen(a.slug)} aria-label={`Play: ${a.title}`} className="group grid aspect-video w-full place-items-center bg-gradient-to-br from-teal-500/25 via-navy-900 to-navy-950">
                          <span className="grid size-16 place-items-center rounded-full bg-teal-500 text-navy-950 shadow-lg transition group-hover:scale-110"><PlayCircle className="size-8" aria-hidden="true" /></span>
                        </button>
                      )}
                      <div className="flex flex-1 flex-col p-6">
                        <h3 className="font-display text-lg font-bold text-white">{a.title}</h3>
                        {a.summary && <p className="mt-2 flex-1 text-sm text-white/60">{a.summary}</p>}
                        <Link to={`/help/${a.slug}`} className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-teal-300">Read the steps <ArrowRight className="size-4" aria-hidden="true" /></Link>
                      </div>
                    </article>
                  )
                })}
              </div>
            </div>
          ))}
          {data && data.length > 0 && <p className="text-sm text-white/50">{t('product.video.consent')}</p>}
        </div>
      </section>
    </>
  )
}

export function HelpArticlePage() {
  const { slug = '' } = useParams()
  const { data, isPending, error, refetch } = useQuery({
    queryKey: ['help-article', slug],
    queryFn: () => api.get<{ data: HelpDetail & { seo: { title: string; description: string | null; noindex: boolean } } }>(withLang(`/help/${slug}`)).then((r) => r.data),
    retry: false,
  })
  if (error instanceof ApiError && error.status === 404) return <NotFoundPage />
  if (error) return <div className="px-6 py-32"><ErrorState onRetry={() => void refetch()} /></div>
  if (isPending || !data) return <div className="min-h-[60vh]" />

  return (
    <>
      <Seo title={data.seo.title} description={data.seo.description ?? undefined} noindex={data.seo.noindex} />
      <PageHero crumbs={[{ label: 'Help centre', to: '/help' }, { label: data.title }]} eyebrow={data.product ? <HeroBadge>{data.product.name}</HeroBadge> : undefined} title={data.title} text={data.summary ?? undefined} />
      {data.video_url && <ProductVideo url={data.video_url} name={data.title} />}
      <section className="py-16">
        <div className="mx-auto grid max-w-(--container-content) gap-12 px-6 lg:grid-cols-[1fr_18rem]">
          <article>{data.body && <RichText html={data.body} />}</article>
          <aside className="space-y-6">
            {data.related.length > 0 && (
              <div className="rounded-3xl border border-white/10 p-5">
                <h2 className="mb-3 font-semibold text-white">More guides</h2>
                <ul className="space-y-2 text-sm">{data.related.map((r) => <li key={r.slug}><Link to={`/help/${r.slug}`} className="text-teal-300 hover:underline">{r.title}</Link></li>)}</ul>
              </div>
            )}
            <div className="rounded-3xl border border-teal-400/20 bg-teal-500/5 p-5 text-sm text-white/80">
              <p className="font-semibold text-white">Did this not solve it?</p>
              <p className="mt-1">Open a support request and our team will help you.</p>
              <Link to="/portal/support/new" className="mt-3 inline-flex rounded-full bg-teal-500 px-4 py-2 font-semibold text-navy-950 hover:bg-teal-400">Ask for support</Link>
            </div>
          </aside>
        </div>
      </section>
    </>
  )
}
