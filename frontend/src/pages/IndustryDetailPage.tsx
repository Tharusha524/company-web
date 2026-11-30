import { AlertCircle } from 'lucide-react'
import { useParams } from 'react-router'
import { ProductCard } from '@/components/cards/ContentCards'
import { CtaBand } from '@/components/layout/CtaBand'
import { HeroBadge, PageHero } from '@/components/layout/PageHero'
import { SectionIntro } from '@/components/layout/SectionIntro'
import { Reveal } from '@/components/motion/Reveal'
import { SeoFromApi } from '@/components/seo/Seo'
import { ErrorState, Skeleton } from '@/components/states/States'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { DynamicIcon } from '@/components/ui/DynamicIcon'
import { RichText } from '@/components/ui/RichText'
import { ProcessTimeline } from '@/features/home/HomeSections'
import { ApiError } from '@/lib/api'
import { useIndustry, useServices } from '@/lib/queries'
import { NotFoundPage } from './NotFoundPage'
import { useText } from '@/lib/siteTexts'

export function IndustryDetailPage() {
  const t = useText()
  const { slug = '' } = useParams()
  const { data: industry, isPending, error, refetch } = useIndustry(slug)
  const { data: allServices = [] } = useServices()

  if (isPending)
    return (
      <div className="-mt-20 h-[30rem] bg-navy-950 pt-20">
        <Skeleton className="mx-auto mt-40 h-12 max-w-md opacity-20" />
      </div>
    )
  if (error instanceof ApiError && error.status === 404) return <NotFoundPage />
  if (error || !industry) {
    return (
      <div className="px-6 py-32">
        <ErrorState onRetry={() => void refetch()} />
      </div>
    )
  }

  const services = industry.services.length > 0 ? industry.services : allServices

  return (
    <>
      <SeoFromApi seo={industry.seo} />
      <PageHero
        crumbs={[{ label: 'Industries', to: '/industries' }, { label: industry.name }]}
        eyebrow={
          <HeroBadge>
            <DynamicIcon icon={industry.icon} className="size-4" /> {t('industry.hero.badge')}
          </HeroBadge>
        }
        title={industry.name}
        text={industry.summary}
      >
        <ButtonLink to="/request-a-quote" arrow magnetic>
          Talk about your business
        </ButtonLink>
      </PageHero>

      {industry.body && (
        <section className="py-24">
          <div className="mx-auto max-w-3xl px-6">
            <RichText html={industry.body} />
          </div>
        </section>
      )}

      {industry.challenges.length > 0 && (
        <section className="py-24">
          <div className="mx-auto max-w-(--container-content) px-6">
            <SectionIntro eyebrow={t('industry.challenges.eyebrow')} title={t('industry.challenges.title')} />
            <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {industry.challenges.map((c, i) => (
                <Reveal key={c} delay={(i % 3) * 0.08}>
                  <div className="flex h-full gap-4 rounded-3xl border border-white/10 p-6">
                    <AlertCircle className="mt-0.5 size-5 shrink-0 text-teal-400" aria-hidden="true" />
                    <p className="text-white">{c}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {industry.products.length > 0 && (
        <section className="bg-white/[0.04] py-24">
          <div className="mx-auto max-w-(--container-content) px-6">
            <SectionIntro
              eyebrow={t('industry.products.eyebrow')}
              title={t('industry.products.title', { name: industry.name.toLowerCase() })}
            />
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {industry.products.map((p, i) => (
                <Reveal key={p.slug} delay={(i % 3) * 0.08}>
                  <ProductCard product={p} />
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      <ProcessTimeline
        eyebrow={t('industry.process.eyebrow')}
        title={t('industry.process.title')}
        services={services}
      />
      <CtaBand />
    </>
  )
}
