import { useLocation } from 'react-router'
import { SectionRenderer } from '@/components/cms/SectionRenderer'
import { CtaBand } from '@/components/layout/CtaBand'
import { HeroBadge, PageHero } from '@/components/layout/PageHero'
import { SeoFromApi } from '@/components/seo/Seo'
import { ErrorState, Skeleton } from '@/components/states/States'
import { formatDate } from '@/lib/format'
import { ApiError } from '@/lib/api'
import { usePage } from '@/lib/queries'
import { NotFoundPage } from './NotFoundPage'
import { type TextKey, useText } from '@/lib/siteTexts'

const EYEBROWS: Record<string, TextKey> = {
  about: 'pages.eyebrow.about',
  faq: 'pages.eyebrow.faq',
  'privacy-policy': 'pages.eyebrow.legal',
  terms: 'pages.eyebrow.legal',
  'cookie-policy': 'pages.eyebrow.legal',
}

/**
 * Generic CMS page (About, FAQ, Privacy, Terms, Cookies …). The URL path is the page slug.
 * Unpublished pages return 404, so links never lead to empty or draft pages.
 */
export function CmsPage() {
  const t = useText()
  const slug = useLocation().pathname.replace(/^\/+|\/+$/g, '')
  const { data: page, isPending, error, refetch } = usePage(slug)

  if (isPending) {
    return (
      <>
        <div className="-mt-20 h-[26rem] bg-navy-950 pt-20" />
        <div className="mx-auto max-w-3xl space-y-4 px-6 py-20">
          <Skeleton className="h-6" />
          <Skeleton className="h-6 w-5/6" />
          <Skeleton className="h-6 w-4/6" />
        </div>
      </>
    )
  }
  if (error instanceof ApiError && error.status === 404) return <NotFoundPage />
  if (error || !page) {
    return (
      <div className="px-6 py-32">
        <ErrorState onRetry={() => void refetch()} />
      </div>
    )
  }

  const isLegal = page.template === 'legal'
  const title = slug === 'about' ? 'About DIO Solutions' : page.title

  return (
    <>
      <SeoFromApi seo={page.seo} />
      <PageHero
        crumbs={[{ label: page.title }]}
        eyebrow={<HeroBadge>{t(EYEBROWS[slug] ?? 'pages.eyebrow.default')}</HeroBadge>}
        title={title}
        text={page.excerpt}
      />
      {isLegal && page.updated_at && (
        <p className="mx-auto max-w-3xl px-6 pt-12 text-sm text-white/60">
          Last updated: {formatDate(page.updated_at)}
        </p>
      )}
      <SectionRenderer sections={page.sections} narrow={isLegal} />
      {!isLegal && !page.sections.some((s) => s.type === 'cta') && <CtaBand />}
    </>
  )
}
