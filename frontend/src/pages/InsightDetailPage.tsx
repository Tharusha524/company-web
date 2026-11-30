import { Calendar, Clock, UserRound } from 'lucide-react'
import { useParams } from 'react-router'
import { CoverImage, PostCard } from '@/components/cards/EditorialCards'
import { formatDate } from '@/lib/format'
import { CtaBand } from '@/components/layout/CtaBand'
import { HeroBadge, PageHero } from '@/components/layout/PageHero'
import { SectionIntro } from '@/components/layout/SectionIntro'
import { Reveal } from '@/components/motion/Reveal'
import { SeoFromApi } from '@/components/seo/Seo'
import { ErrorState, Skeleton } from '@/components/states/States'
import { RichText } from '@/components/ui/RichText'
import { ShareLinks } from '@/components/ui/ShareLinks'
import { ApiError } from '@/lib/api'
import { useInsight } from '@/lib/queries'
import { NotFoundPage } from './NotFoundPage'
import { useText } from '@/lib/siteTexts'

export function InsightDetailPage() {
  const t = useText()
  const { slug = '' } = useParams()
  const { data, isPending, error, refetch } = useInsight(slug)

  if (isPending)
    return (
      <div className="-mt-20 h-[30rem] bg-navy-950 pt-20">
        <Skeleton className="mx-auto mt-40 h-12 max-w-md opacity-20" />
      </div>
    )
  if (error instanceof ApiError && error.status === 404) return <NotFoundPage />
  if (error || !data) {
    return (
      <div className="px-6 py-32">
        <ErrorState onRetry={() => void refetch()} />
      </div>
    )
  }

  const { data: post, related } = data
  const articleLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description: post.excerpt ?? undefined,
    datePublished: post.published_at ?? undefined,
    dateModified: post.updated_at ?? undefined,
    image: post.cover_image?.url,
    author: post.author ? { '@type': 'Person', name: post.author.name } : undefined,
    publisher: { '@type': 'Organization', name: 'DIO Solutions' },
  }

  return (
    <>
      <SeoFromApi seo={post.seo} />
      <script type="application/ld+json">{JSON.stringify(articleLd)}</script>
      <PageHero
        crumbs={[{ label: 'Insights', to: '/insights' }, { label: post.title }]}
        eyebrow={<HeroBadge>{post.category?.name ?? t('insight.hero.badge')}</HeroBadge>}
        title={post.title}
        text={post.excerpt}
      >
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/65">
          {post.author && (
            <li className="inline-flex items-center gap-1.5">
              <UserRound className="size-4" aria-hidden="true" /> {post.author.name}
            </li>
          )}
          {post.published_at && (
            <li className="inline-flex items-center gap-1.5">
              <Calendar className="size-4" aria-hidden="true" />{' '}
              <time dateTime={post.published_at}>{formatDate(post.published_at)}</time>
            </li>
          )}
          {post.reading_minutes && (
            <li className="inline-flex items-center gap-1.5">
              <Clock className="size-4" aria-hidden="true" /> {post.reading_minutes} min read
            </li>
          )}
        </ul>
      </PageHero>

      <article className="py-20">
        <div className="mx-auto max-w-3xl px-6">
          {post.cover_image && (
            <CoverImage
              image={post.cover_image}
              className="mb-12 aspect-[16/9] w-full rounded-3xl"
              sizes="(min-width: 768px) 768px, 100vw"
            />
          )}
          {post.body && <RichText html={post.body} />}
          {post.tags.length > 0 && (
            <ul className="mt-10 flex flex-wrap gap-2" aria-label="Tags">
              {post.tags.map((t) => (
                <li key={t.slug} className="rounded-full bg-white/[0.04] px-3 py-1 text-sm text-white">
                  #{t.name}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-10 border-t border-white/10 pt-8">
            <ShareLinks title={post.title} />
          </div>
        </div>
      </article>

      {related.length > 0 && (
        <section className="bg-white/[0.04] py-24">
          <div className="mx-auto max-w-(--container-content) px-6">
            <SectionIntro eyebrow={t('insight.related.eyebrow')} title={t('insight.related.title')} />
            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {related.map((p, i) => (
                <Reveal key={p.slug} delay={i * 0.08}>
                  <PostCard post={p} />
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}
      <CtaBand />
    </>
  )
}
